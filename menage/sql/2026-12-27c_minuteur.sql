-- Ménage Maison : toutes les 10 minutes, la fonction d'envoi regarde s'il y a des rappels à faire partir.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
select cron.schedule('menage-rappels', '*/10 * * * *', $$
  select net.http_post(url := 'https://kdeewhyjwprkfvfmiagn.supabase.co/functions/v1/rappels', body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron', (select valeur from menage.secrets where nom = 'cron')))
  where exists (select 1 from menage.rappels) $$);
