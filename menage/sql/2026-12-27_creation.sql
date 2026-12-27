-- Ménage Maison : création de la base (projet Supabase « Menage Maison », à part des autres applis).
-- Aucune donnée de la famille ici : prénoms, codes et tâches sont seulement dans la base.
-- Les tables sont dans un schéma fermé ; l'appli passe uniquement par les fonctions public.mm_*.
-- Une erreur attendue est renvoyée sous la forme {"erreur":"…"} (et non levée) : sinon le compteur d'essais serait annulé.
create extension if not exists pgcrypto with schema extensions;
create schema if not exists menage;
revoke all on schema menage from public, anon, authenticated;

create table menage.maisons (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,          -- code de la maison (dans le lien d'invitation)
  cle_hash text,                           -- clé à usage unique du premier gestionnaire
  config jsonb not null default '{}',      -- membres, pièces, tâches, mot de la semaine…
  version int not null default 1,
  cree_le timestamptz not null default now()
);
create table menage.codes (
  maison_id uuid references menage.maisons on delete cascade,
  membre text not null,
  pin_hash text,
  echecs int not null default 0,
  bloque_jusqua timestamptz,
  primary key (maison_id, membre)
);
create table menage.appareils (
  jeton_hash text primary key,
  maison_id uuid not null references menage.maisons on delete cascade,
  membre text not null,
  vu_le timestamptz not null default now()
);
create index on menage.appareils (maison_id, membre);
create table menage.passages (
  id uuid primary key default gen_random_uuid(),
  maison_id uuid not null references menage.maisons on delete cascade,
  tache text not null,
  jour date not null,
  membre text,                             -- vide = à prendre
  statut text not null default 'a_faire' check (statut in ('a_faire','fait','refaire')),
  fait_par text,
  fait_le timestamptz,
  souci text check (length(souci) <= 200), -- « je ne peux pas » et pourquoi
  mot text check (length(mot) <= 200)      -- mot du gestionnaire (à refaire)
);
create index on menage.passages (maison_id, jour);
create index on menage.passages (maison_id, tache, fait_le);
alter table menage.maisons enable row level security;
alter table menage.codes enable row level security;
alter table menage.appareils enable row level security;
alter table menage.passages enable row level security;

create function menage.h(t text) returns text language sql immutable set search_path = '' as
$$ select encode(extensions.digest(coalesce(t,''), 'sha256'), 'hex') $$;

create function menage.est_chef(cfg jsonb, m text) returns boolean language sql immutable set search_path = '' as
$$ select exists (select 1 from jsonb_array_elements(coalesce(cfg->'membres','[]')) x where x->>'id' = m and (x->>'chef')::boolean) $$;

create function menage.membre_ok(cfg jsonb, m text) returns boolean language sql immutable set search_path = '' as
$$ select exists (select 1 from jsonb_array_elements(coalesce(cfg->'membres','[]')) x where x->>'id' = m) $$;

-- Qui est derrière ce jeton ? Un membre retiré par le gestionnaire perd l'accès.
create function menage.qui(jeton text) returns table (maison uuid, membre text, chef boolean)
language sql stable set search_path = '' as
$$ select a.maison_id, a.membre, menage.est_chef(m.config, a.membre)
   from menage.appareils a join menage.maisons m on m.id = a.maison_id
   where a.jeton_hash = menage.h(jeton) and menage.membre_ok(m.config, a.membre) $$;

create function public.mm_entree(p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m menage.maisons;
begin
  select * into m from menage.maisons where code_hash = menage.h(upper(trim(p_code)));
  if not found then return '{"erreur":"CODE"}'; end if;
  return jsonb_build_object('nom', m.config->>'nom', 'membres', (
    select coalesce(jsonb_agg(jsonb_build_object('id', x->>'id', 'prenom', x->>'prenom', 'emoji', x->>'emoji', 'couleur', x->'couleur',
      'chef', coalesce((x->>'chef')::boolean, false),
      'pin', exists (select 1 from menage.codes c where c.maison_id = m.id and c.membre = x->>'id' and c.pin_hash is not null)) order by o), '[]')
    from jsonb_array_elements(m.config->'membres') with ordinality t(x, o)));
end $$;

create function public.mm_connexion(p_code text, p_membre text, p_pin text default null, p_cle text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m menage.maisons; c menage.codes; jeton text;
begin
  select * into m from menage.maisons where code_hash = menage.h(upper(trim(p_code)));
  if not found then return '{"erreur":"CODE"}'; end if;
  if not menage.membre_ok(m.config, p_membre) then return '{"erreur":"MEMBRE"}'; end if;
  insert into menage.codes (maison_id, membre) values (m.id, p_membre) on conflict do nothing;
  select * into c from menage.codes where maison_id = m.id and membre = p_membre for update;
  if c.bloque_jusqua > now() then return '{"erreur":"BLOQUE"}'; end if;
  if c.pin_hash is null and menage.est_chef(m.config, p_membre) then
    -- premier passage du gestionnaire : il faut sa clé, et il choisit son code
    if m.cle_hash is null or p_cle is null or m.cle_hash <> menage.h(upper(trim(p_cle))) then return '{"erreur":"CLE"}'; end if;
    if coalesce(p_pin, '') !~ '^[0-9]{4,8}$' then return '{"erreur":"PIN_A_CREER"}'; end if;
    update menage.codes set pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf')) where maison_id = m.id and membre = p_membre;
    update menage.maisons set cle_hash = null where id = m.id;
  elsif c.pin_hash is not null and extensions.crypt(coalesce(p_pin, ''), c.pin_hash) <> c.pin_hash then
    if coalesce(p_pin, '') = '' then return '{"erreur":"PIN"}'; end if;
    update menage.codes set echecs = case when echecs >= 4 then 0 else echecs + 1 end,
      bloque_jusqua = case when echecs >= 4 then now() + interval '10 minutes' end
      where maison_id = m.id and membre = p_membre;
    return '{"erreur":"PIN"}';
  end if;
  update menage.codes set echecs = 0, bloque_jusqua = null where maison_id = m.id and membre = p_membre;
  jeton := encode(extensions.gen_random_bytes(24), 'hex');
  delete from menage.appareils where vu_le < now() - interval '200 days';
  insert into menage.appareils (jeton_hash, maison_id, membre) values (menage.h(jeton), m.id, p_membre);
  return jsonb_build_object('jeton', jeton);
end $$;

create function public.mm_lire(p_jeton text, p_du date, p_au date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q record; m menage.maisons;
begin
  select * into q from menage.qui(p_jeton);
  if q.maison is null then return '{"erreur":"SESSION"}'; end if;
  if p_au - p_du > 190 then return '{"erreur":"PERIODE"}'; end if;
  update menage.appareils set vu_le = now() where jeton_hash = menage.h(p_jeton) and vu_le < now() - interval '1 hour';
  select * into m from menage.maisons where id = q.maison;
  return jsonb_build_object('moi', q.membre, 'chef', q.chef, 'config', m.config, 'version', m.version,
    'pins', (select coalesce(jsonb_agg(c.membre), '[]') from menage.codes c where c.maison_id = m.id and c.pin_hash is not null),
    'passages', (select coalesce(jsonb_agg(to_jsonb(p) - 'maison_id' order by p.jour, p.id), '[]') from menage.passages p
      where p.maison_id = m.id and p.jour between p_du and p_au),
    'dernieres', (select coalesce(jsonb_object_agg(d.tache, d.x), '{}') from
      (select distinct on (p.tache) p.tache, jsonb_build_object('jour', (p.fait_le at time zone 'Europe/Paris')::date, 'par', p.fait_par) x
       from menage.passages p where p.maison_id = m.id and p.statut = 'fait' order by p.tache, p.fait_le desc) d));
end $$;

create function public.mm_config(p_jeton text, p_config jsonb, p_version int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q record; v int;
begin
  select * into q from menage.qui(p_jeton);
  if q.maison is null then return '{"erreur":"SESSION"}'; end if;
  if not q.chef then return '{"erreur":"DROIT"}'; end if;
  if length(p_config::text) > 200000 or jsonb_typeof(p_config->'membres') is distinct from 'array' then return '{"erreur":"CONTENU"}'; end if;
  -- le gestionnaire ne peut pas s'enlever lui-même, et un nouveau gestionnaire doit déjà avoir un code
  if not menage.est_chef(p_config, q.membre) then return '{"erreur":"CHEF"}'; end if;
  if exists (select 1 from jsonb_array_elements(p_config->'membres') x where (x->>'chef')::boolean and not exists
    (select 1 from menage.codes c where c.maison_id = q.maison and c.membre = x->>'id' and c.pin_hash is not null)) then return '{"erreur":"CHEF_SANS_CODE"}'; end if;
  update menage.maisons set config = p_config, version = version + 1 where id = q.maison and version = p_version returning version into v;
  if v is null then return '{"erreur":"VERSION"}'; end if;
  delete from menage.appareils a where a.maison_id = q.maison and not menage.membre_ok(p_config, a.membre);
  return jsonb_build_object('version', v);
end $$;

-- Publie un planning : remplace ce qui n'est pas encore fait entre les deux dates, garde ce qui est fait.
create function public.mm_planifier(p_jeton text, p_du date, p_au date, p_passages jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q record; n int;
begin
  select * into q from menage.qui(p_jeton);
  if q.maison is null then return '{"erreur":"SESSION"}'; end if;
  if not q.chef then return '{"erreur":"DROIT"}'; end if;
  if p_au < p_du or p_au - p_du > 45 or jsonb_array_length(p_passages) > 1500 then return '{"erreur":"CONTENU"}'; end if;
  delete from menage.passages where maison_id = q.maison and jour between p_du and p_au and statut <> 'fait';
  insert into menage.passages (maison_id, tache, jour, membre)
    select q.maison, x->>'tache', (x->>'jour')::date, nullif(x->>'membre', '') from jsonb_array_elements(p_passages) x
    where (x->>'jour')::date between p_du and p_au;
  get diagnostics n = row_count;
  return jsonb_build_object('ok', n);
end $$;

-- Actions de tous sur un passage : fait, a_faire (annuler), prendre, souci.
create function public.mm_action(p_jeton text, p_id uuid, p_action text, p_texte text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q record; p menage.passages;
begin
  select * into q from menage.qui(p_jeton);
  if q.maison is null then return '{"erreur":"SESSION"}'; end if;
  select * into p from menage.passages where id = p_id and maison_id = q.maison for update;
  if not found then return '{"erreur":"ABSENT"}'; end if;
  if p_action = 'fait' then
    if p.statut = 'fait' then return to_jsonb(p) - 'maison_id'; end if;
    update menage.passages set statut = 'fait', fait_par = q.membre, fait_le = now(), souci = null, mot = null where id = p_id;
  elsif p_action = 'a_faire' then
    if not (q.chef or q.membre in (coalesce(p.fait_par, ''), coalesce(p.membre, ''))) then return '{"erreur":"DROIT"}'; end if;
    update menage.passages set statut = 'a_faire', fait_par = null, fait_le = null where id = p_id;
  elsif p_action = 'prendre' then
    if p.membre is not null and p.membre <> q.membre then return '{"erreur":"PRIS"}'; end if;
    update menage.passages set membre = q.membre, souci = null where id = p_id;
  elsif p_action = 'souci' then
    if p.membre is distinct from q.membre then return '{"erreur":"DROIT"}'; end if;
    update menage.passages set souci = nullif(left(trim(p_texte), 200), '') where id = p_id;
  elsif p_action = 'refaire' then
    if not q.chef then return '{"erreur":"DROIT"}'; end if;
    update menage.passages set statut = 'refaire', mot = nullif(left(trim(p_texte), 200), ''), fait_par = null, fait_le = null where id = p_id;
  else return '{"erreur":"ACTION"}'; end if;
  return (select to_jsonb(x) - 'maison_id' from menage.passages x where x.id = p_id);
end $$;

-- Gestionnaire : ajoute (p_id vide), change la personne ou le jour, ou supprime un passage.
create function public.mm_passage(p_jeton text, p_id uuid, p_tache text, p_jour date, p_membre text, p_suppr boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q record; r menage.passages;
begin
  select * into q from menage.qui(p_jeton);
  if q.maison is null then return '{"erreur":"SESSION"}'; end if;
  if not q.chef then return '{"erreur":"DROIT"}'; end if;
  if p_suppr then
    delete from menage.passages where id = p_id and maison_id = q.maison;
    return '{"ok":1}';
  elsif p_id is null then
    insert into menage.passages (maison_id, tache, jour, membre) values (q.maison, p_tache, p_jour, nullif(p_membre, '')) returning * into r;
  else
    update menage.passages set jour = p_jour, membre = nullif(p_membre, ''), souci = null where id = p_id and maison_id = q.maison returning * into r;
    if not found then return '{"erreur":"ABSENT"}'; end if;
  end if;
  return to_jsonb(r) - 'maison_id';
end $$;

-- Code personnel : chacun le sien ; le gestionnaire peut effacer celui d'un autre (code oublié).
create function public.mm_pin(p_jeton text, p_ancien text, p_nouveau text, p_membre text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q record; c menage.codes; m menage.maisons;
begin
  select * into q from menage.qui(p_jeton);
  if q.maison is null then return '{"erreur":"SESSION"}'; end if;
  select * into m from menage.maisons where id = q.maison;
  if p_membre is not null and p_membre <> q.membre then
    if not q.chef or menage.est_chef(m.config, p_membre) then return '{"erreur":"DROIT"}'; end if;
    delete from menage.codes where maison_id = q.maison and membre = p_membre;
    return '{"ok":1}';
  end if;
  insert into menage.codes (maison_id, membre) values (q.maison, q.membre) on conflict do nothing;
  select * into c from menage.codes where maison_id = q.maison and membre = q.membre for update;
  if c.bloque_jusqua > now() then return '{"erreur":"BLOQUE"}'; end if;
  if c.pin_hash is not null and extensions.crypt(coalesce(p_ancien, ''), c.pin_hash) <> c.pin_hash then
    update menage.codes set echecs = case when echecs >= 4 then 0 else echecs + 1 end,
      bloque_jusqua = case when echecs >= 4 then now() + interval '10 minutes' end where maison_id = q.maison and membre = q.membre;
    return '{"erreur":"PIN"}';
  end if;
  if coalesce(p_nouveau, '') = '' and not q.chef then
    update menage.codes set pin_hash = null, echecs = 0 where maison_id = q.maison and membre = q.membre;
  elsif coalesce(p_nouveau, '') ~ '^[0-9]{4,8}$' then
    update menage.codes set pin_hash = extensions.crypt(p_nouveau, extensions.gen_salt('bf')), echecs = 0 where maison_id = q.maison and membre = q.membre;
    delete from menage.appareils where maison_id = q.maison and membre = q.membre and jeton_hash <> menage.h(p_jeton);
  else return '{"erreur":"PIN_A_CREER"}'; end if;
  return '{"ok":1}';
end $$;

create function public.mm_sortie(p_jeton text) returns jsonb language sql security definer set search_path = '' as
$$ delete from menage.appareils where jeton_hash = menage.h(p_jeton); select '{"ok":1}'::jsonb $$;

revoke execute on all functions in schema menage from public, anon, authenticated;
revoke execute on function public.mm_entree(text), public.mm_connexion(text,text,text,text), public.mm_lire(text,date,date),
  public.mm_config(text,jsonb,int), public.mm_planifier(text,date,date,jsonb), public.mm_action(text,uuid,text,text),
  public.mm_passage(text,uuid,text,date,text,boolean), public.mm_pin(text,text,text,text), public.mm_sortie(text) from public, authenticated;
grant execute on function public.mm_entree(text), public.mm_connexion(text,text,text,text), public.mm_lire(text,date,date),
  public.mm_config(text,jsonb,int), public.mm_planifier(text,date,date,jsonb), public.mm_action(text,uuid,text,text),
  public.mm_passage(text,uuid,text,date,text,boolean), public.mm_pin(text,text,text,text), public.mm_sortie(text) to anon;
