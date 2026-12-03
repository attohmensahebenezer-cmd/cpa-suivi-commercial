-- =====================================================================
-- CPA – Plateforme de suivi commercial : schéma de la base Supabase
-- À exécuter une seule fois dans Supabase > SQL Editor.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Utilisateurs (profils liés aux comptes de connexion) ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users on delete cascade,
  nom         text,
  email       text,
  role        text not null default 'commercial' check (role in ('admin', 'commercial')),
  last_seen   timestamptz,
  created_at  timestamptz not null default now()
);

-- Crée automatiquement le profil quand un compte est ajouté dans Authentication
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, nom)
  values (new.id, new.email, split_part(new.email, '@', 1))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------- Clients et prospects ----------
create table if not exists public.prospects (
  id              uuid primary key default gen_random_uuid(),
  nom             text not null,
  categorie       text not null default 'entreprise'
                  check (categorie in ('entreprise', 'ecole', 'particulier')),
  type            text,
  zone            text,
  cible_cle       boolean not null default false,
  priorite        text check (priorite in ('Haute', 'Moyenne', 'Basse')),
  secteur         text,
  activite        text,
  besoins         text,
  logiciels       text[] not null default '{}',
  telephone       text,
  email           text,
  site_web        text,
  adresse         text,
  interlocuteur   text,
  taille          text,
  fiabilite       text,
  source          text,
  commentaires    text,
  etape           text not null default 'a_contacter'
                  check (etape in ('a_contacter', 'contacte', 'rdv_obtenu', 'rdv_effectue',
                                   'proposition', 'bc_valide', 'perdu')),
  approche        text,
  responsable     uuid references public.profiles (id) on delete set null,
  potentiel_fcfa  numeric,
  prochaine_action text,
  prochaine_date  date,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  updated_by      uuid references public.profiles (id) on delete set null
);

create or replace function public.touch_updated() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

drop trigger if exists prospects_touch on public.prospects;
create trigger prospects_touch before update on public.prospects
  for each row execute function public.touch_updated();

-- ---------- Historique des échanges (appels, visites, e-mails…) ----------
create table if not exists public.interactions (
  id          uuid primary key default gen_random_uuid(),
  prospect_id uuid not null references public.prospects (id) on delete cascade,
  date        date not null default current_date,
  type        text,
  resume      text,
  auteur      uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

-- ---------- Bons de commande ----------
create table if not exists public.bons_commande (
  id           uuid primary key default gen_random_uuid(),
  numero       text unique,
  prospect_id  uuid not null references public.prospects (id) on delete restrict,
  date         date not null default current_date,
  objet        text,
  montant_fcfa numeric not null default 0,
  statut       text not null default 'en_attente' check (statut in ('en_attente', 'valide', 'annule')),
  notes        text,
  cree_par     uuid references public.profiles (id) on delete set null,
  valide_par   uuid references public.profiles (id) on delete set null,
  valide_le    timestamptz,
  created_at   timestamptz not null default now()
);

-- ---------- Catalogue et prix ----------
create table if not exists public.produits (
  id         uuid primary key default gen_random_uuid(),
  nom        text not null,
  editeur    text,
  categorie  text,
  unite      text,
  prix_fcfa  numeric,
  notes      text,
  actif      boolean not null default true,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- Sécurité : seules les personnes connectées voient et modifient les données.
-- =====================================================================
alter table public.profiles      enable row level security;
alter table public.prospects     enable row level security;
alter table public.interactions  enable row level security;
alter table public.bons_commande enable row level security;
alter table public.produits      enable row level security;

drop policy if exists "profils lisibles" on public.profiles;
create policy "profils lisibles" on public.profiles for select to authenticated using (true);
drop policy if exists "profil modifiable par soi" on public.profiles;
create policy "profil modifiable par soi" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (public.is_admin() or (id = auth.uid() and role = (select p.role from public.profiles p where p.id = auth.uid())));

drop policy if exists "prospects lecture" on public.prospects;
create policy "prospects lecture" on public.prospects for select to authenticated using (true);
drop policy if exists "prospects ajout" on public.prospects;
create policy "prospects ajout" on public.prospects for insert to authenticated with check (true);
drop policy if exists "prospects modif" on public.prospects;
create policy "prospects modif" on public.prospects for update to authenticated using (true) with check (true);
drop policy if exists "prospects suppression" on public.prospects;
create policy "prospects suppression" on public.prospects for delete to authenticated using (public.is_admin());

drop policy if exists "interactions lecture" on public.interactions;
create policy "interactions lecture" on public.interactions for select to authenticated using (true);
drop policy if exists "interactions ajout" on public.interactions;
create policy "interactions ajout" on public.interactions for insert to authenticated with check (true);
drop policy if exists "interactions suppression" on public.interactions;
create policy "interactions suppression" on public.interactions for delete to authenticated
  using (auteur = auth.uid() or public.is_admin());

drop policy if exists "bc lecture" on public.bons_commande;
create policy "bc lecture" on public.bons_commande for select to authenticated using (true);
drop policy if exists "bc ajout" on public.bons_commande;
create policy "bc ajout" on public.bons_commande for insert to authenticated
  with check (statut = 'en_attente' or public.is_admin());
drop policy if exists "bc modif" on public.bons_commande;
create policy "bc modif" on public.bons_commande for update to authenticated
  using (statut = 'en_attente' or public.is_admin())
  with check (statut = 'en_attente' or public.is_admin());   -- seul un admin valide ou annule
drop policy if exists "bc suppression" on public.bons_commande;
create policy "bc suppression" on public.bons_commande for delete to authenticated using (public.is_admin());

drop policy if exists "produits lecture" on public.produits;
create policy "produits lecture" on public.produits for select to authenticated using (true);
drop policy if exists "produits gestion" on public.produits;
create policy "produits gestion" on public.produits for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Accès par l'API : réservé aux personnes connectées, puis filtré par les règles ci-dessus
grant usage on schema public to anon, authenticated;
revoke all on public.profiles, public.prospects, public.interactions, public.bons_commande, public.produits from anon;
grant select, insert, update, delete on public.profiles, public.prospects, public.interactions,
  public.bons_commande, public.produits to authenticated;

-- Temps réel : les écrans se mettent à jour dès qu'un collègue modifie une fiche
do $$
declare t text;
begin
  foreach t in array array['prospects', 'interactions', 'bons_commande', 'produits', 'profiles'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
