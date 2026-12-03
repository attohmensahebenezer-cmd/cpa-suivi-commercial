// CPA – Plateforme de suivi commercial : interface
import * as data from "./data.js?v=5";

// ---------------------------------------------------------------- Référentiels
const ETAPES = [
  { id: "a_contacter", label: "À contacter", pct: 0 },
  { id: "contacte", label: "Contacté", pct: 10 },
  { id: "rdv_obtenu", label: "RDV obtenu", pct: 50 },
  { id: "rdv_effectue", label: "RDV effectué – En attente de retour", pct: 75 },
  { id: "proposition", label: "Proposition / devis envoyé", pct: 90 },
  { id: "bc_valide", label: "Bon de commande validé", pct: 100 },
  { id: "perdu", label: "Perdu / pas intéressé", pct: 0 },
];
const ETAPE = Object.fromEntries(ETAPES.map((e) => [e.id, e]));
const CATEGORIES = [
  { id: "entreprise", label: "Entreprises & bureaux d'études", court: "Entreprise" },
  { id: "ecole", label: "Écoles, universités & centres de formation", court: "École / Université" },
  { id: "particulier", label: "Particuliers, formateurs & enseignants", court: "Particulier / Formateur" },
];
const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
const APPROCHES = ["Prise de contact (appel)", "E-mail", "WhatsApp", "Rendez-vous planifié", "Entretien en présentiel",
  "Démonstration / présentation", "Salon / événement", "Recommandation"];
const TYPES_ECHANGE = ["Appel", "E-mail", "WhatsApp", "Visite / entretien", "Démonstration", "Relance", "Autre"];
const PRIORITES = ["Haute", "Moyenne", "Basse"];
// Ordre des groupes, identique à la base Notion
const TYPE_ORDER = ["Industrie", "Énergie - eau & pétrole", "Port & logistique", "Écoles & centres de formation",
  "Fablabs & incubateurs", "BTP & génie civil", "Bureaux d'études - architectes & géomètres",
  "Électricité - froid & climatisation", "Promotion immobilière", "Institutions & ordres professionnels"];
const typeRank = (t) => { const i = TYPE_ORDER.indexOf(t); return i < 0 ? TYPE_ORDER.length : i; };
const LOGICIELS = ["AutoCAD", "Fusion 360", "SOLIDWORKS", "Revit", "Civil 3D", "Navisworks"];
const TABS = [
  { id: "dashboard", label: "Tableau de bord", icon: "🏠" },
  { id: "prospects", label: "Clients potentiels", icon: "🎯" },
  { id: "situation", label: "Situation réelle des clients", icon: "💼" },
  { id: "bons", label: "Suivi bons de commande", icon: "📋" },
  { id: "projection", label: "Simulation & projection", icon: "📊" },
  { id: "prix", label: "Prix", icon: "💲" },
  { id: "equipe", label: "Équipe", icon: "👥" },
];

// ---------------------------------------------------------------- État
const S = {
  user: null, profile: null,
  db: { prospects: [], interactions: [], bons_commande: [], produits: [], profiles: [] },
  online: [], tab: "dashboard",
  f: { cat: "tous", q: "", type: "", zone: "", prio: "", etape: "", cible: false },
};
const $ = (s) => document.querySelector(s);

// ---------------------------------------------------------------- Utilitaires
function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
const nf = new Intl.NumberFormat("fr-FR");
const fcfa = (n) => (n == null || n === "" ? "—" : nf.format(Math.round(Number(n))) + " FCFA");
const fdate = (d) => (d ? new Date(d).toLocaleDateString("fr-FR") : "");
const today = () => new Date().toISOString().slice(0, 10);
const isAdmin = () => S.profile?.role === "admin";
const initials = (s) => (s || "?").split(/[\s.@_-]+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join("");
const personName = (id) => { const p = S.db.profiles.find((x) => x.id === id); return p ? (p.nom || p.email) : ""; };
const prospect = (id) => S.db.prospects.find((p) => p.id === id);
const bcValides = () => S.db.bons_commande.filter((b) => b.statut === "valide");
const badge = (etape) => `<span class="badge e-${esc(etape)}">${esc(ETAPE[etape]?.label || etape)}</span>`;
const pctOf = (p) => (ETAPE[p.etape]?.pct ?? 0);

function toast(msg, err = false) {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "toast" + (err ? " err" : "");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.add("hidden"), 3500);
}

async function run(fn, okMsg) {
  try {
    const r = await fn();
    if (okMsg) toast(okMsg);
    return r;
  } catch (e) {
    toast(e.message || String(e), true);
    throw e;
  }
}

// ---------------------------------------------------------------- Démarrage
async function start() {
  const theme = localStorage.getItem("cpa-theme");
  if (theme) document.documentElement.dataset.theme = theme;
  await data.init();
  if (data.MODE_DEMO) $("#demo-banner").classList.remove("hidden");
  data.onAuthChange((ev) => { if (ev === "SIGNED_OUT") location.reload(); });
  S.user = await data.currentUser();
  $("#loading").classList.add("hidden");
  S.user ? enterApp() : showLogin();
}

function showLogin() {
  $("#app").classList.add("hidden");
  $("#login").classList.remove("hidden");
}

$("#login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const err = $("#login-error");
  err.classList.add("hidden");
  try {
    S.user = await data.signIn($("#login-email").value.trim(), $("#login-password").value);
    enterApp();
  } catch (ex) {
    err.textContent = ex.message;
    err.classList.remove("hidden");
  }
});

$("#toggle-pwd").addEventListener("click", () => {
  const input = $("#login-password");
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  const b = $("#toggle-pwd");
  const label = show ? "Masquer le code" : "Afficher le code";
  b.setAttribute("aria-pressed", String(show));
  b.setAttribute("aria-label", label);
  b.title = label;
  b.querySelector(".eye-open").classList.toggle("hidden", show);
  b.querySelector(".eye-closed").classList.toggle("hidden", !show);
  input.focus();
});

$("#forgot").addEventListener("click", async () => {
  const email = $("#login-email").value.trim();
  if (!email) { toast("Saisissez d'abord votre e-mail.", true); return; }
  await run(() => data.resetPassword(email), "Si ce compte existe, un e-mail de réinitialisation a été envoyé.");
});

