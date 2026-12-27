// Ménage Maison : pose toutes seules les tâches propres à chacun pour la semaine suivante. Déployée sur « Menage Maison », sous le nom « completer »,
// avec une copie de menage/moteur.js à côté : la redéployer quand le moteur change. Lancée par le minuteur (en-tête x-cron).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.47.10";
import "./moteur.js";

// deno-lint-ignore no-explicit-any
const M = (globalThis as any).Moteur;

Deno.serve(async (req: Request) => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const rpc = async (nom: string, args = {}) => { const { data, error } = await sb.rpc(nom, args); if (error) throw new Error(nom + " : " + error.message); return data; };
  try {
    const liste = await rpc("mm_srv_a_completer", { p_secret: req.headers.get("x-cron") ?? "" });
    if (liste.erreur) return Response.json(liste, { status: 401 });
    const poses: number[] = [];
    for (const m of liste) {
      const r = M.completer(m.config, m.lundi, m.passages, m.aujourdhui, m.deja);
      if (r.taches.length) poses.push(await rpc("mm_srv_completer", { p_maison: m.maison, p_version: m.version, p_lundi: m.lundi, p_taches: r.taches, p_passages: r.passages }));
    }
    return Response.json({ poses });
  } catch (e) { console.error(e); return Response.json({ erreur: "SERVEUR" }, { status: 500 }); }
});
