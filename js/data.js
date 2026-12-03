// Couche d'accès aux données : Supabase en production, navigateur en mode démo.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js?v=5";

export const MODE_DEMO = !SUPABASE_URL || !SUPABASE_ANON_KEY;
const TABLES = ["prospects", "interactions", "bons_commande", "produits", "profiles"];

let sb = null;
let presenceChannel = null;

export async function init() {
  if (MODE_DEMO) return;
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm");
  sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// ---------------------------------------------------------------- Connexion
export async function currentUser() {
  if (MODE_DEMO) {
    const u = localStorage.getItem("cpa-demo-user");
    return u ? JSON.parse(u) : null;
  }
  const { data } = await sb.auth.getSession();
  return data.session ? data.session.user : null;
}

export async function signIn(email, password) {
  if (MODE_DEMO) {
    const user = { id: "demo-" + email.toLowerCase(), email: email.toLowerCase() };
    localStorage.setItem("cpa-demo-user", JSON.stringify(user));
    return user;
  }
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message === "Invalid login credentials"
    ? "E-mail ou code incorrect." : error.message);
  return data.user;
}

export async function signOut() {
  if (presenceChannel) { await presenceChannel.untrack(); presenceChannel.unsubscribe(); presenceChannel = null; }
  if (MODE_DEMO) { localStorage.removeItem("cpa-demo-user"); return; }
  await sb.auth.signOut();
}

export async function changePassword(newPassword) {
  if (MODE_DEMO) return;
  const { error } = await sb.auth.updateUser({ password: newPassword });
  if (error) throw new Error(error.message);
}

export async function resetPassword(email) {
  if (MODE_DEMO) return;
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.href.split("#")[0] });
  if (error) throw new Error(error.message);
}

export function onAuthChange(cb) {
  if (!MODE_DEMO) sb.auth.onAuthStateChange((event) => cb(event));
}

// ---------------------------------------------------------------- Données
function demoDb() {
  return JSON.parse(localStorage.getItem("cpa-demo-db") || "null");
}
function saveDemo(db) {
  localStorage.setItem("cpa-demo-db", JSON.stringify(db));
}
function uid() {
  return crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random();
}

async function ensureDemoDb(user) {
  let db = demoDb();
  if (db) return db;
  let seed = { prospects: [], produits: [] };
  try {
    const r = await fetch("data/demo.json");
    if (r.ok) seed = await r.json();
  } catch (e) { /* pas de données de démonstration disponibles */ }
  const now = new Date().toISOString();
  db = {
    prospects: seed.prospects.map((p) => ({ id: uid(), created_at: now, updated_at: now, ...p })),
    produits: seed.produits.map((p) => ({ id: uid(), actif: true, ...p })),
    interactions: [],
    bons_commande: [],
    profiles: [],
  };
  saveDemo(db);
  return db;
}

export async function loadProfile(user) {
  if (MODE_DEMO) {
    const db = await ensureDemoDb(user);
    let p = db.profiles.find((x) => x.id === user.id);
    if (!p) {
      p = { id: user.id, email: user.email, nom: user.email.split("@")[0], role: "admin" };
      db.profiles.push(p);
      saveDemo(db);
    }
    return p;
  }
  const { data, error } = await sb.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (error) throw new Error(error.message);
  await sb.from("profiles").update({ last_seen: new Date().toISOString() }).eq("id", user.id);
  return data || { id: user.id, email: user.email, nom: user.email.split("@")[0], role: "commercial" };
}

export async function loadAll() {
  if (MODE_DEMO) {
    const db = demoDb();
    return Object.fromEntries(TABLES.map((t) => [t, db[t] || []]));
  }
  const out = {};
  await Promise.all(TABLES.map(async (t) => {
    const { data, error } = await sb.from(t).select("*").limit(5000);
    if (error) throw new Error(`${t} : ${error.message}`);
    out[t] = data;
  }));
  return out;
}

export async function insert(table, row, user) {
  if (MODE_DEMO) {
    const db = demoDb();
    const now = new Date().toISOString();
    const rec = { id: uid(), created_at: now, ...row };
    if (table === "prospects") rec.updated_at = now;
    db[table].push(rec);
    saveDemo(db);
    return rec;
  }
  const { data, error } = await sb.from(table).insert(row).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function update(table, id, patch, user) {
  if (MODE_DEMO) {
    const db = demoDb();
    const rec = db[table].find((x) => x.id === id);
    Object.assign(rec, patch);
    if (table === "prospects") { rec.updated_at = new Date().toISOString(); rec.updated_by = user.id; }
    saveDemo(db);
    return rec;
  }
  const { data, error } = await sb.from(table).update(patch).eq("id", id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function remove(table, id) {
  if (MODE_DEMO) {
    const db = demoDb();
    db[table] = db[table].filter((x) => x.id !== id);
    if (table === "prospects") db.interactions = db.interactions.filter((x) => x.prospect_id !== id);
    saveDemo(db);
    return;
  }
  const { error } = await sb.from(table).delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export function resetDemo() {
  localStorage.removeItem("cpa-demo-db");
}

// ---------------------------------------------------------------- Temps réel et présence
export function subscribeChanges(onChange) {
  if (MODE_DEMO) return;
  const ch = sb.channel("cpa-donnees");
  TABLES.forEach((t) => ch.on("postgres_changes", { event: "*", schema: "public", table: t }, () => onChange(t)));
  ch.subscribe();
}

// onSync reçoit la liste des personnes connectées ; onStatus l'état de la connexion
export function joinPresence(profile, onSync, onStatus) {
  const me = { id: profile.id, nom: profile.nom || profile.email, email: profile.email, depuis: new Date().toISOString() };
  if (MODE_DEMO) { onSync([me]); onStatus("SUBSCRIBED"); return; }
  presenceChannel = sb.channel("cpa-presence", { config: { presence: { key: profile.id } } });
  presenceChannel
    .on("presence", { event: "sync" }, () => {
      const state = presenceChannel.presenceState();
      onSync(Object.values(state).map((metas) => metas[0]));
    })
    .subscribe(async (status) => {
      onStatus(status);
      if (status === "SUBSCRIBED") await presenceChannel.track(me);
    });
  setInterval(() => sb.from("profiles").update({ last_seen: new Date().toISOString() }).eq("id", profile.id), 120000);
}