async function enterApp() {
  $("#login").classList.add("hidden");
  $("#app").classList.remove("hidden");
  S.profile = await run(() => data.loadProfile(S.user));
  $("#me").textContent = S.profile.nom || S.profile.email;
  await refresh();
  data.subscribeChanges(debounce(refresh, 400));
  data.joinPresence(S.profile, (list) => { S.online = list; renderOnline(); if (S.tab === "equipe") render(); }, setConn);
  window.addEventListener("online", () => setConn("SUBSCRIBED"));
  window.addEventListener("offline", () => setConn("OFFLINE"));
}

function debounce(fn, ms) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

async function refresh() {
  S.db = await run(() => data.loadAll());
  render();
}

function setConn(status) {
  const off = status !== "SUBSCRIBED" || !navigator.onLine;
  $("#conn").classList.toggle("hidden", !off);
}

function renderOnline() {
  $("#online-count").textContent = S.online.length;
  $("#online-list").innerHTML = `<div class="muted" style="padding:4px 8px 8px;font-size:12px">Connectés en ce moment</div>` +
    S.online.map((u) => `<div class="person"><div class="avatar">${esc(initials(u.nom))}</div>
      <div><b>${esc(u.nom)}</b>${u.id === S.profile.id ? " (vous)" : ""}<small>${esc(u.email)} · depuis ${new Date(u.depuis).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</small></div></div>`).join("");
}

$("#online-btn").addEventListener("click", (e) => {
  e.stopPropagation();
  const l = $("#online-list");
  l.classList.toggle("hidden");
  $("#online-btn").setAttribute("aria-expanded", String(!l.classList.contains("hidden")));
});
document.addEventListener("click", () => $("#online-list").classList.add("hidden"));
$("#theme-btn").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("cpa-theme", next);
});
$("#logout-btn").addEventListener("click", async () => { await data.signOut(); location.reload(); });

// ---------------------------------------------------------------- Rendu général
function render() {
  $("#tabs").innerHTML = TABS.map((t) => {
    const count = t.id === "prospects" ? `<span class="count">${S.db.prospects.length}</span>` : "";
    return `<button class="tab ${S.tab === t.id ? "active" : ""}" data-tab="${t.id}">${t.icon} ${esc(t.label)} ${count}</button>`;
  }).join("");
  const views = { dashboard: viewDashboard, prospects: viewProspects, situation: viewSituation, bons: viewBons,
    projection: viewProjection, prix: viewPrix, equipe: viewEquipe };
  const keepFocus = document.activeElement?.id;
  const pos = document.activeElement?.selectionStart;
  $("#main").innerHTML = views[S.tab]();
  if (keepFocus && document.getElementById(keepFocus)) {
    const el = document.getElementById(keepFocus);
    el.focus();
    if (pos != null && el.setSelectionRange) el.setSelectionRange(pos, pos);
  }
}

$("#tabs").addEventListener("click", (e) => {
  const b = e.target.closest("[data-tab]");
  if (!b) return;
  S.tab = b.dataset.tab;
  render();
  window.scrollTo({ top: 0 });
});

// ---------------------------------------------------------------- Tableau de bord
function viewDashboard() {
  const P = S.db.prospects;
  const abordes = P.filter((p) => p.etape !== "a_contacter");
  const rdv = P.filter((p) => ["rdv_obtenu", "rdv_effectue", "proposition", "bc_valide"].includes(p.etape));
  const bcs = bcValides();
  const ca = bcs.reduce((s, b) => s + Number(b.montant_fcfa || 0), 0);
  const clientsBc = new Set(bcs.map((b) => b.prospect_id)).size;

  const cats = CATEGORIES.map((c) => {
    const list = P.filter((p) => p.categorie === c.id);
    const ab = list.filter((p) => p.etape !== "a_contacter").length;
    const cl = new Set(bcs.filter((b) => prospect(b.prospect_id)?.categorie === c.id).map((b) => b.prospect_id)).size;
    return `<div class="card cat-card"><h3>${esc(c.label)}</h3><div class="cat-stats">
      <div><b>${list.length}</b><span>prospects</span></div>
      <div><b>${ab}</b><span>abordés</span></div>
      <div><b>${cl}</b><span>clients (BC)</span></div></div></div>`;
  }).join("");

  const max = Math.max(1, ...ETAPES.map((e) => P.filter((p) => p.etape === e.id).length));
  const funnel = ETAPES.map((e) => {
    const n = P.filter((p) => p.etape === e.id).length;
    return `<div class="funnel-row"><span>${badge(e.id)}</span><div class="bar"><i style="width:${(n / max) * 100}%"></i></div><b class="num">${n}</b></div>`;
  }).join("");

  const todo = P.filter((p) => p.prochaine_date && !["bc_valide", "perdu"].includes(p.etape))
    .sort((a, b) => a.prochaine_date.localeCompare(b.prochaine_date)).slice(0, 8);
  const todoHtml = todo.length ? todo.map((p) => `<div class="list-item" data-open="${p.id}">
      <div><b>${esc(p.nom)}</b><br><small>${esc(p.prochaine_action || "Action à préciser")}</small></div>
      <small class="${p.prochaine_date < today() ? "late" : ""}">${fdate(p.prochaine_date)}</small></div>`).join("")
    : `<p class="empty">Aucune action planifiée. Renseignez « Prochaine action » dans les fiches clients.</p>`;

  const last = [...S.db.interactions].sort((a, b) => (b.created_at || "").localeCompare(a.created_at || "")).slice(0, 8);
  const lastHtml = last.length ? last.map((i) => `<div class="list-item" data-open="${i.prospect_id}">
      <div><b>${esc(prospect(i.prospect_id)?.nom || "Client supprimé")}</b> · ${esc(i.type || "")}<br><small>${esc(i.resume || "")}</small></div>
      <small>${fdate(i.date)}<br>${esc(personName(i.auteur))}</small></div>`).join("")
    : `<p class="empty">Aucun échange enregistré pour l'instant.</p>`;

  return `
  <div class="section-title"><h2>Vue d'ensemble</h2>${data.MODE_DEMO ? `<span class="pill offline">Mode démo</span>` : ""}</div>
  <div class="grid kpis">
    ${kpi("Prospects", P.length, `${P.filter((p) => p.cible_cle).length} cibles clés ⭐`)}
    ${kpi("Clients abordés", abordes.length, `${P.length ? Math.round((abordes.length / P.length) * 100) : 0} % de la liste`)}
    ${kpi("Rendez-vous obtenus", rdv.length, "RDV obtenus ou plus avancés")}
    ${kpi("Bons de commande validés", bcs.length, `${clientsBc} client(s)`)}
    ${kpi("Chiffre d'affaires validé", fcfa(ca), "BC validés uniquement")}
  </div>
  <div class="grid cols-3">${cats}</div>
  <div class="grid cols-2">
    <div class="card"><div class="section-title" style="margin-bottom:14px"><h2>Entonnoir de prospection</h2></div><div class="funnel">${funnel}</div></div>
    <div class="card"><div class="section-title" style="margin-bottom:14px"><h2>Prochaines actions</h2></div><div class="list">${todoHtml}</div></div>
  </div>
  <div class="card"><div class="section-title" style="margin-bottom:14px"><h2>Derniers échanges</h2></div><div class="list">${lastHtml}</div></div>`;
}

