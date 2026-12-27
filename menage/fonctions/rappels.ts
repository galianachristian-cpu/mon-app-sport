// Ménage Maison : envoi des rappels (Web Push), appli fermée. Déployée sur le projet Supabase « Menage Maison », sous le nom « rappels ».
// Deux entrées : le minuteur (en-tête x-cron) et le bouton d'essai de l'appli (jeton de l'appareil).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.47.10";
import webpush from "npm:web-push@3.6.7";

const APPLI = "https://galianachristian-cpu.github.io/mon-app-sport/menage/";
const CORS = { "Access-Control-Allow-Origin": "https://galianachristian-cpu.github.io", "Access-Control-Allow-Headers": "content-type, apikey", "Access-Control-Allow-Methods": "POST" };
const rep = (o: unknown, status = 200) => Response.json(o, { status, headers: CORS });
type Abo = { endpoint: string; p256dh: string; auth: string };

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const rpc = async (nom: string, args = {}) => { const { data, error } = await sb.rpc(nom, args); if (error) throw new Error(nom + " : " + error.message); return data; };
  try {
    let cles = await rpc("mm_srv_cles");
    if (!cles) { const k = webpush.generateVAPIDKeys(); cles = await rpc("mm_srv_cles", { p_pub: k.publicKey, p_priv: k.privateKey }); }
    webpush.setVapidDetails(APPLI, cles.vapid_pub, cles.vapid_priv);
    const envoyer = async (a: Abo, titre: string, corps: string) => {
      try { await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify({ titre, corps }), { TTL: 4 * 3600, timeout: 8000 }); return 201; }
      catch (e) { const c = (e as { statusCode?: number }).statusCode ?? 0; if (c === 404 || c === 410) await rpc("mm_srv_perdu", { p_endpoint: a.endpoint }); return c; }
    };
    const corps = await req.json().catch(() => ({}));
    if (corps.jeton) {
      const a = await rpc("mm_srv_essai", { p_jeton: String(corps.jeton), p_endpoint: String(corps.endpoint ?? "") });
      if (!a) return rep({ erreur: "ABSENT" });
      const c = await envoyer(a, "Les rappels sont activés", "Tu recevras ici tes tâches du jour.");
      return rep(c === 201 ? { ok: 1 } : { erreur: "ENVOI", code: c });
    }
    const liste = await rpc("mm_srv_a_envoyer", { p_secret: req.headers.get("x-cron") ?? "" });
    if (liste.erreur) return rep(liste, 401);
    const codes = await Promise.all(liste.map((x: Abo & { quand: string; taches: { nom: string; min: number }[] }) => {
      const n = x.taches.length, min = x.taches.reduce((s, t) => s + t.min, 0), s = n > 1 ? "s" : "", h = Math.floor(min / 60), r = min % 60;
      const duree = h ? `${h} h${r ? " " + String(r).padStart(2, "0") : ""}` : `${min} min`, noms = x.taches.slice(0, 4).map((t) => t.nom).join(", ") + (n > 4 ? "…" : "");
      return envoyer(x, x.quand === "matin" ? `${n} tâche${s} aujourd’hui, ${duree}` : `Il te reste ${n} tâche${s}, ${duree}`, noms);
    }));
    return rep({ envoyes: codes.filter((c) => c === 201).length, rates: codes.filter((c) => c !== 201) });
  } catch (e) { console.error(e); return rep({ erreur: "SERVEUR" }, 500); }
});
