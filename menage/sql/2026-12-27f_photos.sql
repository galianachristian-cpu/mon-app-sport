-- Ménage Maison : photos. « modele » = le résultat attendu d'une tâche (gestionnaire) ; « preuve » = la tâche faite (facultatif).
-- Les images restent dans le schéma fermé : seule la famille connectée les lit, par mm_photo_lire. Rien dans un dossier public.
-- Version précédente de mm_lire : 2026-12-27_creation.sql.

create table menage.photos (
  id uuid primary key default gen_random_uuid(),
  maison_id uuid not null references menage.maisons on delete cascade,
  tache text,                                                    -- modèle : une photo par tâche
  passage uuid references menage.passages on delete cascade,     -- preuve : une photo par passage
  membre text not null,
  cree_le timestamptz not null default now(),
  image bytea not null,                                          -- JPEG réduit par le téléphone
  check ((tache is null) <> (passage is null)),
  unique (maison_id, tache),
  unique (passage)
);
alter table menage.photos alter column image set storage external; -- un JPEG ne se compresse pas
alter table menage.photos enable row level security;
revoke all on menage.photos from public, anon, authenticated;

-- Tâche annulée ou à refaire : sa photo ne prouve plus rien.
create function menage.photo_perimee() returns trigger language plpgsql set search_path = '' as $$
begin
  delete from menage.photos where passage = new.id;
  return new;
end $$;
create trigger photo_perimee after update of statut on menage.passages for each row
  when (old.statut = 'fait' and new.statut <> 'fait') execute function menage.photo_perimee();

create function public.mm_photo_mettre(p_jeton text, p_genre text, p_cible text, p_image text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q record; p menage.passages; b bytea; n uuid;
begin
  select * into q from menage.qui(p_jeton);
  if q.maison is null then return '{"erreur":"SESSION"}'; end if;
  if q.membre = 'ecran' then return '{"erreur":"DROIT"}'; end if;
  if length(coalesce(p_image, '')) not between 100 and 900000 or p_image !~ '^[A-Za-z0-9+/]+=*$' then return '{"erreur":"IMAGE"}'; end if;
  begin b := decode(p_image, 'base64'); exception when others then return '{"erreur":"IMAGE"}'; end;
  if substring(b from 1 for 3) <> '\xffd8ff'::bytea then return '{"erreur":"IMAGE"}'; end if;
  -- ménage : preuves de plus de 5 semaines, modèles de tâches supprimées
  delete from menage.photos f where f.maison_id = q.maison and (
    (f.passage is not null and f.cree_le < now() - interval '35 days')
    or (f.tache is not null and not exists (select 1 from menage.maisons m, jsonb_array_elements(m.config->'taches') x
        where m.id = q.maison and x->>'id' = f.tache and not coalesce((x->>'sup')::boolean, false))));
  if (select count(*) from menage.photos f where f.maison_id = q.maison) >= 800 then return '{"erreur":"PLEIN"}'; end if;
  if p_genre = 'modele' then
    if not q.chef then return '{"erreur":"DROIT"}'; end if;
    if not exists (select 1 from menage.maisons m, jsonb_array_elements(m.config->'taches') x
      where m.id = q.maison and x->>'id' = p_cible and not coalesce((x->>'sup')::boolean, false)) then return '{"erreur":"ABSENT"}'; end if;
    delete from menage.photos where maison_id = q.maison and tache = p_cible;
    insert into menage.photos (maison_id, tache, membre, image) values (q.maison, p_cible, q.membre, b) returning id into n;
  elsif p_genre = 'preuve' then
    select * into p from menage.passages where id::text = p_cible and maison_id = q.maison for update;
    if not found or p.statut <> 'fait' then return '{"erreur":"ABSENT"}'; end if;
    if not (q.chef or q.membre in (coalesce(p.fait_par, ''), coalesce(p.membre, ''))) then return '{"erreur":"DROIT"}'; end if;
    delete from menage.photos where passage = p.id;
    insert into menage.photos (maison_id, passage, membre, image) values (q.maison, p.id, q.membre, b) returning id into n;
  else return '{"erreur":"ACTION"}'; end if;
  return jsonb_build_object('id', n);
end $$;

create function public.mm_photo_lire(p_jeton text, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare q record; b bytea;
begin
  select * into q from menage.qui(p_jeton);
  if q.maison is null then return '{"erreur":"SESSION"}'; end if;
  if q.membre = 'ecran' then return '{"erreur":"DROIT"}'; end if;
  select image into b from menage.photos where id = p_id and maison_id = q.maison;
  if b is null then return '{"erreur":"PHOTO"}'; end if;
  return jsonb_build_object('image', replace(encode(b, 'base64'), E'\n', ''));
end $$;

create function public.mm_photo_oter(p_jeton text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q record;
begin
  select * into q from menage.qui(p_jeton);
  if q.maison is null then return '{"erreur":"SESSION"}'; end if;
  if q.membre = 'ecran' then return '{"erreur":"DROIT"}'; end if;
  delete from menage.photos f where f.id = p_id and f.maison_id = q.maison and (q.chef or (f.passage is not null and
    (f.membre = q.membre or exists (select 1 from menage.passages p where p.id = f.passage and q.membre in (coalesce(p.fait_par, ''), coalesce(p.membre, ''))))));
  if not found and exists (select 1 from menage.photos f where f.id = p_id and f.maison_id = q.maison) then return '{"erreur":"DROIT"}'; end if;
  return '{"ok":1}';
end $$;

-- mm_lire dit en plus quelles photos existent (leur numéro seulement ; l'image se charge quand on ouvre la fiche).
create or replace function public.mm_lire(p_jeton text, p_du date, p_au date) returns jsonb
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
    'photos', jsonb_build_object(
      'modele', (select coalesce(jsonb_object_agg(f.tache, f.id), '{}') from menage.photos f where f.maison_id = m.id and f.tache is not null),
      'preuve', (select coalesce(jsonb_object_agg(f.passage, f.id), '{}') from menage.photos f where f.maison_id = m.id and f.passage is not null)),
    'dernieres', (select coalesce(jsonb_object_agg(d.tache, d.x), '{}') from
      (select distinct on (p.tache) p.tache, jsonb_build_object('jour', (p.fait_le at time zone 'Europe/Paris')::date, 'par', p.fait_par) x
       from menage.passages p where p.maison_id = m.id and p.statut = 'fait' order by p.tache, p.fait_le desc) d));
end $$;

revoke execute on function menage.photo_perimee() from public, anon, authenticated;
revoke execute on function public.mm_photo_mettre(text,text,text,text), public.mm_photo_lire(text,uuid), public.mm_photo_oter(text,uuid) from public, authenticated;
grant execute on function public.mm_photo_mettre(text,text,text,text), public.mm_photo_lire(text,uuid), public.mm_photo_oter(text,uuid) to anon;
