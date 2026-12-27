-- Ménage Maison : « je ne peux pas » reporte la tâche à un autre jour. Elle reste à la même personne.
-- Versions précédentes : mm_planifier dans 2026-12-27_creation.sql, mm_srv_* dans 2026-12-27d_taches_propres.sql.
alter table menage.passages add column reporte_de date; -- jour prévu au départ ; vide = jamais reportée

-- La personne reporte sa tâche (p_jour), ou annule son report (p_jour vide).
create function public.mm_reporter(p_jeton text, p_id uuid, p_jour date, p_texte text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q record; p menage.passages; j date := (now() at time zone 'Europe/Paris')::date;
begin
  select * into q from menage.qui(p_jeton);
  if q.maison is null then return '{"erreur":"SESSION"}'; end if;
  select * into p from menage.passages where id = p_id and maison_id = q.maison for update;
  if not found then return '{"erreur":"ABSENT"}'; end if;
  if p.membre is distinct from q.membre or p.statut = 'fait' then return '{"erreur":"DROIT"}'; end if;
  if p_jour is null then
    update menage.passages set jour = coalesce(reporte_de, jour), reporte_de = null, souci = null where id = p_id;
  else
    if p_jour <= p.jour or p_jour < j or p_jour > j + 60 then return '{"erreur":"CONTENU"}'; end if;
    update menage.passages set jour = p_jour, reporte_de = coalesce(reporte_de, p.jour), souci = nullif(left(trim(p_texte), 200), '') where id = p_id;
  end if;
  return (select to_jsonb(x) - 'maison_id' from menage.passages x where x.id = p_id);
end $$;

-- Publier un planning n'efface plus les tâches reportées.
create or replace function public.mm_planifier(p_jeton text, p_du date, p_au date, p_passages jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q record; n int;
begin
  select * into q from menage.qui(p_jeton);
  if q.maison is null then return '{"erreur":"SESSION"}'; end if;
  if not q.chef then return '{"erreur":"DROIT"}'; end if;
  if p_au < p_du or p_au - p_du > 45 or jsonb_array_length(p_passages) > 1500 then return '{"erreur":"CONTENU"}'; end if;
  delete from menage.passages where maison_id = q.maison and jour between p_du and p_au and statut <> 'fait' and reporte_de is null;
  insert into menage.passages (maison_id, tache, jour, membre)
    select q.maison, x->>'tache', (x->>'jour')::date, nullif(x->>'membre', '') from jsonb_array_elements(p_passages) x
    where (x->>'jour')::date between p_du and p_au;
  get diagnostics n = row_count;
  return jsonb_build_object('ok', n);
end $$;

-- Tâches propres posées toutes seules : une tâche venue de la semaine d'avant ne remplace pas celle de la semaine.
create or replace function public.mm_srv_a_completer(p_secret text, p_maintenant timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare j date := (p_maintenant at time zone 'Europe/Paris')::date; l date := date_trunc('week', j)::date + 7;
begin
  if not exists (select 1 from menage.secrets where nom = 'cron' and valeur = p_secret) then return '{"erreur":"DROIT"}'; end if;
  delete from menage.auto_poses where lundi < j - 60;
  return coalesce((select jsonb_agg(jsonb_build_object('maison', m.id, 'version', m.version, 'config', m.config, 'aujourdhui', j, 'lundi', l,
    'deja', (select coalesce(jsonb_agg(a.tache), '[]') from menage.auto_poses a where a.maison_id = m.id and a.lundi = l),
    'passages', (select coalesce(jsonb_agg(jsonb_build_object('tache', p.tache, 'jour', p.jour, 'membre', p.membre, 'fait_par', p.fait_par, 'statut', p.statut)), '[]')
      from menage.passages p where p.maison_id = m.id and p.jour between l - 28 and l + 6
        and not (p.jour >= l and p.reporte_de is not null and p.reporte_de < l)))) from menage.maisons m), '[]');
end $$;
create or replace function public.mm_srv_completer(p_maison uuid, p_version int, p_lundi date, p_taches text[], p_passages jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform 1 from menage.maisons where id = p_maison and version = p_version for update;
  if not found then return -1; end if;
  with neuves as (insert into menage.auto_poses select p_maison, p_lundi, t from unnest(p_taches) t on conflict do nothing returning tache)
  insert into menage.passages (maison_id, tache, jour, membre)
    select p_maison, x->>'tache', (x->>'jour')::date, x->>'membre' from jsonb_array_elements(p_passages) x join neuves on neuves.tache = x->>'tache'
    where (x->>'jour')::date between p_lundi and p_lundi + 6
      and not exists (select 1 from menage.passages p where p.maison_id = p_maison and p.tache = x->>'tache' and p.jour between p_lundi and p_lundi + 6
        and coalesce(p.reporte_de, p.jour) >= p_lundi);
  get diagnostics n = row_count;
  return n;
end $$;

revoke execute on function public.mm_reporter(text,uuid,date,text) from public, authenticated;
grant execute on function public.mm_reporter(text,uuid,date,text) to anon;
