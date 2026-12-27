-- Ménage Maison : les tâches propres à chacun se posent toutes seules pour la semaine suivante.
-- La fonction « completer » calcule (menage/moteur.js), la base range. Chaque tâche n'est traitée qu'une fois par semaine :
-- si le gestionnaire la retire ou la déplace, elle ne revient pas.
create table menage.auto_poses (
  maison_id uuid not null references menage.maisons on delete cascade,
  lundi date not null,
  tache text not null,
  primary key (maison_id, lundi, tache)
);
alter table menage.auto_poses enable row level security;

-- Tout ce qu'il faut pour calculer la semaine suivante de chaque maison.
create function public.mm_srv_a_completer(p_secret text, p_maintenant timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare j date := (p_maintenant at time zone 'Europe/Paris')::date; l date := date_trunc('week', j)::date + 7;
begin
  if not exists (select 1 from menage.secrets where nom = 'cron' and valeur = p_secret) then return '{"erreur":"DROIT"}'; end if;
  delete from menage.auto_poses where lundi < j - 60;
  return coalesce((select jsonb_agg(jsonb_build_object('maison', m.id, 'version', m.version, 'config', m.config, 'aujourdhui', j, 'lundi', l,
    'deja', (select coalesce(jsonb_agg(a.tache), '[]') from menage.auto_poses a where a.maison_id = m.id and a.lundi = l),
    'passages', (select coalesce(jsonb_agg(jsonb_build_object('tache', p.tache, 'jour', p.jour, 'membre', p.membre, 'fait_par', p.fait_par, 'statut', p.statut)), '[]')
      from menage.passages p where p.maison_id = m.id and p.jour between l - 28 and l + 6))) from menage.maisons m), '[]');
end $$;

-- Range le résultat, si les réglages n'ont pas changé pendant le calcul.
create function public.mm_srv_completer(p_maison uuid, p_version int, p_lundi date, p_taches text[], p_passages jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform 1 from menage.maisons where id = p_maison and version = p_version for update;
  if not found then return -1; end if;
  with neuves as (insert into menage.auto_poses select p_maison, p_lundi, t from unnest(p_taches) t on conflict do nothing returning tache)
  insert into menage.passages (maison_id, tache, jour, membre)
    select p_maison, x->>'tache', (x->>'jour')::date, x->>'membre' from jsonb_array_elements(p_passages) x join neuves on neuves.tache = x->>'tache'
    where (x->>'jour')::date between p_lundi and p_lundi + 6
      and not exists (select 1 from menage.passages p where p.maison_id = p_maison and p.tache = x->>'tache' and p.jour between p_lundi and p_lundi + 6);
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on menage.auto_poses from public, anon, authenticated;
revoke execute on function public.mm_srv_a_completer(text,timestamptz), public.mm_srv_completer(uuid,int,date,text[],jsonb) from public, anon, authenticated;
grant execute on function public.mm_srv_a_completer(text,timestamptz), public.mm_srv_completer(uuid,int,date,text[],jsonb) to service_role;
