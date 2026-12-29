-- Ménage Maison : une tâche confiée pour toute la semaine (rythme « hebdo ») n'est jamais relancée : elle n'a ni jour ni validation.
-- Version précédente : 2026-12-27b_rappels_ecran.sql.
create or replace function public.mm_srv_a_envoyer(p_secret text, p_maintenant timestamptz default now()) returns jsonb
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
       where p.maison_id = x.maison_id and p.membre = x.membre and p.statut <> 'fait' and p.jour between j - 7 and j and k->>'id' = p.tache
         and k->'freq'->>'t' is distinct from 'hebdo') taches
    from dus d join menage.rappels x using (endpoint))
  select coalesce(jsonb_agg(to_jsonb(prets)), '[]') into r from prets where taches is not null; -- rien à faire : pas de notification
  return r;
end $$;
