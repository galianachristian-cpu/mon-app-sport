-- Ménage Maison : rappels sur les téléphones, et écran partagé (iPad de la cuisine).

create table menage.rappels (
  endpoint text primary key,               -- adresse de notification de l'appareil
  maison_id uuid not null references menage.maisons on delete cascade,
  membre text not null,
  p256dh text not null,
  auth text not null,
  matin int check (matin between 0 and 1439),  -- minutes depuis minuit, heure de Paris ; vide = pas de rappel
  soir int check (soir between 0 and 1439),
  matin_le date,                           -- dernier envoi : un seul par jour
  soir_le date
);
create index on menage.rappels (maison_id, membre);
create table menage.secrets (nom text primary key, valeur text not null);
alter table menage.rappels enable row level security;
alter table menage.secrets enable row level security;
insert into menage.secrets values ('cron', encode(extensions.gen_random_bytes(24), 'hex'));

-- « ecran » : appareil partagé, sans prénom. Il coche au nom de quelqu'un, et ne règle rien.
create or replace function menage.qui(jeton text) returns table (maison uuid, membre text, chef boolean)
language sql stable set search_path = '' as
$$ select a.maison_id, a.membre, menage.est_chef(m.config, a.membre)
   from menage.appareils a join menage.maisons m on m.id = a.maison_id
   where a.jeton_hash = menage.h(jeton) and (a.membre = 'ecran' or menage.membre_ok(m.config, a.membre)) $$;

