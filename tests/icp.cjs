// Défis de la caserne (appli ICP) : ajout à l'échauffement ou à la séance, envoi, jamais de doublon, hors ligne, annulation.
// Lancer : node tests/icp.cjs   (fausse appli ICP en mémoire : rien n'est envoyé en ligne)   IMG=dossier : garde des captures
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0].replace(/\/$/, '/index.html')));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const fails = []; let n = 0;
const check = (name, ok, detail) => { n++; if (ok) console.log('  ok  ' + name); else { fails.push(name); console.log('  ÉCHEC  ' + name + (detail !== undefined ? ' → ' + JSON.stringify(detail) : '')); } };
const jour = d => { const x = new Date(); x.setDate(x.getDate() + d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };

(async () => {
  await new Promise(r => server.listen(0, r));
  const B = { seq: 100, coupe: false, expire: false, refresh: 0, rows: [{ id: 1, defi_id: 3, pompier_id: 8, valeur: 200, date: jour(0), note: null }, { id: 2, defi_id: 3, pompier_id: 7, valeur: 15, date: jour(0), note: null }],
    defis: [{ id: 3, titre: 'Opération Test', theme: 'libre', unite: 'squats', objectif: 10000, debut: jour(0), fin: jour(29), icone: '👑', couleur: '#fbbf24' }] };
  const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const icp = async r => { const q = r.request(), u = new URL(q.url()), m = q.method(), rep = (status, json) => r.fulfill({ status, headers: H, json });
    if (m === 'OPTIONS') return r.fulfill({ status: 200, headers: H }); if (B.coupe) return r.abort();
    if (u.pathname.startsWith('/auth/v1/token')){ const b = q.postDataJSON(), t = u.searchParams.get('grant_type'); if (t === 'password' && b.password !== 'bon') return rep(400, { msg: 'Invalid login credentials' }); if (t === 'refresh_token') B.refresh++; B.expire = false; return rep(200, { access_token: 'A', refresh_token: 'R', expires_in: 3600, user: { email: 'martin.paul@exemple.fr' } }); }
    if (u.pathname.startsWith('/auth')) return rep(200, {});
    if (B.expire) return rep(401, { message: 'JWT expired' });
    const t = u.pathname.split('/').pop(), id = +(u.searchParams.get('id') || '').slice(3);
    if (t === 'comptes_app') return rep(200, []); if (t === 'pompiers') return rep(200, [{ id: 7, nom: 'MARTIN', prenom: 'Paul' }, { id: 8, nom: 'Martin', prenom: 'Léa' }]); if (t === 'defis') return rep(200, B.defis);
    if (m === 'GET') return rep(200, B.rows); if (m === 'POST'){ const x = Object.assign({ id: ++B.seq }, q.postDataJSON()); B.rows.push(x); return rep(201, [x]); }
    if (m === 'PATCH'){ const x = B.rows.find(y => y.id === id); Object.assign(x, q.postDataJSON()); return rep(200, [x]); }
    if (m === 'DELETE'){ B.rows = B.rows.filter(y => y.id !== id); return rep(200, []); } };
  const browser = await chromium.launch(), errs = [];
  const open = async () => { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: process.env.IMG ? 2 : 1, serviceWorkers: 'block' }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.route(/gstatic|googleapis|docteur-fitness/, r => r.abort()); await p.route(/supabase\.co/, icp); await p.addInitScript(() => { localStorage.setItem('mp_news', '9999'); });
    await p.goto(`http://localhost:${server.address().port}/index.html`); await p.waitForSelector('#cnxLocal', { state: 'attached' }); await p.evaluate(() => document.getElementById('cnxLocal').click()); await p.waitForFunction(() => !loading, null, { timeout: 15000 });
    await p.evaluate(() => { const k = 'day' + todayIdx(); data[k] = [exFromLib('Développé couché', { s: 3, r: '10' }), exFromLib('Squat goblet', { s: 2, r: '12' })]; done[k] = [false, false]; hist = []; logs = { [k + '_0']: { w: '50', r: '9' } }; sl = {}; sets = {}; sess = {}; titles[k] = 'Test'; hiitDays = null; save(true); render(); }); return p; };
  const p = await open(), sync = (q = p) => q.evaluate(async () => { clearTimeout(icpT); while (ICP.on) await new Promise(r => setTimeout(r, 20)); await icpSync(true); }), moi = () => B.rows.filter(r => r.pompier_id === 7 && r.id !== 2);
  const img = async f => { if (process.env.IMG){ await p.evaluate(() => { $('#toast').classList.remove('show'); }); await p.waitForTimeout(500); await p.screenshot({ path: path.join(process.env.IMG, f) }); } };

  check('pas encore relié : bouton « Relier », rien d’envoyé', await p.evaluate(() => !!document.querySelector('.icpd [data-x="icp"]')));
  const login = async (q, mdp) => { await q.evaluate(() => sheetIcp()); await q.fill('#icpE', 'martin.paul@exemple.fr'); await q.fill('#icpP', mdp); await q.evaluate(() => $('#icpB').click()); await q.waitForTimeout(400); };
  await login(p, 'faux'); check('mauvais mot de passe : message clair, rien de gardé', await p.evaluate(() => /refusé/.test($('#icpM').textContent) && !icpSes()));
  await login(p, 'bon'); await p.waitForFunction(() => ICP.defis.length);
  check('relié au bon pompier, mot de passe jamais gardé', await p.evaluate(() => icpSes().pid === 7 && !JSON.stringify(localStorage).includes('"bon"')));
  check('carte : total du centre, ma part, mon rang', await p.evaluate(() => { const t = document.querySelector('.icpd').innerText; return /215 sur 10/.test(t) && /Toi : 15/.test(t) && /2e sur 2/.test(t); }), await p.evaluate(() => document.querySelector('.icpd').innerText));
  await p.evaluate(() => document.querySelector('.icpd').scrollIntoView({ block: 'center' })); await img('carte.png');

  await p.evaluate(() => document.querySelector('[data-x="icpwarm"]').click()); await img('choix.png');
  await p.evaluate(() => { document.querySelector('.icpd-pm [data-f="s"][data-d="1"]').click(); $('#icpGo').click(); });
  check('échauffement : en premier, 2 × 20, les charges des autres exercices suivent', await p.evaluate(() => { const k = 'day' + todayIdx(), L = data[k]; return L.length === 3 && L[0].n === 'Squats (défi)' && L[0].ph === 'warm' && L[0].s === 2 && L[0].r === '20' && logs[k + '_1'].w === '50' && !logs[k + '_0']; }));
  await p.evaluate(() => scrollTo(0, 0)); await img('seance.png');
  await sync(); check('prévu mais pas fait : rien dans l’ICP', moi().length === 0);
  const clic = i => p.evaluate(i => document.querySelector(`.check[data-i="${i}"]`).click(), i);
  await clic(0); await sync();
  check('coché : 40 squats envoyés, une seule ligne', moi().length === 1 && moi()[0].valeur === 40 && moi()[0].defi_id === 3 && moi()[0].note === '📱 Squats (défi)', moi());
  await sync(); await p.evaluate(() => { hist.forEach(h => delete h.icpOk); }); await sync(); check('relu plusieurs fois, même sans repère local : toujours une ligne', moi().length === 1);
  await p.evaluate(() => { const k = 'day' + todayIdx(); sl[keyOf(k, 0)][1].r = '25'; record(k, 0); save(); }); await sync(); check('série corrigée : la ligne est mise à jour', moi().length === 1 && moi()[0].valeur === 45, moi());
  await clic(0); await sync(); check('décoché : la ligne est retirée', moi().length === 0 && B.rows.length === 2, moi());

  B.coupe = true; await clic(0); await sync();
  check('hors ligne : gardé et annoncé', moi().length === 0 && await p.evaluate(() => /en attente d’envoi/.test(document.querySelector('.icpd').innerText) && /Hors ligne/.test(document.querySelector('.icpd').innerText) && !!icpSes()));
  B.coupe = false; B.expire = true; await sync(); check('retour du réseau, accès expiré : renouvelé puis envoyé une fois', moi().length === 1 && B.refresh === 1 && moi()[0].valeur === 40, [moi(), B.refresh]);

  // un deuxième appareil, même fiche
  const p2 = await open(); const doc = await p.evaluate(() => snapshot()); await login(p2, 'bon'); await p2.evaluate(d => { hist = d.hist; data = d.data; done = d.done; hist.forEach(h => delete h.icpOk); }, doc); await sync(p2); await sync();
  check('deux appareils : rien compté deux fois', moi().length === 1, moi());
  await p2.evaluate(() => { hist = []; }); await sync(p2); check('appareil en retard (historique vide) : il n’efface rien', moi().length === 1); await p2.close();
  B.rows = B.rows.filter(r => r.id === 1 || r.id === 2); await sync(); check('retiré dans l’appli ICP : pas remis de force', moi().length === 0);

  await clic(2); await p.evaluate(() => { const b = document.querySelector('.icpd [data-x="icpcount"]'); window._n = b && b.dataset.n; });
  await sync(); check('squats du programme : proposés, pas comptés tout seuls', moi().length === 0 && await p.evaluate(() => _n === 'Squat goblet'));
  await p.evaluate(() => document.querySelector('.icpd [data-x="icpcount"]').click()); await sync(); check('touche « Compter » : 24 squats', moi().length === 1 && moi()[0].valeur === 24, moi());
  await p.evaluate(() => { sheetIcpFait(3); $('#icpVi').value = '30'; $('#icpV').requestSubmit(); }); await p.waitForTimeout(300); await sync(); check('« J’en ai fait » : 30 en plus', moi().length === 2 && moi()[1].valeur === 30);
  await p.evaluate(() => sheetIcpAdd(3, false)); await p.evaluate(() => $('#icpGo').click()); check('dans la séance : à la fin, sous un autre nom', await p.evaluate(() => { const L = data['day' + todayIdx()]; return L.length === 4 && L[3].n === 'Squats (défi 2)' && L[3].s === 3 && !L[3].ph; }));
  check('iPad : la coche garde le lien avec le défi', await p.evaluate(() => ecHistOf({ data, sl: {}, logs: {} }, 'day' + todayIdx(), 3).icp === 3));
  check('semaine prochaine : le défi n’est pas dans le programme', await p.evaluate(() => !Object.values(nextWeekPlan().D).flat().some(e => e.icp)));
  check('le lendemain : pas fait → retiré, fait → gardé jusqu’à lundi', await p.evaluate(() => { const k = 'day' + todayIdx(), L = data[k]; L.forEach(e => { if (e.icp) e.icp.d = '2000-01-01'; }); icpClean(); const a = L.length === 3 && L[0].icp; L[0].icp.wk = 'x'; icpClean(); return a && L.length === 2 && L[0].n === 'Développé couché' && logs[k + '_0'].w === '50' && done[k][1] === true; }));

  // défis à venir dans le code de l'ICP : binôme en km (vélo ÷ 3), étages, gainage en minutes
  const v = await p.evaluate(() => { const D = (titre, unite, theme = 'libre') => ({ titre, unite, theme }); const km = { n: 'Vélo (défi)', t: 'c', w: 9, r: '18' };
    return [icpVal(D('Saint-Valentin en binôme', 'km'), km), icpNote(D('Saint-Valentin en binôme', 'km'), km), icpVal(D('100 km', 'km', 'velo'), km), icpVal(D('Gainage', 'minutes', 'gainage'), { n: 'Gainage', t: 's', s: 3, r: '40', sl: [{ r: '40' }, { r: '50' }, { r: '30' }] }), icpVal(D('L’Everest', 'étages', 'escaliers'), { n: 'x', t: 'p', s: 2, r: '15' }), icpExo(D('L’Everest', 'étages', 'escaliers'))[0], icpExo(D('100 km au rameur — Movember', 'km', 'Movember · santé'))[0]]; });
  check('autres défis : km, vélo ÷ 3 en binôme, minutes, étages', JSON.stringify(v) === JSON.stringify([3, '🚴 Vélo : 9 km (÷3) · 📱 Vélo (défi)', 9, 2, 30, 'Étages montés', 'Rameur']), v);
  B.defis = [Object.assign({}, B.defis[0], { debut: jour(1) })]; await sync(); check('défi de demain : annoncé, pas encore de bouton', await p.evaluate(() => /demain/.test(document.querySelector('.icpd').innerText) && !document.querySelector('.icpd [data-x]'))); await img('demain.png');
  check('profil de Béa : rien', await p.evaluate(() => { const o = profile; profile = PROFILES[1]; const r = icpCard() === '' && !homeCards().some(c => c[0] === 'icp'); profile = o; return r; }));
  check('appli ICP : les lignes des autres pompiers n’ont pas bougé', JSON.stringify(B.rows[0]) === JSON.stringify({ id: 1, defi_id: 3, pompier_id: 8, valeur: 200, date: jour(0), note: null }));
  check('aucune erreur', !errs.length, errs);
  await browser.close(); server.close(); console.log(fails.length ? `\n${fails.length} échec(s) sur ${n}` : `\n${n} vérifications réussies.`); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('Le test s’est arrêté :', e); process.exit(1); });
