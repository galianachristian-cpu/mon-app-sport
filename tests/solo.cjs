// Vérifie la version « sport seul » (solo/) : à jour, sans rien du foyer, et ses données à part.
// Lancer : node tests/solo.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }, missing = [];
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0].replace(/\/$/, '/index.html')));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ missing.push(q.url); r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const fails = []; let n = 0;
const check = (name, ok, detail) => { n++; if (ok) console.log('  ok  ' + name); else { fails.push(name); console.log('  ÉCHEC  ' + name + (detail ? ' → ' + detail : '')); } };
// mots du foyer, des repas ou du poids qui ne doivent apparaître sur aucun écran
const BAD = /[^\n]*(kcal|calorie|repas\b|nutrition|liste de courses|budget|béa\b|chris\b|pesée|poids visé|poids de corps|ipad|caserne|sergent|cuisine|batch|partenaire|à deux)[^\n]*/gi;

(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'solo/index.html'), 'utf8');
  check('solo/index.html est à jour (sinon : node tools/solo.cjs)', require('../tools/solo.cjs').build() === src);
  const v = +src.match(/const APP_VERSION = (\d+)/)[1], sw = fs.readFileSync(path.join(ROOT, 'solo/sw.js'), 'utf8').match(/solo-v(\d+)/);
  check('même version dans solo/index.html et solo/sw.js', sw && +sw[1] === v);
  check('en ligne : uniquement sous solo/<compte>', (src.match(/\bdb\.collection\(/g) || []).length === 1 && /const COL = n => db\.collection\('solo'\)\.doc\(/.test(src));
  const root = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('l’appli du foyer laisse solo/ tranquille (copies hors ligne)', root.includes("includes('/solo/')) return;") && root.includes("!k.startsWith('solo-')"));

  await new Promise(r => server.listen(0, r));
  const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.route(/gstatic|googleapis|docteur-fitness/, r => r.abort());
  // réglages de l'appli du foyer déjà présents sur le même appareil
  await p.addInitScript(() => { if (!localStorage.getItem('mp_profile')){ localStorage.setItem('mp_profile', 'bea'); localStorage.setItem('mp_backup_user1', '{"data":{},"hist":[{"d":"2026-01-01","n":"SECRET"}]}'); } });
  await p.goto(`http://localhost:${server.address().port}/solo/`); await p.waitForTimeout(1200);
  check('connexion : pas de création de compte (inscription fermée), mot de passe oublié présent', await p.evaluate(() => !document.getElementById('cnxCreer') && !!document.getElementById('cnxOubli') && !/Créer mon compte/.test(document.body.innerText)));
  { // le tuto : chaque étape avance en touchant la zone montrée, jusqu'au bouton de l'appli
    const q = await ctx.newPage(); q.on('pageerror', e => errs.push(e.message)); await q.route(/gstatic|googleapis/, r => r.abort());
    await q.goto(`http://localhost:${server.address().port}/solo/tuto.html`);
    const r = await q.evaluate(async () => { document.querySelector('#go').click(); const bad = []; for (let i = 0; i < PAS.length; i++){ const im = document.querySelector('#ecran'); await im.decode().catch(() => bad.push(PAS[i].i)); document.querySelector('#cible').click(); }
      return { bad, fin: !document.querySelector('#fin').hidden, lien: document.querySelector('#fin a.gros').getAttribute('href') }; });
    check('tuto : toutes les étapes s’enchaînent et mènent à l’appli', !r.bad.length && r.fin && r.lien === './', r.bad.join(', '));
    check('tuto : proposé sur l’écran de connexion, jamais gardé à la place de l’appli', await p.evaluate(() => document.querySelector('#cnxTuto').getAttribute('href') === 'tuto.html') && fs.readFileSync(path.join(ROOT, 'solo/sw.js'), 'utf8').includes('/\\/tuto('));
    await q.close();
  }
  const before = await p.evaluate(() => { document.getElementById('cnxLocal').click(); return JSON.stringify(Object.entries(localStorage).filter(([k]) => k.startsWith('mp_')).sort()); });
  await p.waitForFunction(() => !loading, null, { timeout: 30000 });
  check('un seul profil, connexion à part', await p.evaluate(() => PROFILES.length === 1 && PROFILES[0].id === 'solo' && profile.id === 'solo' && firebase.apps.length === 1 && firebase.apps[0].name === 'solo'));
  check('première ouverture : aucun exercice, bouton « Créer mon programme »', await p.evaluate(() => { go('seance'); return !Object.values(data).some(L => L && L.length) && !!document.querySelector('#app [data-act="coach"]'); }));
  const scan = async name => { const t = await p.evaluate(() => document.body.innerText), m = [...new Set(t.match(BAD) || [])]; check(name + ' : rien du foyer, des repas ni du poids', !m.length, m.slice(0, 3).join(' | ')); };
  await scan('accueil vide');
  await p.evaluate(() => { document.querySelector('#app [data-act="coach"]').click(); document.querySelector('#cf').dispatchEvent(new Event('submit', { cancelable: true })); });
  check('programme créé au poids du corps, sans aucune charge', await p.evaluate(() => { const L = Object.values(data).flat(); return prog && prog.mat === 'pdc' && prog.niv === 'deb' && L.length > 8 && !L.some(e => typ(e) === 'f'); }));
  await p.evaluate(() => { const d = n => { const x = new Date(); x.setDate(x.getDate() - n); return ymd(x); };
    hist = [0, 2, 4, 7, 9].flatMap(n => [{ d: d(n), k: 'day0', n: 'Pompes', m: 'Pectoraux', t: 'p', s: 2, r: '12', sl: [{ r: String(20 - n) }, { r: '12' }] }, { d: d(n), k: 'day0', n: 'Rameur', m: 'Cardio', t: 'c', s: 1, r: '12', w: 2 }]); });
  for (const v of ['seance', 'semaine', 'progres', 'chrono']){ await p.evaluate(v => { closeSheet(); go(v); document.querySelectorAll('details').forEach(d => { d.open = true; }); }, v); await scan('écran ' + v); }
  for (const t of ['bilan', 'perf', 'recs', 'seances', 'badges']){ await p.evaluate(t => { progTab = t; go('progres'); }, t); await scan('progrès, ' + t); }
  for (const t of ['jour', 'mois', 'annee']){ await p.evaluate(t => { progTab = 'bilan'; bilanP = t; go('progres'); }, t); await scan('bilan, ' + t); }
  await p.evaluate(() => { itCfg(); document.querySelector('[data-go="chrono"]').click(); });
  for (const f of ['sheetCoach()', 'sheetProfiles()', 'sheetHome()', 'sheetGear()', 'sheetGoal()', 'sheetForme()', 'sheetNews(0)', 'sheetReport(curWk())', 'sheetBackups()', 'sheetHiit()', 'sheetDay(today())']){ await p.evaluate(f => { closeSheet(); (0, eval)(f); }, f); await scan(f); }
  check('l’onglet Nutrition n’existe pas', await p.evaluate(() => { closeSheet(); go('nutrition'); return view === 'seance' && !document.querySelector('[data-go="nutrition"]'); }));
  await p.evaluate(() => { save(true); }); await p.waitForTimeout(300);
  check('ses copies sont à part : rien lu ni écrit dans celles du foyer', await p.evaluate(b => JSON.stringify(Object.entries(localStorage).filter(([k]) => k.startsWith('mp_')).sort()) === b && !!localStorage.getItem('solo_backup_solo') && !hist.some(h => h.n === 'SECRET'), before));
  check('aucun fichier manquant', !missing.length, missing.join(', '));
  check('aucune erreur', !errs.length, errs.join(' | '));
  await browser.close(); server.close();
  console.log(fails.length ? `\n${fails.length} échec(s) sur ${n} : ${fails.join(' ; ')}` : `\n${n} vérifications réussies.`); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('Le test s’est arrêté :', e); process.exit(1); });