function kpi(label, value, sub) {
  return `<div class="card kpi"><div class="label">${esc(label)}</div><div class="value">${esc(value)}</div><div class="sub">${esc(sub)}</div></div>`;
}

// ---------------------------------------------------------------- Clients potentiels
function filtered() {
  const f = S.f;
  const q = f.q.toLowerCase();
  return S.db.prospects.filter((p) =>
    (f.cat === "tous" || p.categorie === f.cat) &&
    (!f.type || p.type === f.type) && (!f.zone || p.zone === f.zone) &&
    (!f.prio || p.priorite === f.prio) && (!f.etape || p.etape === f.etape) &&
    (!f.cible || p.cible_cle) &&
    (!q || [p.nom, p.secteur, p.activite, p.email, p.telephone, p.interlocuteur, p.adresse].join(" ").toLowerCase().includes(q)));
}

const uniq = (k) => [...new Set(S.db.prospects.map((p) => p[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
const opts = (list, sel, all) => `<option value="">${esc(all)}</option>` +
  list.map((v) => { const [val, lab] = Array.isArray(v) ? v : [v, v]; return `<option value="${esc(val)}" ${val === sel ? "selected" : ""}>${esc(lab)}</option>`; }).join("");

function viewProspects() {
  const f = S.f;
  const list = filtered().sort((a, b) =>
    typeRank(a.type) - typeRank(b.type) || (a.type || "").localeCompare(b.type || "", "fr") || (b.cible_cle - a.cible_cle) ||
    (a.zone || "").localeCompare(b.zone || "", "fr") || a.nom.localeCompare(b.nom, "fr"));
  const segs = [["tous", "Tous"], ...CATEGORIES.map((c) => [c.id, c.label])].map(([id, l]) => {
    const n = id === "tous" ? S.db.prospects.length : S.db.prospects.filter((p) => p.categorie === id).length;
    return `<button data-cat="${id}" class="${f.cat === id ? "active" : ""}">${esc(l)} (${n})</button>`;
  }).join("");

  let rows = "", group = null;
  for (const p of list) {
    if (p.type !== group) {
      group = p.type;
      const n = list.filter((x) => x.type === group).length;
      rows += `<tr class="group"><td colspan="9">${esc(group || "Sans type")} (${n})</td></tr>`;
    }
    rows += `<tr class="clickable" data-open="${p.id}">
      <td>${p.cible_cle ? '<span class="star" title="Cible clé">⭐</span>' : ""}</td>
      <td class="name">${esc(p.nom)}<br><span class="muted" style="font-weight:400">${esc(p.secteur || "")}</span></td>
      <td>${esc(p.zone || "")}</td><td>${esc(p.priorite || "")}</td><td>${badge(p.etape)}</td>
      <td>${esc(p.telephone || "")}</td><td>${esc(p.email || "")}</td>
      <td>${esc((p.logiciels || []).join(", "))}</td><td>${esc(personName(p.responsable))}</td></tr>`;
  }

  return `
  <div class="section-title"><h2>Clients potentiels</h2>
    <div style="display:flex;gap:8px"><button class="btn" data-action="export">⬇ Exporter (Excel)</button>
    <button class="btn primary" data-action="new-prospect">+ Nouveau client</button></div></div>
  <div class="seg" id="seg">${segs}</div>
  <div class="card filters">
    <label>Recherche<input id="f-q" value="${esc(f.q)}" placeholder="Nom, secteur, e-mail, contact…"></label>
    <label>Type<select id="f-type">${opts(uniq("type"), f.type, "Tous")}</select></label>
    <label>Zone<select id="f-zone">${opts(uniq("zone"), f.zone, "Toutes")}</select></label>
    <label>Priorité<select id="f-prio">${opts(PRIORITES, f.prio, "Toutes")}</select></label>
    <label>Étape<select id="f-etape">${opts(ETAPES.map((e) => [e.id, e.label]), f.etape, "Toutes")}</select></label>
    <label class="check"><input type="checkbox" id="f-cible" ${f.cible ? "checked" : ""}> Cibles clés</label>
    <button class="btn ghost" data-action="reset-filters">Réinitialiser</button>
  </div>
  <p class="hint">${list.length} résultat(s). Cliquez sur une ligne pour ouvrir la fiche, noter un échange ou changer l'étape.</p>
  <div class="table-wrap"><table>
    <thead><tr><th></th><th>Client</th><th>Zone</th><th>Priorité</th><th>Étape</th><th>Téléphone</th><th>E-mail</th><th>Logiciels CPA</th><th>Responsable</th></tr></thead>
    <tbody>${rows || `<tr><td colspan="9" class="empty">Aucun client ne correspond à ces filtres.</td></tr>`}</tbody>
  </table></div>`;
}

// ---------------------------------------------------------------- Situation réelle
function viewSituation() {
  const list = S.db.prospects.filter((p) => p.etape !== "a_contacter")
    .sort((a, b) => pctOf(b) - pctOf(a) || a.nom.localeCompare(b.nom, "fr"));
  const rows = list.map((p) => {
    const nbc = S.db.bons_commande.filter((b) => b.prospect_id === p.id && b.statut === "valide").length;
    const pc = pctOf(p);
    return `<tr class="clickable" data-open="${p.id}">
      <td class="name">${esc(p.nom)}</td><td>${esc(CAT[p.categorie]?.court || "")}</td>
      <td>${esc(p.approche || "—")}</td><td>${badge(p.etape)}</td><td class="num"><b>${nbc}</b></td>
      <td class="num"><span class="pct ${pc < 50 ? "low" : ""}">${pc} %</span></td></tr>`;
  }).join("");
  const bcs = bcValides();
  const bcRows = bcs.map((b) => `<tr><td>${esc(b.numero)}</td><td class="name">${esc(prospect(b.prospect_id)?.nom || "")}</td>
    <td>${fdate(b.date)}</td><td>${esc(b.objet || "")}</td><td class="num">${fcfa(b.montant_fcfa)}</td></tr>`).join("");
  return `
  <p class="hint">Les statistiques ne comptent que les bons de commande validés. Les BC non validés figurent dans le registre tant qu'ils ne sont pas validés.</p>
  <div class="section-title"><h2>Situation réelle des clients</h2></div>
  <p class="hint">Synchronisé automatiquement avec « Clients potentiels » : toute structure dont l'étape dépasse « À contacter » apparaît ici, avec son approche et ses bons de commande.</p>
  <div class="table-wrap"><table>
    <thead><tr><th>Client</th><th>Catégorie</th><th>Approche</th><th>Étape</th><th class="num">Bons de commande</th><th class="num">Avancement</th></tr></thead>
    <tbody>${rows || `<tr><td colspan="6" class="empty">Aucun client abordé pour l'instant. Changez l'étape d'un prospect dans « Clients potentiels ».</td></tr>`}</tbody>
  </table></div>
  <div class="section-title"><h2>✓ Bons de commande validés (${bcs.length})</h2></div>
  ${bcs.length ? `<div class="table-wrap"><table><thead><tr><th>N°</th><th>Client</th><th>Date</th><th>Objet</th><th class="num">Montant</th></tr></thead><tbody>${bcRows}</tbody></table></div>`
    : `<p class="hint">Aucun bon de commande validé à ce jour.</p>`}`;
}

// ---------------------------------------------------------------- Bons de commande
function viewBons() {
  const list = [...S.db.bons_commande].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const tot = (st) => list.filter((b) => b.statut === st).reduce((s, b) => s + Number(b.montant_fcfa || 0), 0);
  const rows = list.map((b) => `<tr>
    <td><b>${esc(b.numero)}</b></td><td class="name clickable" data-open="${b.prospect_id}">${esc(prospect(b.prospect_id)?.nom || "")}</td>
    <td>${fdate(b.date)}</td><td>${esc(b.objet || "")}</td><td class="num">${fcfa(b.montant_fcfa)}</td>
    <td><span class="badge bc-statut-${b.statut}">${{ en_attente: "En attente de validation", valide: "Validé", annule: "Annulé" }[b.statut]}</span>
      ${b.valide_le ? `<br><small class="muted">${fdate(b.valide_le)} · ${esc(personName(b.valide_par))}</small>` : ""}</td>
    <td style="white-space:nowrap">${b.statut === "en_attente" ? `<button class="btn sm" data-action="edit-bc" data-id="${b.id}">Modifier</button>
      ${isAdmin() ? `<button class="btn sm success" data-action="valider-bc" data-id="${b.id}">Valider</button>
      <button class="btn sm danger" data-action="annuler-bc" data-id="${b.id}">Annuler</button>` : ""}` : ""}</td></tr>`).join("");
  return `
  <div class="section-title"><h2>Suivi des bons de commande</h2><button class="btn primary" data-action="new-bc">+ Nouveau bon de commande</button></div>
  <div class="grid kpis">
    ${kpi("En attente de validation", list.filter((b) => b.statut === "en_attente").length, fcfa(tot("en_attente")))}
    ${kpi("Validés", list.filter((b) => b.statut === "valide").length, fcfa(tot("valide")))}
    ${kpi("Annulés", list.filter((b) => b.statut === "annule").length, fcfa(tot("annule")))}
  </div>
  <p class="hint">${isAdmin() ? "En tant qu'administrateur, vous pouvez valider ou annuler les bons en attente." : "Seul un administrateur peut valider un bon de commande."} Un bon validé fait passer le client à l'étape « Bon de commande validé ».</p>
  <div class="table-wrap"><table>
    <thead><tr><th>N°</th><th>Client</th><th>Date</th><th>Objet</th><th class="num">Montant</th><th>Statut</th><th></th></tr></thead>
    <tbody>${rows || `<tr><td colspan="7" class="empty">Aucun bon de commande enregistré.</td></tr>`}</tbody></table></div>`;
}

// ---------------------------------------------------------------- Simulation & projection
function viewProjection() {
  const objectif = Number(localStorage.getItem("cpa-objectif") || 0);
  const realise = bcValides().reduce((s, b) => s + Number(b.montant_fcfa || 0), 0);
  const pipe = S.db.prospects.filter((p) => !["a_contacter", "perdu", "bc_valide"].includes(p.etape));
  const pondere = pipe.reduce((s, p) => s + Number(p.potentiel_fcfa || 0) * pctOf(p) / 100, 0);
  const brut = pipe.reduce((s, p) => s + Number(p.potentiel_fcfa || 0), 0);
  const w = (v) => (objectif ? Math.min(100, (v / objectif) * 100) : 0);
  const byCat = CATEGORIES.map((c) => {
    const l = pipe.filter((p) => p.categorie === c.id);
    const pond = l.reduce((s, p) => s + Number(p.potentiel_fcfa || 0) * pctOf(p) / 100, 0);
    return `<tr><td>${esc(c.label)}</td><td class="num">${l.length}</td><td class="num">${fcfa(l.reduce((s, p) => s + Number(p.potentiel_fcfa || 0), 0))}</td><td class="num">${fcfa(pond)}</td></tr>`;
  }).join("");
  const rows = pipe.sort((a, b) => pctOf(b) - pctOf(a)).map((p) => `<tr class="clickable" data-open="${p.id}">
    <td class="name">${esc(p.nom)}</td><td>${badge(p.etape)}</td><td class="num">${pctOf(p)} %</td>
    <td class="num">${p.potentiel_fcfa ? fcfa(p.potentiel_fcfa) : '<span class="muted">à estimer</span>'}</td>
    <td class="num">${fcfa(Number(p.potentiel_fcfa || 0) * pctOf(p) / 100)}</td></tr>`).join("");
  return `
  <div class="section-title"><h2>Simulation & projection</h2></div>
  <p class="hint">Le montant pondéré = montant potentiel × avancement de l'étape. Renseignez le « Montant potentiel » dans chaque fiche client.</p>
  <div class="card grid" style="grid-template-columns:minmax(220px,320px) 1fr;align-items:end">
    <label>Objectif de chiffre d'affaires (FCFA)<input id="objectif" type="number" min="0" step="100000" value="${objectif || ""}" placeholder="ex. 50000000"></label>
    <div><div class="progress"><i style="width:${w(realise)}%;background:var(--ok)"></i><i style="width:${Math.max(0, Math.min(100 - w(realise), w(pondere)))}%;background:var(--cpa);opacity:.55"></i></div>
    <p class="hint" style="margin-top:6px">Réalisé : <b>${fcfa(realise)}</b> · Projeté pondéré : <b>${fcfa(pondere)}</b>${objectif ? ` · Atteinte prévisionnelle : <b>${Math.round(((realise + pondere) / objectif) * 100)} %</b>` : ""}</p></div>
  </div>
  <div class="grid kpis">${kpi("Réalisé (BC validés)", fcfa(realise), "")}${kpi("Pipeline brut", fcfa(brut), `${pipe.length} opportunités en cours`)}${kpi("Pipeline pondéré", fcfa(pondere), "selon l'avancement")}${kpi("Projection totale", fcfa(realise + pondere), "réalisé + pondéré")}</div>
  <div class="table-wrap"><table><thead><tr><th>Catégorie</th><th class="num">Opportunités</th><th class="num">Potentiel brut</th><th class="num">Pondéré</th></tr></thead><tbody>${byCat}</tbody></table></div>
  <div class="table-wrap"><table><thead><tr><th>Client</th><th>Étape</th><th class="num">Avancement</th><th class="num">Montant potentiel</th><th class="num">Pondéré</th></tr></thead>
  <tbody>${rows || `<tr><td colspan="5" class="empty">Aucune opportunité en cours.</td></tr>`}</tbody></table></div>`;
}

// ---------------------------------------------------------------- Prix
function viewPrix() {
  const rows = [...S.db.produits].sort((a, b) => (a.categorie || "").localeCompare(b.categorie || "") || a.nom.localeCompare(b.nom))
    .map((p) => `<tr class="${isAdmin() ? "clickable" : ""}" ${isAdmin() ? `data-action="edit-produit" data-id="${p.id}"` : ""}>
      <td class="name">${esc(p.nom)}</td><td>${esc(p.editeur || "")}</td><td>${esc(p.categorie || "")}</td><td>${esc(p.unite || "")}</td>
      <td class="num">${p.prix_fcfa ? fcfa(p.prix_fcfa) : '<span class="muted">à renseigner</span>'}</td><td>${esc(p.notes || "")}</td></tr>`).join("");
  return `
  <div class="section-title"><h2>Catalogue et prix</h2>${isAdmin() ? `<button class="btn primary" data-action="new-produit">+ Nouveau produit</button>` : ""}</div>
  <p class="hint">${isAdmin() ? "Cliquez sur une ligne pour modifier un prix." : "Les prix sont tenus à jour par un administrateur."}</p>
  <div class="table-wrap"><table><thead><tr><th>Produit / service</th><th>Éditeur</th><th>Catégorie</th><th>Unité</th><th class="num">Prix</th><th>Notes</th></tr></thead>
  <tbody>${rows || `<tr><td colspan="6" class="empty">Catalogue vide.</td></tr>`}</tbody></table></div>`;
}

// ---------------------------------------------------------------- Équipe
function viewEquipe() {
  const onlineIds = new Set(S.online.map((u) => u.id));
  const people = S.db.profiles.length ? S.db.profiles : [S.profile];
  const rows = people.map((p) => {
    const nb = S.db.prospects.filter((x) => x.responsable === p.id).length;
    return `<tr><td><div class="person" style="padding:0;display:flex;gap:10px;align-items:center"><div class="avatar">${esc(initials(p.nom || p.email))}</div><b>${esc(p.nom || "")}</b></div></td>
      <td>${esc(p.email || "")}</td><td>${p.role === "admin" ? "Administrateur" : "Commercial"}</td>
      <td>${onlineIds.has(p.id) ? '<span class="badge e-bc_valide">En ligne</span>' : `<span class="muted">${p.last_seen ? "Vu le " + new Date(p.last_seen).toLocaleString("fr-FR") : "Hors ligne"}</span>`}</td>
      <td class="num">${nb}</td></tr>`;
  }).join("");
  return `
  <div class="section-title"><h2>Équipe</h2></div>
  <div class="table-wrap"><table><thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th>Présence</th><th class="num">Clients suivis</th></tr></thead><tbody>${rows}</tbody></table></div>
  <div class="grid cols-2">
    <form class="card grid" id="form-me">
      <h3>Mon profil</h3>
      <label>Nom affiché<input name="nom" value="${esc(S.profile.nom || "")}" required></label>
      <label>Nouveau code d'accès (laisser vide pour ne pas changer)<input name="pwd" type="password" minlength="8" autocomplete="new-password"></label>
      <button class="btn primary">Enregistrer</button>
    </form>
    <div class="card"><h3>Ajouter un membre</h3>
      <p class="hint" style="margin-top:8px">Pour des raisons de sécurité, les comptes sont créés par un administrateur dans Supabase :
      <b>Authentication › Users › Add user</b> (e-mail + code d'accès). La personne apparaît ici dès sa première connexion.
      Pour la rendre administrateur, voir le guide (README).</p>
      ${data.MODE_DEMO ? `<p class="hint">Mode démo : <button class="link" data-action="reset-demo">réinitialiser les données de démonstration</button>.</p>` : ""}
    </div>
  </div>`;
}

// ---------------------------------------------------------------- Interactions dans la page
$("#main").addEventListener("click", async (e) => {
  const seg = e.target.closest("[data-cat]");
  if (seg) { S.f.cat = seg.dataset.cat; render(); return; }
  const act = e.target.closest("[data-action]");
  if (act) { await handleAction(act.dataset.action, act.dataset.id); return; }
  const open = e.target.closest("[data-open]");
  if (open) openProspect(open.dataset.open);
});

$("#main").addEventListener("input", (e) => {
  const map = { "f-q": "q" };
  if (map[e.target.id]) { S.f[map[e.target.id]] = e.target.value; render(); }
  if (e.target.id === "objectif") { localStorage.setItem("cpa-objectif", e.target.value); }
});
$("#main").addEventListener("change", (e) => {
  const map = { "f-type": "type", "f-zone": "zone", "f-prio": "prio", "f-etape": "etape" };
  if (map[e.target.id]) { S.f[map[e.target.id]] = e.target.value; render(); }
  if (e.target.id === "f-cible") { S.f.cible = e.target.checked; render(); }
  if (e.target.id === "objectif") render();
});
$("#main").addEventListener("submit", async (e) => {
  if (e.target.id !== "form-me") return;
  e.preventDefault();
  const fd = new FormData(e.target);
  await run(async () => {
    if (!data.MODE_DEMO || S.db.profiles.some((p) => p.id === S.profile.id)) {
      S.profile = await data.update("profiles", S.profile.id, { nom: fd.get("nom") }, S.profile);
    }
    if (fd.get("pwd")) await data.changePassword(fd.get("pwd"));
  }, "Profil enregistré.");
  $("#me").textContent = S.profile.nom;
  refresh();
});

async function handleAction(a, id) {
  if (a === "new-prospect") return openProspect(null);
  if (a === "reset-filters") { S.f = { cat: S.f.cat, q: "", type: "", zone: "", prio: "", etape: "", cible: false }; return render(); }
  if (a === "export") return exportCsv();
  if (a === "new-bc") return openBc(null);
  if (a === "edit-bc") return openBc(id);
  if (a === "valider-bc") return validerBc(id);
  if (a === "annuler-bc") {
    if (!confirm("Annuler ce bon de commande ?")) return;
    await run(() => data.update("bons_commande", id, { statut: "annule", valide_par: S.profile.id, valide_le: new Date().toISOString() }, S.profile), "Bon de commande annulé.");
    return refresh();
  }
  if (a === "new-produit") return openProduit(null);
  if (a === "edit-produit") return openProduit(id);
  if (a === "reset-demo") { if (confirm("Effacer toutes les données de démonstration ?")) { data.resetDemo(); location.reload(); } }
}

async function validerBc(id) {
  const b = S.db.bons_commande.find((x) => x.id === id);
  if (!confirm(`Valider le bon ${b.numero} (${fcfa(b.montant_fcfa)}) ?`)) return;
  await run(async () => {
    await data.update("bons_commande", id, { statut: "valide", valide_par: S.profile.id, valide_le: new Date().toISOString() }, S.profile);
    await data.update("prospects", b.prospect_id, { etape: "bc_valide" }, S.profile);
  }, "Bon de commande validé.");
  refresh();
}

// ---------------------------------------------------------------- Fenêtres
function openModal(html) {
  $("#modal-card").innerHTML = html;
  $("#modal").classList.remove("hidden");
  document.body.style.overflow = "hidden";
}
function closeModal() {
  $("#modal").classList.add("hidden");
  document.body.style.overflow = "";
}
$("#modal").addEventListener("click", (e) => {
  if (e.target.id === "modal" || e.target.closest("[data-close]")) closeModal();
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

const field = (label, name, value, type = "text", cls = "") =>
  `<label class="${cls}">${esc(label)}<input name="${name}" type="${type}" value="${esc(value ?? "")}"></label>`;
const area = (label, name, value, cls = "span-3") => `<label class="${cls}">${esc(label)}<textarea name="${name}">${esc(value ?? "")}</textarea></label>`;
const select = (label, name, list, value, cls = "", blank = "—") =>
  `<label class="${cls}">${esc(label)}<select name="${name}">${opts(list, value ?? "", blank)}</select></label>`;

function openProspect(id) {
  const p = id ? prospect(id) : { categorie: S.f.cat !== "tous" ? S.f.cat : "entreprise", etape: "a_contacter", logiciels: [], responsable: S.profile.id };
  if (!p) return;
  const inter = id ? S.db.interactions.filter((i) => i.prospect_id === id).sort((a, b) => (b.date || "").localeCompare(a.date || "")) : [];
  const bcs = id ? S.db.bons_commande.filter((b) => b.prospect_id === id) : [];
  const people = S.db.profiles.length ? S.db.profiles : [S.profile];
  openModal(`
  <form id="form-prospect">
    <div class="modal-head"><h3>${p.cible_cle ? "⭐ " : ""}${esc(p.nom || "Nouveau client")}</h3>
      <div style="display:flex;gap:8px;align-items:center">${id ? badge(p.etape) + ` <span class="pct ${pctOf(p) < 50 ? "low" : ""}">${pctOf(p)} %</span>` : ""}
      <button type="button" class="icon-btn" data-close aria-label="Fermer">✕</button></div></div>
    <div class="modal-body">
      <fieldset><legend>Suivi commercial</legend><div class="form-grid">
        ${select("Étape", "etape", ETAPES.map((e) => [e.id, `${e.label} (${e.pct} %)`]), p.etape, "", "À contacter")}
        ${select("Approche", "approche", APPROCHES, p.approche)}
        ${select("Responsable", "responsable", people.map((x) => [x.id, x.nom || x.email]), p.responsable, "", "Non attribué")}
        ${field("Prochaine action", "prochaine_action", p.prochaine_action, "text", "span-2")}
        ${field("Date prévue", "prochaine_date", p.prochaine_date, "date")}
        ${field("Montant potentiel (FCFA)", "potentiel_fcfa", p.potentiel_fcfa, "number")}
        ${select("Priorité", "priorite", PRIORITES, p.priorite)}
        <label class="check" style="align-self:end"><input type="checkbox" name="cible_cle" ${p.cible_cle ? "checked" : ""}> Cible clé ⭐</label>
      </div></fieldset>
      <fieldset><legend>Identité</legend><div class="form-grid">
        <label class="span-2">Nom<input name="nom" required value="${esc(p.nom || "")}"></label>
        ${select("Catégorie de client", "categorie", CATEGORIES.map((c) => [c.id, c.label]), p.categorie, "", "—")}
        ${field("Type", "type", p.type)}
        ${field("Zone", "zone", p.zone)}
        ${field("Secteur", "secteur", p.secteur)}
        ${area("Activité", "activite", p.activite)}
        ${area("Besoins en logiciels", "besoins", p.besoins)}
        <label class="span-3">Logiciels CPA à proposer<div class="seg">${LOGICIELS.map((l) =>
          `<label class="check"><input type="checkbox" name="logiciels" value="${esc(l)}" ${(p.logiciels || []).includes(l) ? "checked" : ""}> ${esc(l)}</label>`).join("")}</div></label>
      </div></fieldset>
      <fieldset><legend>Contacts</legend><div class="form-grid">
        ${field("Interlocuteur", "interlocuteur", p.interlocuteur)}
        ${field("Téléphone", "telephone", p.telephone)}
        ${field("E-mail", "email", p.email)}
        ${field("Site web", "site_web", p.site_web)}
        ${field("Adresse", "adresse", p.adresse, "text", "span-2")}
        ${field("Taille / importance", "taille", p.taille)}
        ${field("Fiabilité du contact", "fiabilite", p.fiabilite)}
        ${field("Source", "source", p.source)}
        ${area("Commentaires", "commentaires", p.commentaires)}
      </div></fieldset>
      ${id ? `
      <fieldset><legend>Historique des échanges (${inter.length})</legend>
        <div class="form-grid" id="new-inter">
          <label>Date<input type="date" id="i-date" value="${today()}"></label>
          <label>Type<select id="i-type">${TYPES_ECHANGE.map((t) => `<option>${esc(t)}</option>`).join("")}</select></label>
          <label>&nbsp;<button type="button" class="btn" data-inter="add">+ Ajouter l'échange</button></label>
          <label class="span-3">Résumé<textarea id="i-resume" placeholder="Ce qui a été dit, besoin exprimé, suite convenue…"></textarea></label>
        </div>
        <div class="timeline" style="margin-top:12px">${inter.map((i) => `<div class="ev"><b>${esc(i.type || "")}</b> · ${fdate(i.date)} <small>· ${esc(personName(i.auteur))}</small><br>${esc(i.resume || "")}</div>`).join("") || '<p class="hint">Aucun échange enregistré.</p>'}</div>
      </fieldset>
      <fieldset><legend>Bons de commande (${bcs.length})</legend>
        ${bcs.map((b) => `<div class="list-item" style="cursor:default"><span><b>${esc(b.numero)}</b> · ${esc(b.objet || "")}</span><span>${fcfa(b.montant_fcfa)} <span class="badge bc-statut-${b.statut}">${{ en_attente: "En attente", valide: "Validé", annule: "Annulé" }[b.statut]}</span></span></div>`).join("") || '<p class="hint">Aucun bon de commande.</p>'}
        <button type="button" class="btn" style="margin-top:10px" data-bc-for="${id}">+ Nouveau bon de commande</button>
      </fieldset>
      <p class="hint">Dernière modification : ${p.updated_at ? new Date(p.updated_at).toLocaleString("fr-FR") : "—"}${p.updated_by ? " par " + esc(personName(p.updated_by)) : ""}</p>` : ""}
    </div>
    <div class="modal-foot">
      <div>${id && isAdmin() ? `<button type="button" class="btn danger" data-del="${id}">Supprimer</button>` : ""}</div>
      <div style="display:flex;gap:8px"><button type="button" class="btn" data-close>Fermer</button><button class="btn primary">Enregistrer</button></div>
    </div>
  </form>`);

  const form = $("#form-prospect");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const row = {};
    for (const k of ["nom", "categorie", "type", "zone", "secteur", "activite", "besoins", "interlocuteur", "telephone", "email",
      "site_web", "adresse", "taille", "fiabilite", "source", "commentaires", "etape", "approche", "responsable",
      "prochaine_action", "prochaine_date", "priorite"]) row[k] = (fd.get(k) || "").toString().trim() || null;
    row.etape = row.etape || "a_contacter";
    row.categorie = row.categorie || "entreprise";
    row.potentiel_fcfa = fd.get("potentiel_fcfa") ? Number(fd.get("potentiel_fcfa")) : null;
    row.cible_cle = fd.get("cible_cle") === "on";
    row.logiciels = fd.getAll("logiciels");
    await run(() => (id ? data.update("prospects", id, row, S.profile) : data.insert("prospects", row, S.profile)), "Fiche enregistrée.");
    closeModal();
    refresh();
  });
  form.querySelector("[data-inter]")?.addEventListener("click", async () => {
    const resume = $("#i-resume").value.trim();
    if (!resume) { toast("Écrivez un résumé de l'échange.", true); return; }
    await run(async () => {
      await data.insert("interactions", { prospect_id: id, date: $("#i-date").value || today(), type: $("#i-type").value, resume, auteur: S.profile.id }, S.profile);
      if (p.etape === "a_contacter") await data.update("prospects", id, { etape: "contacte" }, S.profile);
    }, "Échange ajouté.");
    await refresh();
    openProspect(id);
  });
  form.querySelector("[data-bc-for]")?.addEventListener("click", () => openBc(null, id));
  form.querySelector("[data-del]")?.addEventListener("click", async () => {
    if (!confirm(`Supprimer définitivement « ${p.nom} » et son historique ?`)) return;
    await run(() => data.remove("prospects", id), "Client supprimé.");
    closeModal();
    refresh();
  });
}

function nextBcNumber() {
  const y = new Date().getFullYear();
  const n = S.db.bons_commande.filter((b) => (b.numero || "").startsWith(`BC-${y}-`)).length + 1;
  return `BC-${y}-${String(n).padStart(3, "0")}`;
}

function openBc(id, prospectId) {
  const b = id ? S.db.bons_commande.find((x) => x.id === id) : { numero: nextBcNumber(), date: today(), prospect_id: prospectId, statut: "en_attente" };
  const clients = [...S.db.prospects].sort((a, c) => a.nom.localeCompare(c.nom, "fr")).map((p) => [p.id, p.nom]);
  openModal(`
  <form id="form-bc">
    <div class="modal-head"><h3>${id ? "Bon de commande " + esc(b.numero) : "Nouveau bon de commande"}</h3><button type="button" class="icon-btn" data-close aria-label="Fermer">✕</button></div>
    <div class="modal-body"><div class="form-grid">
      ${field("Numéro", "numero", b.numero)}
      ${field("Date", "date", b.date, "date")}
      ${field("Montant (FCFA)", "montant_fcfa", b.montant_fcfa, "number")}
      <label class="span-3">Client<select name="prospect_id" required>${opts(clients, b.prospect_id, "Choisir un client…")}</select></label>
      <label class="span-3">Objet (produits, licences, formations)<input name="objet" value="${esc(b.objet || "")}" list="produits-list" placeholder="ex. 3 licences Fusion + formation"></label>
      <datalist id="produits-list">${S.db.produits.map((p) => `<option value="${esc(p.nom)}">`).join("")}</datalist>
      ${area("Notes", "notes", b.notes)}
    </div><p class="hint">Le bon est enregistré « en attente » ; il ne compte dans les statistiques qu'une fois validé par un administrateur.</p></div>
    <div class="modal-foot"><span></span><div style="display:flex;gap:8px"><button type="button" class="btn" data-close>Fermer</button><button class="btn primary">Enregistrer</button></div></div>
  </form>`);
  $("#form-bc").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const row = { numero: fd.get("numero"), date: fd.get("date") || today(), prospect_id: fd.get("prospect_id"),
      montant_fcfa: Number(fd.get("montant_fcfa") || 0), objet: fd.get("objet") || null, notes: fd.get("notes") || null };
    if (!id) { row.statut = "en_attente"; row.cree_par = S.profile.id; }
    await run(async () => {
      if (id) await data.update("bons_commande", id, row, S.profile);
      else {
        await data.insert("bons_commande", row, S.profile);
        const p = prospect(row.prospect_id);
        if (p && ["a_contacter", "contacte", "rdv_obtenu", "rdv_effectue"].includes(p.etape)) {
          await data.update("prospects", p.id, { etape: "proposition" }, S.profile);
        }
      }
    }, "Bon de commande enregistré.");
    closeModal();
    refresh();
  });
}

function openProduit(id) {
  const p = id ? S.db.produits.find((x) => x.id === id) : { categorie: "Licence" };
  openModal(`
  <form id="form-produit">
    <div class="modal-head"><h3>${id ? esc(p.nom) : "Nouveau produit"}</h3><button type="button" class="icon-btn" data-close aria-label="Fermer">✕</button></div>
    <div class="modal-body"><div class="form-grid">
      <label class="span-2">Nom<input name="nom" required value="${esc(p.nom || "")}"></label>
      ${field("Éditeur", "editeur", p.editeur)}
      ${select("Catégorie", "categorie", ["Licence", "Formation", "Service"], p.categorie)}
      ${field("Unité", "unite", p.unite)}
      ${field("Prix (FCFA)", "prix_fcfa", p.prix_fcfa, "number")}
      ${area("Notes", "notes", p.notes)}
    </div></div>
    <div class="modal-foot"><div>${id ? `<button type="button" class="btn danger" data-del>Supprimer</button>` : ""}</div>
      <div style="display:flex;gap:8px"><button type="button" class="btn" data-close>Fermer</button><button class="btn primary">Enregistrer</button></div></div>
  </form>`);
  const form = $("#form-produit");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const row = { nom: fd.get("nom"), editeur: fd.get("editeur") || null, categorie: fd.get("categorie") || null,
      unite: fd.get("unite") || null, prix_fcfa: fd.get("prix_fcfa") ? Number(fd.get("prix_fcfa")) : null, notes: fd.get("notes") || null };
    await run(() => (id ? data.update("produits", id, row, S.profile) : data.insert("produits", row, S.profile)), "Produit enregistré.");
    closeModal();
    refresh();
  });
  form.querySelector("[data-del]")?.addEventListener("click", async () => {
    if (!confirm("Supprimer ce produit ?")) return;
    await run(() => data.remove("produits", id), "Produit supprimé.");
    closeModal();
    refresh();
  });
}

// ---------------------------------------------------------------- Export Excel (CSV)
function exportCsv() {
  const cols = [["nom", "Client"], ["categorie", "Catégorie"], ["type", "Type"], ["zone", "Zone"], ["cible_cle", "Cible clé"],
    ["priorite", "Priorité"], ["etape", "Étape"], ["approche", "Approche"], ["telephone", "Téléphone"], ["email", "E-mail"],
    ["interlocuteur", "Interlocuteur"], ["adresse", "Adresse"], ["site_web", "Site web"], ["secteur", "Secteur"],
    ["besoins", "Besoins logiciels"], ["logiciels", "Logiciels CPA"], ["potentiel_fcfa", "Montant potentiel (FCFA)"],
    ["prochaine_action", "Prochaine action"], ["prochaine_date", "Date prévue"], ["responsable", "Responsable"], ["commentaires", "Commentaires"]];
  const cell = (p, k) => {
    let v = p[k];
    if (k === "categorie") v = CAT[v]?.label;
    if (k === "etape") v = ETAPE[v]?.label;
    if (k === "cible_cle") v = v ? "Oui" : "";
    if (k === "logiciels") v = (v || []).join(", ");
    if (k === "responsable") v = personName(v);
    return `"${String(v ?? "").replace(/"/g, '""')}"`;
  };
  const csv = "﻿" + [cols.map((c) => `"${c[1]}"`).join(";"), ...filtered().map((p) => cols.map((c) => cell(p, c[0])).join(";"))].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = `CPA_clients_${today()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

start();