create function public.mm_ecran(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m menage.maisons; jeton text;
begin
  select * into m from menage.maisons where code_hash = menage.h(upper(trim(p_code)));
  if not found then return '{"erreur":"CODE"}'; end if;
  jeton := encode(extensions.gen_random_bytes(24), 'hex');
  delete from menage.appareils where maison_id = m.id and membre = 'ecran' and vu_le < now() - interval '30 days';
  insert into menage.appareils (jeton_hash, maison_id, membre) values (menage.h(jeton), m.id, 'ecran');
  return jsonb_build_object('jeton', jeton);
end $$;

-- Sur l'écran partagé, p_texte dit qui a fait la tâche (à défaut, la personne prévue).
create or replace function public.mm_action(p_jeton text, p_id uuid, p_action text, p_texte text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q record; p menage.passages; auteur text;
begin
  select * into q from menage.qui(p_jeton);
  if q.maison is null then return '{"erreur":"SESSION"}'; end if;
  select * into p from menage.passages where id = p_id and maison_id = q.maison for update;
  if not found then return '{"erreur":"ABSENT"}'; end if;
  auteur := q.membre;
  if q.membre = 'ecran' then
    if p_action not in ('fait', 'a_faire') then return '{"erreur":"DROIT"}'; end if;
    auteur := coalesce(p_texte, p.membre);
    if p_action = 'fait' and (auteur is null or not (select menage.membre_ok(m.config, auteur) from menage.maisons m where m.id = q.maison)) then return '{"erreur":"QUI"}'; end if;
  end if;
  if p_action = 'fait' then
    if p.statut = 'fait' then return to_jsonb(p) - 'maison_id'; end if;
    update menage.passages set statut = 'fait', fait_par = auteur, fait_le = now(), souci = null, mot = null where id = p_id;
  elsif p_action = 'a_faire' then
    if not (q.chef or q.membre in ('ecran', coalesce(p.fait_par, ''), coalesce(p.membre, ''))) then return '{"erreur":"DROIT"}'; end if;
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

-- Un membre retiré perd l'accès et ses rappels ; l'écran partagé reste.
create function menage.menage_membres() returns trigger language plpgsql set search_path = '' as $$
begin
  delete from menage.appareils a where a.maison_id = new.id and a.membre <> 'ecran' and not menage.membre_ok(new.config, a.membre);
  delete from menage.rappels r where r.maison_id = new.id and not menage.membre_ok(new.config, r.membre);
  return null;
end $$;
create trigger membres_retires after update of config on menage.maisons for each row execute function menage.menage_membres();

create or replace function public.mm_config(p_jeton text, p_config jsonb, p_version int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q record; v int;
begin
  select * into q from menage.qui(p_jeton);
  if q.maison is null then return '{"erreur":"SESSION"}'; end if;
  if not q.chef then return '{"erreur":"DROIT"}'; end if;
  if length(p_config::text) > 200000 or jsonb_typeof(p_config->'membres') is distinct from 'array' then return '{"erreur":"CONTENU"}'; end if;
  if not menage.est_chef(p_config, q.membre) then return '{"erreur":"CHEF"}'; end if;
  if exists (select 1 from jsonb_array_elements(p_config->'membres') x where (x->>'chef')::boolean and not exists
    (select 1 from menage.codes c where c.maison_id = q.maison and c.membre = x->>'id' and c.pin_hash is not null)) then return '{"erreur":"CHEF_SANS_CODE"}'; end if;
  update menage.maisons set config = p_config, version = version + 1 where id = q.maison and version = p_version returning version into v;
  if v is null then return '{"erreur":"VERSION"}'; end if;
  return jsonb_build_object('version', v);
end $$;

-- L'appareil s'abonne (ou se met à jour) ; heures vides toutes les deux = il se désabonne.
create function public.mm_rappel(p_jeton text, p_endpoint text, p_p256dh text, p_auth text, p_matin int, p_soir int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q record;
begin
  select * into q from menage.qui(p_jeton);
  if q.maison is null then return '{"erreur":"SESSION"}'; end if;
  if q.membre = 'ecran' then return '{"erreur":"DROIT"}'; end if;
  if p_matin is null and p_soir is null then
    delete from menage.rappels where endpoint = p_endpoint and maison_id = q.maison;
    return '{"ok":0}';
  end if;
  -- seulement les services de notification des navigateurs (Apple, Google, Mozilla, Microsoft)
  if length(p_endpoint) > 1000 or length(p_p256dh) > 200 or length(p_auth) > 100
    or p_endpoint !~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/' then return '{"erreur":"CONTENU"}'; end if;
  if (select count(*) from menage.rappels r where r.maison_id = q.maison and r.membre = q.membre and r.endpoint <> p_endpoint) >= 6 then
    delete from menage.rappels where maison_id = q.maison and membre = q.membre and endpoint <> p_endpoint;
  end if;
  insert into menage.rappels (endpoint, maison_id, membre, p256dh, auth, matin, soir) values (p_endpoint, q.maison, q.membre, p_p256dh, p_auth, p_matin, p_soir)
    on conflict (endpoint) do update set maison_id = excluded.maison_id, membre = excluded.membre, p256dh = excluded.p256dh, auth = excluded.auth, matin = excluded.matin, soir = excluded.soir;
  return '{"ok":1}';
end $$;

create function public.mm_cle_push() returns text language sql stable security definer set search_path = '' as
$$ select valeur from menage.secrets where nom = 'vapid_pub' $$;

/* ----- Réservé à la fonction d'envoi (rôle service_role) ----- */
-- Clés d'envoi : fabriquées par la fonction à son premier passage, jamais affichées.
create function public.mm_srv_cles(p_pub text default null, p_priv text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if p_pub is not null and not exists (select 1 from menage.secrets where nom = 'vapid_pub') then
    insert into menage.secrets values ('vapid_pub', p_pub), ('vapid_priv', p_priv);
  end if;
  return (select jsonb_object_agg(nom, valeur) from menage.secrets where nom like 'vapid%');
end $$;

-- Rappels à envoyer maintenant. L'envoi est noté avant : jamais deux fois le même jour.
create function public.mm_srv_a_envoyer(p_secret text, p_maintenant timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t timestamp := p_maintenant at time zone 'Europe/Paris'; j date := t::date; mn int := extract(hour from t) * 60 + extract(minute from t); r jsonb;
begin
  if not exists (select 1 from menage.secrets where nom = 'cron' and valeur = p_secret) then return '{"erreur":"DROIT"}'; end if;
  with dus as (
    select x.endpoint, 'matin' quand from menage.rappels x where mn between x.matin and x.matin + 40 and x.matin_le is distinct from j
    union all select x.endpoint, 'soir' from menage.rappels x where mn between x.soir and x.soir + 40 and x.soir_le is distinct from j),
  note as (update menage.rappels x set matin_le = case when exists (select 1 from dus d where d.endpoint = x.endpoint and d.quand = 'matin') then j else x.matin_le end,
      soir_le = case when exists (select 1 from dus d where d.endpoint = x.endpoint and d.quand = 'soir') then j else x.soir_le end
    where x.endpoint in (select endpoint from dus)),
  prets as (
    select x.endpoint, x.p256dh, x.auth, d.quand,
      (select jsonb_agg(jsonb_build_object('nom', k->>'nom', 'min', (k->>'min')::int) order by p.jour, p.id)
       from menage.passages p join menage.maisons m on m.id = p.maison_id
       cross join lateral jsonb_array_elements(m.config->'taches') k
       where p.maison_id = x.maison_id and p.membre = x.membre and p.statut <> 'fait' and p.jour between j - 7 and j and k->>'id' = p.tache) taches
    from dus d join menage.rappels x using (endpoint))
  select coalesce(jsonb_agg(to_jsonb(prets)), '[]') into r from prets where taches is not null; -- rien à faire : pas de notification
  return r;
end $$;

create function public.mm_srv_essai(p_jeton text, p_endpoint text) returns jsonb language sql stable security definer set search_path = '' as
$$ select to_jsonb(x) from (select r.endpoint, r.p256dh, r.auth from menage.rappels r join menage.qui(p_jeton) q on q.maison = r.maison_id and q.membre = r.membre where r.endpoint = p_endpoint) x $$;

create function public.mm_srv_perdu(p_endpoint text) returns void language sql security definer set search_path = '' as
$$ delete from menage.rappels where endpoint = p_endpoint $$;

revoke execute on all functions in schema menage from public, anon, authenticated;
revoke execute on function public.mm_ecran(text), public.mm_rappel(text,text,text,text,int,int), public.mm_cle_push() from public, authenticated;
grant execute on function public.mm_ecran(text), public.mm_rappel(text,text,text,text,int,int), public.mm_cle_push() to anon;
revoke execute on function public.mm_srv_cles(text,text), public.mm_srv_a_envoyer(text,timestamptz), public.mm_srv_essai(text,text), public.mm_srv_perdu(text) from public, anon, authenticated;
grant execute on function public.mm_srv_cles(text,text), public.mm_srv_a_envoyer(text,timestamptz), public.mm_srv_essai(text,text), public.mm_srv_perdu(text) to service_role;
