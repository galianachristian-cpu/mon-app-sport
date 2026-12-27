-- Ménage Maison : toutes les 10 minutes, la fonction « completer » pose les tâches propres qui manquent la semaine suivante.
select cron.schedule('menage-completer', '5-59/10 * * * *', $$
  select net.http_post(url := 'https://kdeewhyjwprkfvfmiagn.supabase.co/functions/v1/completer', body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron', (select valeur from menage.secrets where nom = 'cron'))) $$);
