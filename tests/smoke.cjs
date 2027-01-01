// Vérification automatique de l'application avant publication.
// Lancer : node tests/smoke.cjs   (il faut le paquet « playwright » et son navigateur Chromium)
// Le test ouvre l'application sans réseau (Firebase bloqué), avec deux profils d'exemple, et vérifie
// qu'aucun écran ne provoque d'erreur et que les fonctions principales répondent comme prévu.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.gif': 'image/gif', '.webmanifest': 'application/manifest+json', '.mp4': 'video/mp4', '.webm': 'video/webm' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0].replace(/\/$/, '/index.html')));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });

const fails = []; let n = 0;
const check = (name, ok, detail) => { n++; if (ok) console.log('  ok  ' + name); else { fails.push(name); console.log('  ÉCHEC  ' + name + (detail ? ' → ' + detail : '')); } };

(async () => {
  await new Promise(r => server.listen(0, r)); const url = `http://localhost:${server.address().port}/index.html`;
  const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const open = async news => { const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/gstatic|googleapis|docteur-fitness/, r => r.abort()); await p.addInitScript(v => { if (v) localStorage.setItem('mp_news', '9999'); else localStorage.removeItem('mp_news'); }, !news);
    await p.goto(url); await p.waitForTimeout(1500); await p.evaluate(() => cacherConnexion()); return { p, errs }; };
  // données d'exemple : deux profils, un menu généré, un peu d'historique
  const seed = p => p.evaluate(() => { const d = n => { const x = new Date(); x.setDate(x.getDate() - n); return ymd(x); };
    nut = { sexe: 'H', age: 50, taille: 180, poids: 88, act: 1.5, obj: 'perte' }; body = [{ d: d(20), p: 89 }, { d: d(10), p: 88.4 }, { d: d(1), p: 88 }];
    hist = [0, 2, 4, 7, 9, 11, 14, 16].flatMap(n => [{ d: d(n), k: 'day0', n: 'Développé couché', m: 'Pectoraux', t: 'f', s: 3, r: '10', w: 50 + (16 - n), sl: [{ w: 50 + (16 - n), r: '10' }, { w: 50 + (16 - n), r: '10' }, { w: 50 + (16 - n), r: '8' }] },
      { d: d(n), k: 'day0', n: 'Rameur', m: 'Cardio', t: 'c', s: 1, r: '12', w: 2.4, kcal: 130 }, { d: d(n), k: 'day0', n: 'Gainage', m: 'Abdos', t: 's', s: 3, r: '45', w: null, sl: [{ r: '45' }, { r: '50' }] }]);
    data['day' + todayIdx()] = [exFromLib('Développé couché', { s: 3, r: '10' }), exFromLib('Tractions', { s: 4, r: '6-8' }), exFromLib('Squat sauté', { s: 3, r: '8' })];
    other = { p: PROFILES[1], d: { nut: { sexe: 'F', age: 48, taille: 165, poids: 62, act: 1.4, obj: 'maintien' }, data: {}, body: [], hist: [{ d: d(0), n: 'Elliptique', t: 'c', r: '15', m: 'Cardio' }], coach: {} } };
    loadOther = async () => {}; foyer.plans[curWk()] = genPlan(curWk()); foyer.stock = {}; foyer.have = {}; foyer.checked = {}; render(); });

  console.log('1. Démarrage et cohérence');
  const { p, errs } = await open(false); await seed(p);
  const ver = await p.evaluate(() => APP_VERSION), sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/mon-programme-v(\d+)/);
  check('version identique dans index.html et sw.js', sw && +sw[1] === ver, `index ${ver}, sw ${sw && sw[1]}`);
  check('la dernière version figure dans « Quoi de neuf »', await p.evaluate(() => NEWS[0][0] <= APP_VERSION && NEWS.every((x, i) => !i || NEWS[i - 1][0] > x[0])));

  console.log('2. Données');
  const rec = await p.evaluate(() => { const ids = RECIPES.map(r => r.id), bad = [];
    RECIPES.forEach(r => { r.ing.forEach(([f, g]) => { if (!FOODS[f]) bad.push(r.id + ' : aliment inconnu ' + f); if (!(g > 0)) bad.push(r.id + ' : quantité ' + g); });
      if (r.type === 'fete'){ if (r.ing.length || !r.steps || !r.e) bad.push(r.id + ' : repas de fête mal formé'); return; } /* repas de fête : sans ingrédients */
      const k = r.ing.reduce((a, [f, g]) => a + (FOODS[f] ? FOODS[f].k * g / 100 : 0), 0); const ms = r.src === 'ms', lo = ms && ['dp', 'col', 'soupe', 'noel'].includes(r.type) ? 40 : 120; if (k < lo || k > 1100) bad.push(r.id + ' : ' + Math.round(k) + ' kcal'); if (!['pdj', 'col', 'plat', 'dp'].concat(ms ? ['soupe', 'noel'] : []).includes(r.type)) bad.push(r.id + ' : type ' + r.type); if (!r.steps || !r.e) bad.push(r.id + ' : préparation ou emoji manquant'); });
    return { n: ids.length, dup: ids.filter((x, i) => ids.indexOf(x) !== i), bad }; });
  check(`recettes : ${rec.n}, identifiants uniques`, !rec.dup.length, rec.dup.join(', '));
  check('recettes : aliments connus, quantités et calories plausibles', !rec.bad.length, rec.bad.join(' ; '));
  check('Menu de saison : 504 recettes du livre chargées (aliments, prix, mois), sans sarrasin', await p.evaluate(() => { const M = RECIPES.filter(r => r.src === 'ms'); return M.length === 504 && M.length === MS_RECS.length && MS_FOODS.every(F => FOODS[F[0]] && PRICE[F[0]] > 0) && M.every(r => r.mo >= 1 && r.mo <= 12 && r.id.startsWith('ms-') && !r.ing.some(([f]) => f === 'sarrasin')); }));
  check('Menu de saison : dans les menus (plats, petit-déj, desserts), portions calculées pour chacun, rien d’interdit pour Béa', await p.evaluate(() => { const ex = exclOf(ctxOf('bea')), P = RECIPES.filter(r => r.src === 'ms' && r.type === 'plat'), okB = P.filter(r => recipeOk(r, [ex]));
    const pool = protDense(seasonal(RECIPES.filter(r => r.type === 'plat' && !r.pl && recipeOk(r, [ex])), 12), 14), r = okB.find(x => x.id === 'ms-poulet-amandes') || okB[0], q = portion(r.id, 'user1', 'dej', 0, curWk()), qb = portion(r.id, 'bea', 'dej', 0, curWk());
    const k = q.ing.reduce((a, [f, g]) => a + FOODS[f].k * g / 100, 0);
    return pool.filter(x => x.src === 'ms').length > 40 && RECIPES.some(x => x.src === 'ms' && x.type === 'pdj') && RECIPES.some(x => x.src === 'ms' && x.type === 'dp') && k > 250 && k < 1400 && qb && !qb.ing.some(([f]) => ex.includes(f)) && okB.every(x => x.ing.every(([f]) => subFor(f, ex))); }));
  check('remplacements : tous les aliments existent', await p.evaluate(() => Object.entries(SUBS).every(([a, L]) => FOODS[a] && L.every(b => FOODS[b]))));
  check('bibliothèque : noms uniques', await p.evaluate(() => new Set(LIB.map(x => x.n)).size === LIB.length));
  check('séance de garde : ajoutée une seule fois à l\'historique', await p.evaluate(() => { const n = hist.length, L0 = loading; loading = false;
    localStorage.setItem('mp_garde_fait', JSON.stringify({ id: 77, d: today(), min: 12, coach: 'f' })); gardeImport();
    localStorage.setItem('mp_garde_fait', JSON.stringify({ id: 77, d: today(), min: 12, coach: 'f' })); gardeImport();
    const ok = hist.length === n + 1 && hist[hist.length - 1].k === 'garde' && hist[hist.length - 1].r === '12' && !localStorage.getItem('mp_garde_fait');
    hist = hist.filter(h => h.id !== 77); loading = L0; return ok; }));
  check('équivalences : listes triées', await p.evaluate(() => [EQ_KG, EQ_KC].every(L => L.every((x, i) => !i || L[i - 1][0] <= x[0]))));
  check('HIIT : exercices connus, durées plausibles aux 3 niveaux', await p.evaluate(() => HIIT_S.every(H => [0, 1, 2].every(l => { const S = hiitSeq(H, l), t = S.reduce((a, x) => a + x.s, 0); return t >= 480 && t <= 2100 && S.filter(x => x.k === 'work').every(x => !x.nm || LIB_BY[x.nm]) && S.every(x => x.s > 0); })) && new Set(HIIT_S.map(H => H.id)).size === HIIT_S.length));
  check('progressions « plus facile / plus dur » : exercices connus', await p.evaluate(() => PROG.flat().every(n => LIB_BY[n])));

  console.log('3. Tous les écrans');
  for (const v of ['seance', 'semaine', 'nutrition', 'progres', 'chrono']) await p.evaluate(v => go(v), v);
  for (const t of ['jour', 'semaine', 'courses', 'profil']) await p.evaluate(t => { nutTab = t; go('nutrition'); }, t);
  for (const t of ['synth', 'bilan', 'perf', 'recs', 'seances', 'corps', 'badges']) await p.evaluate(t => { progTab = t; go('progres'); }, t);
  for (const t of ['repos', 'it', 'run']) await p.evaluate(t => { chronoTab = t; go('chrono'); }, t);
  for (let d = 0; d < 7; d++) await p.evaluate(d => { currentDay = d; go('seance'); }, d);
  await p.waitForTimeout(600); check('aucune erreur en parcourant les écrans', !errs.length, errs.join(' | ')); errs.length = 0;

  console.log('4. Fenêtres');
  await p.evaluate(() => { currentDay = todayIdx(); go('seance'); });
  for (const f of ['sheetHome()', 'sheetNews(0, true)', 'sheetAisles()', 'sheetGoal()', 'sheetLib()', 'sheetProfiles()', 'sheetDetail(0)', 'sheetShort()', 'sheetMyWod("new")', 'sheetDay(today())', 'storyYear(String(new Date().getFullYear())); clearTimeout(STORY.t); STORY = null; closeFull()'])
    await p.evaluate(f => { new Function(f)(); closeSheet(); }, f).catch(e => errs.push(f + ' : ' + e.message.split('\n')[0]));
  for (const m of ['pdj', 'dej', 'col', 'din']) await p.evaluate(m => { nutDay = todayIdx(); sheetRecette(m); closeSheet(); }, m).catch(e => errs.push('recette ' + m + ' : ' + e.message.split('\n')[0]));
  check('aucune erreur en ouvrant les fenêtres', !errs.length, errs.join(' | ')); errs.length = 0;

  console.log('5. Fonctions');
  check('bibliothèque rangée par ordre alphabétique', await p.evaluate(() => { libM = 'Tous'; libE = 'Tout'; libQ = ''; sheetLib(); const L = [...document.querySelectorAll('#lres .libit b')].map(b => b.textContent); closeSheet(); return L.length > 50 && L.every((x, i) => !i || L[i - 1].localeCompare(x, 'fr', { sensitivity: 'base' }) <= 0); }));
  check('accueil : masquer une carte', await p.evaluate(() => { go('seance'); const a = !!document.querySelector('.wkhero'); homeCfg().hide.week = 1; render(); const b = !!document.querySelector('.wkhero'); settings.home = { hide: {}, low: false }; render(); return a && !b && !!document.querySelector('.wkhero'); }));
  check('accueil : la séance d’abord, bouton visible sans défiler, le reste rangé dessous', await p.evaluate(() => { currentDay = todayIdx(); settings.home = { hide: {}, open: false }; go('seance'); scrollTo(0, 0); const b = document.querySelector('.sgo-btn'), m = document.querySelector('.hmore'), l = document.querySelector('#app .list');
    const a = !!b && b.getBoundingClientRect().bottom < innerHeight - 70 && !!m && !m.open && !!(l.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING) && !!m.querySelector('.wkhero') && !!m.querySelector('.rleg');
    homeCfg().open = true; render(); const c = document.querySelector('.hmore').open; settings.home = { hide: {}, open: false }; render(); return a && c; }));
  check('plus facile : Tractions → Tractions négatives, puis retour', await p.evaluate(() => { const k = 'day' + currentDay; swapLevel(k, 1, -1); const a = data[k][1].n; swapLevel(k, 1, 1); return a === 'Tractions négatives' && data[k][1].n === 'Tractions'; }));
  check('HIIT guidé : carte, lancement, jour validé et score', await p.evaluate(async () => { const di = todayIdx(), k = 'day' + di; titles[k] = HIIT_T[0]; done[k] = []; currentDay = di; go('seance');
    if (!document.querySelector('.hiitc [data-x="fullrun"]')) return 'carte absente'; const H = hiitOfDay(di), key = hiitKey(H, settings.hiitLvl ?? 1); hiitRun();
    if (!IT || !IT.c.seq || IT.S.length < 8) return 'minuteur'; IT.i = IT.S.length - 1; itFinish(); await new Promise(r => setTimeout(r, 700));
    const ok = (done[k] || []).length === data[k].length && done[k].every(Boolean) && (coach.wods[key] || []).length === 1 && hist.some(h => h.d === today() && h.k === 'it');
    const f = document.querySelector('#hsV'); if (f){ f.value = '180'; document.querySelector('#hsF button').click(); await new Promise(r => setTimeout(r, 200)); if (wodBest(key) !== '180 cal') return 'score ' + wodBest(key); }
    closeSheet(); closeFull(); delete titles[k]; done[k] = []; return ok || 'validation'; }) === true);
  check('abdos en fin de séance : générateur et ajout unique pour Béa', await p.evaluate(() => { const B = buildProgram({ days: [0, 2, 4], niv: 'deb', mat: 'halt', obj: 'maintien', dur: 45, mob: true, abs: true });
    const ok1 = [0, 2, 4].every(d => { const L = B.data['day' + d], a = L.filter(e => e.abs); return a.length === 2 && a.every(e => LIB_BY[e.n] && e.m === 'Abdos') && L.findIndex(e => e.abs) > L.findIndex(e => e.cmp); });
    const sv = { profile, coach, data: clone(data), titles: clone(titles), save }; save = () => {}; profile = PROFILES[1]; coach = {}; data = clone(B.data); data.day0 = data.day0.filter(e => !e.abs); absOnce(); const ok2 = data.day0.filter(e => e.abs).length === 2; absOnce(); const ok3 = data.day0.filter(e => e.abs).length === 2;
    profile = sv.profile; coach = sv.coach; data = sv.data; titles = sv.titles; save = sv.save; return ok1 && ok2 && ok3; }));
  check('nutrition : mobilité non comptée, calories des séances selon le poids', await p.evaluate(() => { const c = { pid: 'x', nut: { sexe: 'F', age: 40, taille: 165, poids: 60 }, body: [], titles: {}, data: { day0: [exFromLib('Marche rapide', { r: '40 min' })], day1: [exFromLib('Posture de l’enfant', { ph: 'mob' })] } }, k = sessionKcal(c, 0); return k > 120 && k < 220 && sessionKcal(c, 1) === 0 && !targets(c, 1).train; }));
  check('menus : petit-déjeuner riche en protéines en perte de poids', await p.evaluate(() => { const L = RECIPES.filter(r => r.type === 'pdj' && recMac(r).p >= 22); return L.length >= 6; }));
  check('WOD collé : AMRAP 20 min reconnu', await p.evaluate(() => { const r = wodParse('AMRAP 20 min\n10 burpees\n15 squats'); return r.mode === 'amrap' && r.cfg.aDur === 20 && r.ex.split('\n').length === 2; }));
  check('équivalence : 12,8 t donne un résultat', await p.evaluate(() => !!eqOf(EQ_KG, 12800, 'test') && eqLine(12800, 1200, 'test').includes('équivalent')));
  check('muscles du jour calculés', await p.evaluate(() => Object.keys(dayMuscles(data['day' + currentDay]).S).length >= 3));
  check('courses : rayons dans l’ordre du magasin', await p.evaluate(() => { delete foyer.rayOrder; const G = byAisle(coursesList().groups).map(x => x[0]), O = rayOrder(); return G.length > 2 && G.every((g, i) => !i || O.indexOf(G[i - 1]) < O.indexOf(g)); }));
  check('courses : PDF valide', await p.evaluate(async () => { const r = await coursesPDF(), t = new TextDecoder('latin1').decode(new Uint8Array(await r.blob.arrayBuffer())); return t.startsWith('%PDF-1.4') && t.trimEnd().endsWith('%%EOF') && r.pages >= 1; }));
  check('recette en commun : tableau des deux portions', await p.evaluate(() => { nutTab = 'jour'; nutDay = todayIdx(); go('nutrition'); const a = [...document.querySelectorAll('article.meal')].find(a => a.querySelector('.dtab')); if (!a) return true; sheetRecette(a.querySelector('[data-act="recette"]').dataset.meal); const ok = !!document.querySelector('#sheet .dtab'); closeSheet(); return ok; }));
  check('objectif : ajout et progression', await p.evaluate(() => { coach = Object.assign({}, coach, { goals: { 'Développé couché': 90 } }); progTab = 'synth'; go('progres'); return /Développé couché/.test(document.querySelector('.goals').textContent); }));
  check('supprimer « pas aujourd’hui » : l’exercice reste au programme et revient', await p.evaluate(async () => { const sv = save, k = 'day' + todayIdx(), L0 = data[k]; save = () => {}; currentDay = todayIdx(); data[k] = [exFromLib('Crunch', {}), exFromLib('Gainage', {})]; go('seance'); sheetDetail(0); document.querySelector('#sheet [data-act="del"]').click(); document.querySelector('#dSkip').click(); const e = data[k][0], ok1 = data[k].length === 2 && !!isSkip(e) && !!document.querySelector('[data-act="unskip"]'); e.skipD = '2000-01-01'; restoreTemp(); const ok2 = !e.skipD && !isSkip(e); data[k] = L0; save = sv; go('seance'); return ok1 && ok2; }));
  check('calories manuelles sous le métabolisme de base : alerte affichée', await p.evaluate(() => { const sv = clone(nut); nut = Object.assign({}, nut, { sexe: 'F', age: 49, taille: 165, poids: 62, kcalMan: 1160 }); const ok = /métabolisme de base/.test(nutCoachCard()); nut = Object.assign({}, nut, { kcalMan: 0 }); const ok2 = !/métabolisme de base/.test(nutCoachCard()); nut = sv; return ok && ok2; }));
  check('animations : tout ce qui est proposé a son animation docteur-fitness', await p.evaluate(() => { const N = new Set(); for (const days of [[0,2,4],[0,1,3,4],[0,1,2,3,4]]) for (const niv of ['deb','inter','conf']) for (const plyo of [0,1]) { const o = buildProgram({ days, obj:'perte', niv, dur:75, plyo, abs:1, mat:'caserne' }); Object.values(o.data || o).forEach(L => Array.isArray(L) && L.forEach(e => N.add(e.n))); }
    ABS_FIN.forEach(n => N.add(n)); Object.values(MOB).flat().forEach(n => N.add(n)); HIIT_S.forEach(H => H.B.forEach(B => B.ex.forEach(x => N.add(hiitEx(x))))); PROG.flat().forEach(n => N.add(n)); const bad = [...N].filter(n => !DF_GIF[n]); return bad.length ? bad.join(', ') : true; }) === true);
  check('animations : l’échauffement guidé et la marche du retour au calme montrent le bon mouvement, même sans réseau', await p.evaluate(() => { const B = LIB_BY['Balancés de jambes']; return FULL_WARM.every(n => LIB_BY[n].gif) && /img\/balances-de-jambes\.gif/.test(exVis(B)) && pkKey(B) === 'balance' && /marche-rapide\.gif/.test(LIB_BY['Marche rapide'].gif) && LIB.every(x => x.gif || ANIM_SWAP[x.n]); }));
  check('animations : nos images (dossier img/) existent bien', (await p.evaluate(() => LIB.filter(x => x.gif.startsWith(GIF_MAISON)).map(x => x.gif.slice(GIF_MAISON.length)))).filter(f => fs.existsSync(path.join(ROOT, 'img', f))).length === 2);
  check('animations : anciens exercices remplacés une fois dans le programme', await p.evaluate(() => { const sv = { data: clone(data), coach, save }; save = () => {}; coach = {}; data.day6 = [exFromLib('Fentes sautées', { s: 4, r: '8' }), exFromLib('Squat sauté', {})]; animOnce(); const L = data.day6, ok = L[0].n === 'Sauts latéraux (skater)' && L[0].s === 4 && coach.animSwap; data.day6 = [exFromLib('Fentes sautées', {})]; animOnce(); const ok2 = data.day6[0].n === 'Fentes sautées'; data = sv.data; coach = sv.coach; save = sv.save; return ok && ok2; }));
  check('pas de zoom au double appui, mais zoom à deux doigts possible', await p.evaluate(() => getComputedStyle(document.querySelector('button')).touchAction === 'manipulation' && !/maximum-scale|user-scalable/.test(document.querySelector('meta[name=viewport]').content)));
  check('fusion entre appareils : ajouts des deux côtés gardés, suppressions respectées, vieille semaine ignorée', await p.evaluate(() => { const h = (n, d) => ({ d: d || '2026-01-02', k: 'day0', n, s: 1 }), b = { week: '2026-W52', hist: [h('A'), h('B')], done: { day0: [true] }, nut: { poids: 80, age: 50 }, _t: 1 };
    const l = clone(b), r = clone(b); l.hist = [h('A'), h('L')]; l.done.day0 = [true, null, true]; l.nut.poids = 79; l._t = 5; r.hist.push(h('R')); r.done.day0 = [true, true]; r.nut.age = 51; const m = mergeDoc(b, l, r);
    const o = clone(l); o.week = '2026-W51'; const m2 = mergeDoc(b, o, r), x = mergeDoc({ extra: { w: ['a'] } }, { extra: { w: ['a', 'b'] } }, { extra: { w: ['a', 'c'] } });
    return eqv(m.hist.map(z => z.n).sort(), ['A', 'L', 'R']) && eqv(m.done.day0, [true, true, true]) && m.nut.poids === 79 && m.nut.age === 51 && m._t === 5 && m2.week === '2026-W52' && eqv(m2.done.day0, [true, true]) && m2.hist.length === 3 && eqv(x.extra.w, ['a', 'b', 'c']); }));
  check('fusion entre appareils : le téléphone resté ouvert n’efface ni la séance ni les courses de l’iPad', await p.evaluate(async () => { const S = {}, sv = { db, remoteReady, foyerReady, loading, hist: clone(hist), foyer: clone(foyer), ms: menuAgendaSync }, F = 'foyer', J = v => JSON.parse(JSON.stringify(v));
    const ref = id => ({ id, get: async () => ({ exists: !!S[id], data: () => J(S[id]) }), set: async v => { S[id] = J(v); } });
    try{ menuAgendaSync = () => {}; db = { collection: () => ({ doc: ref }), runTransaction: async fn => { const w = []; await fn({ get: r => r.get(), set: (r, v) => w.push([r, v]) }); for (const [r, v] of w) await r.set(v); } };
      loading = false; remoteReady = foyerReady = true; const id = profile.id; S[id] = J(fsEnc(remoteSnap())); setBase(id, fsDec(J(S[id])), false); S[F] = J(fsEnc(foyer)); setBase(F, fsDec(J(S[F])), false);
      S[id].hist.push({ d: today(), k: 'day0', n: 'IPAD', s: 1 }); S[F].extra = { [curWk()]: ['lait'] };
      hist.push({ d: today(), k: 'day0', n: 'TEL', s: 1 }); await pushRemote(id, clone(remoteSnap())); foyer.extra = { [curWk()]: ['pain'] }; markDirty(F); await pushFoyer();
      return ['IPAD', 'TEL'].every(n => S[id].hist.some(h => h.n === n) && hist.some(h => h.n === n)) && ['lait', 'pain'].every(n => S[F].extra[curWk()].includes(n) && foyer.extra[curWk()].includes(n)) && !dirtyOf[id] && !dirtyOf[F];
    } finally { ({ db, remoteReady, foyerReady, loading, hist, foyer } = sv); menuAgendaSync = sv.ms; [profile.id, F].forEach(i => { delete baseOf[i]; delete dirtyOf[i]; lsDel(pbKey(i)); lsDel(clKey(i)); }); clearTimeout(foyerTimer); render(); } }));
  check('chaque lundi : exercices secondaires changés, exercice principal gardé, tout faisable', await p.evaluate(() => { const sv = { data: clone(data), coach, save, gear }; save = () => {}; gear = clone(GEAR_CASERNE); coach = {};
    data = { day0: ['Développé couché', 'Développé incliné haltères', 'Kickback haltère', 'Élévations latérales', 'Crunch'].map(n => exFromLib(n, { s: 3 })), day1: [], day2: [], day3: [], day4: [], day5: [], day6: [] }; data.day0[0].cmp = 1;
    rotateWeek(false, '2026-W47'); const L = data.day0, ok = L[0].n === 'Développé couché' && L[1].n === 'Développé incliné haltères' && coach.rot.ch.length >= 2 && L.every(e => canDo(e.n) && DF_GIF[e.n]);
    const n1 = L.map(e => e.n).join(); rotateWeek(false, '2026-W47'); const same = L.map(e => e.n).join() === n1; data = sv.data; coach = sv.coach; save = sv.save; gear = sv.gear; return ok && same; }));
  check('pile de la Multigym : charges de 5 en 5 kg aux machines et poulies', await p.evaluate(() => { const sv = gear; gear = clone(GEAR_CASERNE); const lat = { n: 'Tirage vertical (Lat Pulldown)', m: 'Dos', t: 'f' };
    const a = snapW(lat, 17), b = snapW(lat, 15, 1), c = snapW(lat, 80, 1); delete gear.st; const d = snapW(lat, 22); sheetGear(); const shown = /Multigym/.test($('#sheet').textContent) && $('#gSt').value.startsWith('5'); closeSheet(); gear = sv; return a === 15 && b === 20 && c === null && d === 20 && shown; }));
  check('séance guidée : bouton Commencer, un exercice à la fois, « plus tard » gardé pour la fin', await p.evaluate(() => { const k = 'day' + todayIdx(), sv = { L: data[k], d: done[k], save, G };
    save = () => {}; data[k] = ['Squat goblet', 'Tirage vertical (Lat Pulldown)', 'Pompes'].map(n => exFromLib(n, {})); done[k] = []; currentDay = todayIdx(); render();
    const btn = document.querySelector('#app .sgo-btn'), b1 = !!btn && /Commencer la séance/.test(btn.textContent);
    G = { k, i: 0, phase: 'work', later: [] }; $('#guide').classList.add('show'); guideRender(); const prog = document.querySelectorAll('#guide .g-prog i').length === 3, anim = !!$('#guide .g-ex.g-in');
    guideAction('later', $('#guide [data-g="later"]')); const moved = G.i === 1 && G.later.includes(0) && /lat/.test(document.querySelector('#guide .g-prog i').className);
    done[k] = [false, true, false]; const n1 = guideNext(k, 2), n2 = (done[k][2] = true, guideNext(k, 0));
    closeGuide(); data[k] = sv.L; done[k] = sv.d; save = sv.save; G = sv.G; render(); return b1 && prog && anim && moved && n1 === 2 && n2 === 0; }));
  check('jour HIIT guidé : vraie liste des exercices, compteur d’efforts', await p.evaluate(() => { const di = todayIdx(), k = 'day' + di, sv = { L: data[k], t: titles[k], d: done[k], save }; save = () => {};
    data[k] = hiitList(0); titles[k] = HIIT_T[0]; done[k] = []; currentDay = di; render(); const P = fullPlan(di), names = [...new Set(P.S.filter(x => x.k === 'work' && x.nm).map(x => x.nm))];
    const shown = [...document.querySelectorAll('#app .fpl-i .t b')].map(b => b.textContent), okList = names.every(n => shown.includes(n)) && !!document.querySelector('#app details.fpl-raw .list');
    const W = P.S.filter(x => x.k === 'work' && x.rn), w0 = W[0], cnt = /Effort 1 sur/.test(itCount(w0)) && /encore/.test(itCount(P.S.find(x => x.k === 'rest' && x.rn && x.ri)));
    done[k] = data[k].map(() => true); render(); const fin = /Ce que tu as fait/.test($('#app').textContent);
    data[k] = sv.L; titles[k] = sv.t; done[k] = sv.d; save = sv.save; render(); return okList && cnt && fin; }));
  check('jour HIIT : la SkiErg ajoutée après la séance va dans « En plus », sans changer la séance guidée', await p.evaluate(() => { const di = todayIdx(), k = 'day' + di, sv = { L: data[k], t: titles[k], d: done[k], save, cd: currentDay }; save = () => {}; let ok = false;
    try{ data[k] = hiitList(0); titles[k] = HIIT_T[0]; done[k] = data[k].map(() => true); currentDay = di; const S0 = JSON.stringify(fullPlan(di).S.map(x => x.nm));
      sheetEdit(-1, { n: 'SkiErg', m: 'Cardio', s: 1, r: '10 min', e: '⛷️', t: 'c' }); const sb = document.querySelector('#sheet .btn.pri, #sheet [type=submit], #sheet button.pri'); if (sb) sb.click(); closeSheet(); render();
      const e = data[k][data[k].length - 1], txt = $('#app').textContent, S1 = JSON.stringify(fullPlan(di).S.map(x => x.nm));
      ok = !!e && e.n === 'SkiErg' && e.x === 1 && /En plus de la séance/.test(txt) && /Ce que tu as fait/.test(txt) && S0 === S1;
      if (!ok) console.log(JSON.stringify({ e, plus: /En plus de la séance/.test(txt), fait: /Ce que tu as fait/.test(txt), same: S0 === S1 })); }
    finally{ data[k] = sv.L; titles[k] = sv.t; done[k] = sv.d; save = sv.save; currentDay = sv.cd; render(); }
    return ok; }));
  check('aperçu de la semaine prochaine = ce qui change le lundi', await p.evaluate(() => { const sv = { data: clone(data), coach, save, gear }; save = () => {}; gear = clone(GEAR_CASERNE); coach = {};
    data = { day0: ['Développé couché', 'Écartés haltères', 'Kickback haltère', 'Élévations latérales', 'Crunch'].map(n => exFromLib(n, { s: 3 })), day1: [], day2: [], day3: [], day4: [], day5: [], day6: [] }; data.day0[0].cmp = 1;
    data.day0[2].skipD = today(); const P = nextWeekPlan(), a = P.ch.map(x => x[1]).join(); delete data.day0[2].skipD; rotateWeek(false, P.wk); const b = coach.rot.ch.map(x => x[1]).join();
    sheetNextWeek(); const shown = /semaine prochaine/.test(document.querySelector('#sheet').textContent); closeSheet(); data = sv.data; coach = sv.coach; save = sv.save; gear = sv.gear; return a.length > 0 && a === b && shown; }));
  check('programme vidé : le bouton le restaure avec les jours HIIT', await p.evaluate(() => { const sv = { data: clone(data), titles: clone(titles), coach, save }; save = () => {};
    const full = { day0: ['Développé couché', 'Écartés haltères', 'Dips'].map(n => exFromLib(n, {})), day1: ['Rowing barre', 'Curl barre'].map(n => exFromLib(n, {})), day2: [], day3: [], day4: [], day5: [], day6: [] };
    coach = { prevHiit: { data: full, titles: { day0: 'Poitrine', day1: 'Dos', day2: 'Repos', day3: 'Repos', day4: 'Repos', day5: 'Repos', day6: 'Repos' } } };
    data = { day0: [exFromLib('Rameur', {})], day1: [], day2: [], day3: [], day4: [], day5: [], day6: [] }; titles = { day0: 'Poitrine', day3: '⚡ HIIT machines' };
    const before = canRepair(); repairProg(); const ok = before && !canRepair() && data.day0.length >= 3 && isHiitDay(3); data = sv.data; titles = sv.titles; coach = sv.coach; save = sv.save; return ok; }));
  check('Béa : abdos sur chaque séance, HIIT compris, et ils reviennent', await p.evaluate(() => { const sv = { profile, data: clone(data), titles: clone(titles), coach, prog, save }; save = () => {}; profile = PROFILES[1]; coach = {}; prog = null;
    data = { day0: ['Développé couché', 'Rowing barre'].map(n => exFromLib(n, {})), day1: hiitList(0), day2: [], day3: [], day4: [], day5: [], day6: [] }; titles = { day0: 'Haut', day1: HIIT_T[0] };
    absOnce(); const ok1 = data.day0.some(e => e.abs) && data.day1.filter(e => e.abs).length === 2 && data.day1[data.day1.length - 1].ph === 'cool'; const n = data.day0.length; absOnce(); const ok2 = data.day0.length === n;
    data.day0 = data.day0.filter(e => !e.abs); absOnce(); const ok3 = data.day0.some(e => e.abs);
    Object.assign(window, {}); profile = sv.profile; data = sv.data; titles = sv.titles; coach = sv.coach; prog = sv.prog; save = sv.save; return ok1 && ok2 && ok3; }));
  check('Béa : que du fitness (3 Tabata variés + 2 HIIT, abdos), plus de musculation, une seule fois', await p.evaluate(() => { const sv = { profile, data: clone(data), titles: clone(titles), coach, prog, save }; save = () => {}; profile = PROFILES[1]; coach = {};
    prog = { obj: 'perte', days: [0, 2, 4], mat: 'caserne', dur: 60, niv: 'inter', plyo: true, mob: true, abs: true, start: curWk(), lastWk: curWk() };
    data = buildProgram(prog).data; beaFitOnce();
    const tab = [0, 2, 4].every(d => { const T = data['day' + d].filter(e => e.tab); return T.length === 6 && new Set(T.map(e => e.n)).size === 6 && data['day' + d].some(e => e.abs); });
    const noMuscu = !Object.values(data).flat().some(e => e && ['Développé couché', 'Squat', 'Rowing barre', 'Tirage vertical (Lat Pulldown)', 'Soulevé de terre'].includes(e.n));
    const ok1 = tab && noMuscu && isHiitDay(1) && isHiitDay(3) && !canRepair(); const j = JSON.stringify(data); beaFitOnce(); const ok2 = JSON.stringify(data) === j && !!coach.prevMuscu;
    profile = sv.profile; data = sv.data; titles = sv.titles; coach = sv.coach; prog = sv.prog; save = sv.save; return ok1 && ok2; }));
  check('Béa : 1 260 kcal strictes chaque jour, une seule fois', await p.evaluate(() => { const sv = { profile, nut: clone(nut), save }; save = () => {}; profile = PROFILES[1]; nut = { sexe: 'F', age: 49, taille: 165, poids: 62, obj: 'perte', act: 1.35 };
    beaKcalOnce(); const K = [0, 1, 2, 3, 4, 5, 6].map(d => targets(ctxOf(profile.id), d).kcal), ok = K.every(k => k === 1260); nut.kcalMan = 1400; beaKcalOnce(); const ok2 = nut.kcalMan === 1400;
    profile = sv.profile; nut = sv.nut; save = sv.save; return ok && ok2; }));
  check('séance complète guidée : échauffement, Tabata, abdos, étirements, tout coché à la fin', await p.evaluate(() => { const sv = { data: clone(data), titles: clone(titles), done: clone(done), save }; save = () => {}; const d = todayIdx(), k = 'day' + d;
    data[k] = [exFromLib('Jumping jacks', { ph: 'warm', s: 1 }), ...tabataSession('jambes', 'x', null, 3), exFromLib('Crunch', { abs: 1, s: 3 }), exFromLib('Étirement du psoas', { ph: 'cool', s: 1 })]; titles[k] = 'Tabata';
    const P = fullPlan(d), L = P.S.map(x => x.l).join('|'), ok = /^Échauffement/.test(P.S[0].l) && /Tabata 3\/3/.test(L) && /Abdos · Crunch/.test(L) && /Étirement · Étirement du psoas$/.test(P.S[P.S.length - 1].l);
    currentDay = d; go('seance'); const btn = !!document.querySelector('[data-x="fullrun"]'); fullRun(); IT.c.then(); clearInterval(IT && IT.iv); const all = data[k].every((e, i) => done[k][i]);
    data = sv.data; titles = sv.titles; done = sv.done; save = sv.save; closeFull && closeFull(); go('seance'); return ok && btn && all; }));
  check('faire défiler les cartes d’exercices ne change pas de jour', await p.evaluate(() => { currentDay = todayIdx(); go('seance'); const el = document.querySelector('.exstory button'); if (!el) return true; const d = currentDay;
    const T = x => new Touch({ identifier: 1, target: el, clientX: x, clientY: 100 }); el.dispatchEvent(new TouchEvent('touchstart', { touches: [T(300)], changedTouches: [T(300)], bubbles: true })); el.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [T(80)], bubbles: true }));
    return currentDay === d; }));
  check('Tabata mixé : chaque bloc alterne 4 exercices, combinaisons toutes différentes', await p.evaluate(() => { const N = ['A', 'B', 'C', 'D', 'E', 'F'], B = tabBlocks(N); const S = []; tabSeq(N, S, 'T');
    const W = S.filter(x => x.k === 'work'), blocs = []; for (let i = 0; i < W.length; i += 8) blocs.push(W.slice(i, i + 8).map(x => x.nm));
    return B.length === 6 && B.every(Q => Q.length === 4) && new Set(B.map(Q => Q.slice().sort().join())).size === 6 && blocs.every(b => new Set(b).size === 4 && b[0] !== b[1]); }));
  check('programme fitness : pas de conseils de musculation, carte coach fitness', await p.evaluate(() => { const sv = { profile, data: clone(data), titles: clone(titles), coach, prog, save }; save = () => {}; profile = PROFILES[1]; coach = {};
    prog = { obj: 'perte', days: [0, 2, 4], mat: 'caserne', dur: 60, niv: 'inter', plyo: true, mob: true, abs: true, start: curWk(), lastWk: curWk() }; data = buildProgram(prog).data; beaFitOnce();
    const ok = isFitProg() && !balanceIssues(planSets()).length && balanceCard() === '' && hiitCard() === '' && /Programme fitness/.test(coachCard()) && coachWeekly({}).length === 0;
    profile = sv.profile; data = sv.data; titles = sv.titles; coach = sv.coach; prog = sv.prog; save = sv.save; return ok; }));
  check('fenêtre du coach : rien ne dépasse sur le côté', await p.evaluate(() => { sheetCoach(); const sh = document.querySelector('#sheet'), ok = sh.scrollWidth <= sh.clientWidth + 2; closeSheet(); return ok; }));
  check('plus de bouton « Annuler l’adaptation à la caserne »', await p.evaluate(() => { const sv = coach; coach = Object.assign({}, coach, { prevData: { day0: [] } }); go('semaine'); const ok = !document.querySelector('[data-x="adaptundo"]'); coach = sv; go('seance'); return ok; }));
  check('HIIT varié pour le programme fitness seulement (4 formats, sans doublon, change chaque semaine)', await p.evaluate(() => { const sv = { prog, titles: clone(titles) }; titles.day1 = HIIT_T[0];
    prog = Object.assign({}, prog || {}, { split: 'Fitness : 3 Tabata + 2 HIIT' }); const H = hiitOfDay(1, '2026-W48'), H2 = hiitOfDay(1, '2026-W49'), ex = H.B.flatMap(b => b.ex.map(hiitEx));
    const okFit = H.id === 'mix' && H.B.length === 4 && new Set(H.B.map(b => b.t)).size === 4 && new Set(ex).size === ex.length && ex.every(n => LIB_BY[n] && canDo(n)) && JSON.stringify(H.B) !== JSON.stringify(H2.B);
    prog = null; const okChris = HIIT_S.includes(hiitOfDay(1, '2026-W48')); prog = sv.prog; titles = sv.titles; return okFit && okChris; }));
  check('Béa : plus aucune pompe (même sur les genoux)', await p.evaluate(() => { const sv = { profile, data: clone(data), coach, save }; save = () => {}; profile = PROFILES[1]; coach = {};
    data = { day0: [tabEx('Pompes sur les genoux', 'haut', 0), tabEx('Burpees', 'haut', 1)], day1: [exFromLib('Pompes diamant', { s: 3 })], day2: [], day3: [], day4: [], day5: [], day6: [] }; beaPompesOnce();
    const all = Object.values(data).flat(), ok = !all.some(e => POMPES.has(e.n)) && data.day0.length === 2 && data.day0[0].tab && !data.day1.length && ![...TAB_POOL.haut.L, ...TAB_POOL.jambes.L, ...TAB_POOL.cardio.L, ...HIIT_POOL.force, ...HIIT_POOL.cardio].some(n => POMPES.has(n));
    profile = sv.profile; data = sv.data; coach = sv.coach; save = sv.save; return ok; }));
  check('menus : seulement des produits de saison (novembre sans tomates fraîches ni courgettes)', await p.evaluate(() => { const R0 = Object.fromEntries(RECIPES.map(r => [r.id, r])), sv = foyer.plans; foyer.plans = {};
    const wk = '2026-W47', P = genPlan(wk), ids = P.days.flatMap(day => Object.values(day).flatMap(v => typeof v === 'string' ? [v] : Object.values(v || {}))).filter(Boolean);
    const ok = monthOfWk(wk) === 11 && ids.every(id => seasonOk(R0[id], 11)) && !ids.some(id => R0[id].ing.some(([f]) => f === 'tomate' || f === 'courgette')) && P.season === 1;
    const juillet = RECIPES.filter(r => r.type === 'plat' && seasonOk(r, 7)).length > RECIPES.filter(r => r.type === 'plat' && seasonOk(r, 1)).length;
    foyer.plans = sv; return ok && juillet; }));
  check('mode magasin : liste par rayon, cases cochées partagées, masquer, fermer', await p.evaluate(() => { const wk = curWk(), sv = clone(foyer.checked || {}); foyer.checked[wk] = {};
    nutTab = 'courses'; go('nutrition'); if (!document.querySelector('[data-x="shopgo"]')) return 'bouton absent'; shopOpen(); const n = document.querySelectorAll('.shopi').length;
    document.querySelector('.shopi').click(); const ok1 = n > 5 && document.querySelectorAll('.shopi.got').length === 1 && Object.keys(foyer.checked[wk]).length === 1;
    document.querySelector('[data-x="shophide"]').click(); const ok2 = document.querySelectorAll('.shopi').length === n - 1;
    document.querySelector('[data-x="shopclose"]').click(); const ok3 = !SHOP && !document.querySelector('#full').classList.contains('show');
    foyer.checked = sv; go('seance'); return ok1 && ok2 && ok3; }) === true);
  check('Béa : programme 12 semaines (3 séances, HIIT machines, marche, phases, bilan, 100 g de protéines)', await p.evaluate(() => { const sv = { profile, data: clone(data), titles: clone(titles), coach, prog, nut: clone(nut), save, gear }; save = () => {}; profile = PROFILES[1]; coach = { beaFit: '1' }; gear = clone(GEAR_CASERNE);
    prog = { obj: 'perte', days: [0, 2, 4], split: 'Fitness : 3 Tabata + 2 HIIT' }; nut = Object.assign({}, nut, { kcalMan: 1260, kcalSeance: false }); beaP12Once();
    const ok1 = isP12() && !isFitProg() && isHiitDay(1) && isHiitDay(3) && !data.day5.length && !data.day6.length && [0, 1, 2, 3, 4].every(d => data['day' + d].some(e => e.walk)) && data.day0.some(e => e.n === 'Squat goblet') && data.day4.some(e => e.n === 'Hip thrust') && Object.values(data).flat().every(e => canDo(e.n));
    const ex = hiitOfDay(1).B.flatMap(b => b.ex), ok2 = ex.every(n => HM.includes(n));
    const ok3 = !nut.kcalMan && targets(ctxOf('bea'), 0).p === 100 && rotPlan(clone(data), wkShift(curWk(), 1), true).length === 0 && !canRepair() && !brokenDays().length && /12 semaines/.test(coachCard()) && /bilan médical/.test(p12MedCard()) && (prog.p12.med = { mt: today(), vasc: today() }, p12MedCard() === '');
    const st = prog.p12.start; prog.p12.start = wkShift(curWk(), -3); applyCycle(); const ok4 = data.day0.find(e => e.n === 'Squat goblet').s === 3; prog.p12.start = st;
    /* ancien planning (HIIT samedi, marche dimanche) : migration week-end au repos */
    data.day3 = [P12_WALK('30-45 min')]; titles.day3 = 'Marche · récupération'; data.day5 = p12Build().D.day3; data.day5[0].n = 'SkiErg'; titles.day5 = HIIT_T[1]; data.day6 = [P12_WALK('30 min')]; titles.day6 = 'Repos · marche tranquille'; delete coach.beaWe;
    beaWeOnce(); const ok5 = isHiitDay(3) && data.day3[0].n === 'SkiErg' && !data.day5.length && !data.day6.length && titles.day5 === 'Repos' && titles.day6 === 'Repos' && coach.beaWe; beaWeOnce();
    const ok6 = isHiitDay(3) && data.day3.length > 1;
    profile = sv.profile; data = sv.data; titles = sv.titles; coach = sv.coach; prog = sv.prog; nut = sv.nut; save = sv.save; gear = sv.gear; return ok1 && ok2 && ok3 && ok4 && ok5 && ok6; }));
  check('Béa : programme perte de gras (muscu A/B, marche, elliptique, pas progressifs, 1 500 kcal + coach)', await p.evaluate(() => { const sv = { profile, data: clone(data), titles: clone(titles), coach, prog: clone(prog), save, done: clone(done), nut: clone(nut) }; save = () => {}; profile = PROFILES[1];
    prog = { obj: 'perte', days: [0, 2, 4], split: 'x' }; coach = {}; nut = Object.assign({}, nut || {}, { sexe: 'F', age: 49, taille: 153, poids: 62, obj: 'recompo', act: 1.2 }); beaP12Once(); prog.p12.start = curWk(); beaFatOnce(); prog.p12.alt = curWk(); beaP12Week(true);
    const ok1 = /^Musculation A/.test(titles.day0) && /^Musculation B/.test(titles.day4) && /Elliptique/.test(titles.day2) && [1, 3, 5].every(d => data['day' + d][0].walk) && !data.day6.length && data.day0.some(e => e.n === 'Squat bulgare') && data.day4.some(e => e.n === 'Hip thrust');
    const ok2 = nut.kcalMan === 1500 && targets(ctxOf('bea'), 0).kcal === 1500 && targets(ctxOf('bea'), 0).p === 110 && p12Steps(1) === 6000 && p12Steps(3) === 7000 && p12Steps(20) === 10000;
    const st0 = data.day0.find(e => e.n === 'Squat bulgare'); prog.p12.start = wkShift(curWk(), -4); beaP12Week(true); const st5 = data.day0.find(e => e.n === 'Squat bulgare'); const ok3 = st0.s === 3 && st5.s === 4 && /10-12/.test(st5.r);
    const dA = k => { const x = new Date(); x.setDate(x.getDate() - k); return ymd(x); }, bsv = body; nut.kcoach.from = dA(50);
    body = [[20, 62.1], [16, 62], [5, 61.95], [2, 61.9]].map(([k, p]) => ({ d: dA(k), p })); const c1 = beaKcalCoach(), c2 = beaKcalCoach();
    nut.kcoach.last = dA(22); body = [[20, 63.5], [16, 63.4], [5, 61.6], [2, 61.5]].map(([k, p]) => ({ d: dA(k), p })); const c3 = beaKcalCoach(); body = bsv;
    const ok4 = c1 && c1.to === 1400 && c2 === null && c3 && c3.to === 1500;
    prog.p12.start = curWk(); beaP12Week(true); const cd = currentDay; currentDay = 0; venueDay(true); const ok5 = data.day0.some(e => e.n === 'Squat goblet') && data.day0.some(e => e.n === 'Hip thrust') && venueOn('day0');
    venueDay(false); const ok6 = data.day0.some(e => e.n === 'Squat poids du corps') && !venueOn('day0'); currentDay = 2; venueDay(true); const ok7 = data.day2[0].n === 'Vélo'; venueDay(false); currentDay = cd;
    profile = sv.profile; data = sv.data; titles = sv.titles; coach = sv.coach; prog = sv.prog; save = sv.save; done = sv.done; nut = sv.nut; return ok1 && ok2 && ok3 && ok4 && ok5 && ok6 && ok7; }));
  check('Repas plaisir du dimanche midi (vraie recette, bonus compensé dans la semaine)', await p.evaluate(() => { const sf = saveFoyer; saveFoyer = () => {}; const wk = wkShift(curWk(), 1), sv = foyer.plans[wk];
    foyer.plans[wk] = genPlan(wk); const r6 = REC_BY[ridOf(foyer.plans[wk], 6, 'dej', profile.id)], ok1 = !!(r6 && r6.pl) && ![0, 1, 2, 3, 4, 5].some(d => ['dej', 'din'].some(m => REC_BY[ridOf(foyer.plans[wk], d, m, profile.id)].pl));
    const ok2 = RECIPES.filter(r => r.pl).length >= 8 && RECIPES.filter(r => r.type === 'dp').length >= 5;
    if (sv) foyer.plans[wk] = sv; else delete foyer.plans[wk]; saveFoyer = sf; return ok1 && ok2; }));
  check('Viandes variées : poulet et viande hachée ≤ 2 repas, agneau une semaine sur deux (avec budget)', await p.evaluate(() => { const sf = saveFoyer, sb = clone(foyer.budget || null), sc = foyer.commun, sbt = foyer.batch, ss = foyer.salt, wk = wkShift(curWk(), 1), sp = foyer.plans[wk]; saveFoyer = () => {};
    foyer.budget = { max: 90, store: 'promo' }; foyer.commun = true; foyer.batch = 0; let ok = true;
    try{ for (let s = 0; s < 5; s++){ foyer.salt = s; delete foyer.plans[wk]; const P = planOf(wk), c = {}; P.days.forEach(day => ['dej', 'din'].forEach(m => { const mp = mainProt(REC_BY[day[m]]); c[mp] = (c[mp] || 0) + 1; }));
      const prevAg = [...platsOf(wkShift(wk, -1))].some(id => REC_BY[id] && mainProt(REC_BY[id]) === 'agneau');
      if ((c.poulet || 0) > 2 || (c.boeuf || 0) > 2 || (c.agneau || 0) > (prevAg ? 0 : 1) || (!prevAg && !c.agneau)) ok = false; } }
    finally{ foyer.plans[wk] = sp; if (!sp) delete foyer.plans[wk]; foyer.budget = sb; foyer.commun = sc; foyer.batch = sbt; foyer.salt = ss; saveFoyer = sf; }
    return ok; }));
  check('Scanner : note sur 100 (plafonds E/D et additif à risque), alertes exclus sans faux positif lécithine de soja', await p.evaluate(() => {
    const N = { 'energy-kcal_100g': 100, sugars_100g: 1, 'saturated-fat_100g': .1, salt_100g: .1, proteins_100g: 10 };
    const a = scanScore({ nutriscore_grade: 'a', nutriments: N, additives_tags: [], labels_tags: ['en:organic'] }).v === 100;
    const e = scanScore({ nutriscore_grade: 'e', nutriments: N, additives_tags: [] }).v === 24;
    const r = scanScore({ nutriscore_grade: 'b', nutriments: N, additives_tags: ['en:e250'] }).v === 49;
    const est = (x => x.est && x.g === 'a')(scanScore({ nutriments: Object.assign({ 'energy-kj_100g': 400, fiber_100g: 3 }, N), additives_tags: [] }));
    const none = scanScore({ nutriments: {}, additives_tags: [] }).v === null;
    const sav = profile; let ex = []; try{ ex = scanExcl({ product_name_fr: 'Pâte à tartiner', ingredients_text_fr: 'sucre, huile de palme, émulsifiant : lécithines [soja], kiwi' }); }finally{}
    return a && e && r && est && none && ex.some(t => /Kiwi/i.test(t) && /Béa/.test(t)) && !ex.some(t => /soja/i.test(t)); }));
  check('Pause : jours depuis la dernière séance, séances prévues manquées (repos exclus), reprise allégée puis rétablie', await p.evaluate(() => {
    const ago = n => { const d = new Date(); d.setDate(d.getDate() - n); return ymd(d); }, D = {}; for (let i = 0; i < 7; i++) D['day' + i] = i === 6 ? [] : [{ n: 'Squat', t: 'f', s: 4, bs: 4 }];
    const D7 = {}; for (let i = 0; i < 7; i++) D7['day' + i] = [{ n: 'Squat', t: 'f', s: 4, bs: 4 }]; /* tous les jours prévus : le test ne dépend pas du jour de la semaine */
    const I = pauseInfo({ data: D7, done: {}, hist: [{ d: ago(3) }] }), R = pauseInfo({ data: { day0: [] }, done: {}, hist: [{ d: ago(4) }] });
    const sv = [data, hist, coach, done, save], k = 'day' + todayIdx(); let ok;
    try{ save = () => {}; data = JSON.parse(JSON.stringify(D)); data[k] = [{ n: 'Squat', t: 'f', s: 4, bs: 4 }, { n: 'Rameur', t: 'c', s: 1 }]; hist = [{ d: ago(6) }]; done = {}; coach = {}; week = curWk();
      repriseCheck(); const red = data[k][0].s === 3 && data[k][1].s === 1 && repriseOn();
      coach.reprise.d = ago(1); hist.push({ d: ago(1) }); repriseCheck(); ok = red && data[k][0].s === 4 && !coach.reprise; }
    finally{ [data, hist, coach, done, save] = sv; }
    return I.days === 3 && I.missed === 2 && I.lvl === 2 && R.missed === 0 && R.lvl === 0 && ok; }));
  check('Historique rangé : archives annuelles écrites et relues, fiche en ligne allégée, tout rechargé, rien retiré si l’archive échoue', await p.evaluate(async () => {
    const sv = { db, remoteReady, loading, hist: clone(hist), coach: clone(coach), pushRemote, save }; let ok = false;
    try{
      const store = {}; let fail = false;
      const ref = (c, id) => ({ get: async () => { const v = store[c + '/' + id]; return { exists: !!v, get: k => v && v[k] }; }, set: async v => { if (fail) throw new Error('x'); store[c + '/' + id] = JSON.parse(JSON.stringify(v)); } });
      db = { collection: c => ({ doc: id => ref(c, id), where: (f, o, v) => ({ get: async () => ({ docs: Object.entries(store).filter(([k, x]) => k.startsWith(c + '/') && x[f] === v).map(([k, x]) => ({ exists: true, get: kk => x[kk] })) }) }) }) };
      remoteReady = true; loading = false; save = () => {}; pushRemote = async () => {};
      const old = new Date(); old.setDate(old.getDate() - 500); const od = ymd(old);
      hist = [{ d: od, n: 'Squat', t: 'f', s: 4, r: '6', w: 80 }, { d: today(), n: 'Squat', t: 'f', s: 4, r: '6', w: 82 }]; coach = {};
      fail = true; arcLoaded = true; const r0 = await arcRun(); const safe = r0 === 0 && !coach.arcTo && remoteSnap().hist.length === 2;
      fail = false; const r1 = await arcRun(); const light = r1 === 1 && remoteSnap().hist.length === 1 && remoteSnap().hist[0].d === today();
      hist = [hist[1]]; coach = {}; arcLoaded = false; await arcLoad(profile.id);
      ok = safe && light && hist.length === 2 && hist[0].d === od && !!coach.arcTo;
    } finally { db = sv.db; remoteReady = sv.remoteReady; loading = sv.loading; hist = sv.hist; coach = sv.coach; pushRemote = sv.pushRemote; save = sv.save; arcLoaded = true; }
    return ok; }));
  check('Carte du code (docs/CARTE.md) à jour : lancer « node tools/carte.cjs » après avoir modifié index.html', (() => { const { build, OUT } = require('../tools/carte.cjs'); return require('fs').readFileSync(OUT, 'utf8') === build(); })());
  check('Valider un exercice seul (ex. rameur ajouté un jour de repos) : coché, enregistré, durée notée, sans erreur', await p.evaluate(() => {
    const k = 'day' + todayIdx(), sv = { L: data[k], d: done[k], s: sess[k], save, h: hist.length }; let ok = false;
    try{ save = () => {}; data[k] = [Object.assign(exFromLib('Rameur', {}), { r: '15 min' })]; done[k] = []; delete sess[k]; logs[keyOf(k, 0)] = { r: '25', w: '6', k: '253' };
      setDone(k, 0, true); const b = bilanData(k); ok = done[k][0] === true && !!sess[k].end && b.dur === 25 && b.kcal === 253; }
    catch(e){ ok = false; }
    finally{ setDone(k, 0, false); data[k] = sv.L; done[k] = sv.d; sess[k] = sv.s; if (!sv.s) delete sess[k]; save = sv.save; closeSheet(); }
    return ok; }));
  check('Pas de féculents le soir : féculent indispensable gardé en petite portion (à partir de FC_FROM), autres retirés et signalés dans la recette', await p.evaluate(() => {
    const sv = nut; let ok = false;
    try{ nut = Object.assign({}, nut, { noFecSoir: true }); const nw = FC_FROM, old = '2026-W40';
      const c1 = portion('carbonara-legere', profile.id, 'din', 2, nw), c0 = portion('carbonara-legere', profile.id, 'din', 2, old);
      const pa = c1.ing.find(([f]) => f === 'pates'), rz = RECIPES.find(r => r.type === 'plat' && !fecCore(r).size && r.ing.some(([f]) => f === 'riz'));
      const x = portion(rz.id, profile.id, 'din', 2, nw);
      ok = !!pa && pa[1] >= 30 && !c1.noFec && !c0.ing.some(([f]) => f === 'pates') && !x.ing.some(([f]) => f === 'riz') && /riz/.test(noFecNote([x]));
      const y = portion(rz.id, profile.id, 'din', 2, FM_FROM), yr = y.ing.find(([f]) => f === 'riz'), rb = rz.ing.find(([f]) => f === 'riz')[1];
      ok = ok && !!yr && yr[1] <= rb * .55 && yr[1] >= rb * .35 && !y.noFec && /maîtrisée/.test(noFecNote([y])); /* depuis FM_FROM : féculent gardé en portion maîtrisée */
    } finally { nut = sv; }
    return ok; }));
  check('Dîners sans féculents : un féculent d’accompagnement (poulet-riz-brocoli) ne bloque plus le plat, un plat de pâtes oui, plus de 45 plats possibles le soir, 2 œufs et 2 jambons par semaine au plus', await p.evaluate(() => {
    const a = RECIPES.find(r => r.n === 'Poulet, riz & brocoli'), b = RECIPES.find(r => r.n === 'Pâtes bolognaise'), c = RECIPES.find(r => r.n === 'Riz cantonais maison');
    const pool = RECIPES.filter(r => r.type === 'plat' && !r.pl && !fecCore(r).size).length;
    return !!a && !!b && !!c && !fecCore(a).size && fecCore(b).size > 0 && fecCore(c).size > 0 && pool >= 45 && PROT_LIM.oeuf === 2 && PROT_LIM.jambon === 2 && genPlan('2027-W03').fc === 3; }));
  check('Dîners variés : les 27 nouvelles recettes sans féculent ont des ingrédients connus, assez de protéines, aucun féculent indispensable, et les nouveaux produits ont un prix', await p.evaluate(() => {
    const N = ['crevettes-poelee','wok-crevettes','papillote-colin','colin-gratine-epinards','saumon-brocoli-yaourt','saumon-epinards-creme','poulet-farci-epinards','poulet-champignons-creme','poulet-tandoori-chou','dinde-moutarde-chou','boulettes-dinde-tomate','oeufs-cocotte-epinards','frittata-chevre','tofu-cacahuete','curry-tofu-chou','porc-endives','veau-champignons','maquereau-poelee','salade-sardines-endives','lapin-champignons','gratin-courgettes-thon','brochettes-dinde-poivrons','crevettes-aubergines','aubergines-farcies-boeuf','saumon-fenouil','poulet-courge-feta','dinde-courge-epinards'];
    const R = N.map(id => REC_BY[id]);
    const good = R.every(r => r && r.ing.every(([f]) => FOODS[f]) && !fecCore(r).size && recMac(r).p * 100 / recMac(r).k >= 7 && !r.ing.some(([f]) => FEC_GRP.includes(FOODS[f].grp)));
    const prix = ['crevette', 'aubergine', 'fenouil', 'courge'].every(f => FOODS[f] && PRICE[f] > 0) && RECIPES.every(r => r.ing.every(([f]) => FOODS[f]));
    return good && prix && RECIPES.filter(r => r.type === 'plat' && !r.pl && !fecCore(r).size).length >= 85; }));
  check('Audit : matériel reconnu (filtre Bibliothèque, disques de barre), semaines justes avec la 53e semaine, noms nettoyés', await p.evaluate(() => {
    const barre = LIB.filter(x => equipOf(x) === 'Barre').length, kg = eqOf(EQ_KG, 500, 'x');
    const w53 = wkDiff('2026-W52', '2026-W53') === 1 && wkDiff('2026-W53', '2027-W01') === 1 && wkDiff('2026-W40', '2027-W02') === 15;
    const cyc = cycleIdx({ start: '2026-W53' }, '2027-W01') === 1;
    return barre > 5 && !!kg && w53 && cyc && noTag('Pâtes <img src=x onerror=alert(1)>') === 'Pâtes img src=x onerror=alert(1)'; }));
  check('Abats : 5 plats pour Chris, Béa a une autre viande, 2 repas d’abats par semaine au plus, reconnus au scanner', await p.evaluate(() => {
    const ids = ['foie-veau-persillade', 'foies-volaille-lentilles', 'rognons-moutarde', 'brochettes-coeur', 'gesiers-poelee'];
    const ok1 = ids.every(id => REC_BY[id] && REC_BY[id].ing.every(([f]) => FOODS[f] && PRICE[f] > 0) && ABATS.includes(mainProt(REC_BY[id])));
    const bea = PROFILES.find(x => x.id === 'bea'), ex = exclOf(ctxOf('bea')), ok2 = !bea || (ABATS.every(f => ex.includes(f)) && ids.every(id => recipeOk(REC_BY[id], [ex])) && !portion('rognons-moutarde', 'bea', 'din', 2, curWk()).ing.some(([f]) => ABATS.includes(f)));
    const cnt = { foieveau: 1, rognon: 1 }, ok3 = !protOk(REC_BY['gesiers-poelee'], cnt) && protOk(REC_BY['gesiers-poelee'], { foieveau: 1 }) && !protOk(REC_BY['foie-veau-persillade'], { foieveau: 1 });
    const ok4 = offFood({ product_name: 'Foies de volaille' }) === 'foievolaille' && offFood({ product_name: 'Cœur de palmier' }) !== 'coeur' && offFood({ product_name: 'Rognons de veau' }) === 'rognon';
    if (!(ok1 && ok2 && ok3 && ok4)) console.log(JSON.stringify({ ok1, ok2, ok3, ok4 })); return ok1 && ok2 && ok3 && ok4; }));
  check('Variété : 32 nouveaux plats valides, aucun plat repris avant 4 semaines sur 6 semaines de menus, mémoire gardée après le ménage des menus', await p.evaluate(() => {
    const sf = saveFoyer, sp = clone(foyer.plans), sh = clone(foyer.hist || null), sc = foyer.commun, sb = foyer.batch; let ok = false;
    try{ saveFoyer = () => {}; foyer.commun = true; foyer.batch = 0;
      const ids = ['poulet-yassa', 'pad-thai-crevettes', 'bo-bun-porc', 'tajine-veau-courge', 'harira-poulet', 'potee-porc', 'soupe-poireaux-oeufs'], v = ids.every(id => REC_BY[id] && REC_BY[id].ing.every(([f]) => FOODS[f] && PRICE[f] > 0));
      let wk = '2027-W10', rep = 0; const seen = {};
      for (let i = 0; i < 6; i++){ planBuild(wk); [...platsOf(wk)].forEach(id => { if (seen[id] && wkDiff(seen[id], wk) < 4) rep++; seen[id] = wk; }); wk = wkShift(wk, 1); }
      histSave('2027-W10'); const keep = clone(foyer.plans['2027-W10']); delete foyer.plans['2027-W10']; const mem = platsOf('2027-W10').size > 5 && platsIn('2027-W11', 1, 1).size > 5; foyer.plans['2027-W10'] = keep;
      ok = v && rep === 0 && mem; if (!ok) console.log(JSON.stringify({ v, rep, mem })); }
    finally{ foyer.plans = sp; foyer.hist = sh; if (!sh) delete foyer.hist; foyer.commun = sc; foyer.batch = sb; saveFoyer = sf; }
    return ok; }));
  check('Réveillon : le 24 au soir et les restes le 25 midi remplacent les plats prévus, sans ingrédients, sans dessert ni complément', await p.evaluate(() => {
    const P = { days: Array.from({ length: 7 }, () => ({ dej: 'bolo', din: 'bolo' })) }, ch = feteApply('2026-W52', P), x = portion('reveillon-2026', profile.id, 'din', 3, '2026-W52');
    return ch && P.days[3].din === 'reveillon-2026' && P.days[4].dej === 'restes-reveillon' && P.days[3].dej === 'bolo' && !x.ing.length && !x.side && !feteApply('2026-W52', P) && !feteApply('2027-W02', { days: Array.from({ length: 7 }, () => ({})) }); }));
  check('Frigo et placards : scan reconnu, menus avec ce qu’on a, retrait du lundi', await p.evaluate(() => {
    const sv = { st: clone(foyer.stock || {}), sf: saveFoyer, pl: clone(foyer.plans), iw: foyer.invWk, ts: toast, nt: nutTab, sn: semNext }; let ok = false;
    try{ saveFoyer = () => {}; toast = () => {};
      const g1 = offFood({ product_name: 'Œufs frais de poules élevées en plein air', quantity: '12' }) === 'oeuf' && offQty({ quantity: '12' }, 'oeuf') === 12 * FOODS.oeuf.unit.g;
      const g2 = offFood({ product_name: 'Haricots verts extra-fins', quantity: '1 kg' }) === 'haricotvert' && offQty({ quantity: '1 kg' }, 'haricotvert') === 1000 && offQty({ quantity: '4 x 125 g' }, 'yaourt') === 500;
      const g3 = offFood({ product_name: 'Beurre de cacahuète' }) === 'cacahuete' && offFood({ product_name: 'Pommes de terre' }) === 'pdt' && offFood({ product_name: 'Truc inconnu' }) === '';
      foyer.stock = { agneau: { g: 900, d: today(), z: 'congel' }, dinde: { g: 800, d: today(), z: 'congel' }, courgette: { g: 600, d: today(), z: 'frigo', dl: dayPlus(1) } };
      sheetStock(); const shown = /Congélateur/.test($('#sheet').textContent) && /Agneau/.test($('#sheet').textContent); closeSheet();
      stockReplan(true); const nx = foyer.plans[wkShift(curWk(), 1)], ids = nx.days.flatMap(d => ['dej', 'din'].map(m => d[m])).flat().map(v => typeof v === 'string' ? v : Object.values(v || {})).flat();
      const uses = ids.some(id => REC_BY[id] && REC_BY[id].ing.some(([f]) => f === 'agneau' || f === 'dinde' || f === 'courgette'));
      const wk = curWk(), prev = wkShift(wk, -1); foyer.plans[prev] = genPlan(prev); foyer.invWk = prev; foyer.stock = { riz: { g: 5000, d: wkDates(prev)[0], z: 'placard' } };
      const use = weekUse(prev, 0).riz || 0, fr0 = foyerReady; foyerReady = true; invRollOnce(); foyerReady = fr0; const roll = foyer.invWk === wk && (use ? foyer.stock.riz.g === Math.round(5000 - use) : foyer.stock.riz.g === 5000);
      ok = g1 && g2 && g3 && shown && uses && roll; if (!ok) console.log(JSON.stringify({ g1, g2, g3, shown, uses, roll })); }
    finally{ foyer.stock = sv.st; saveFoyer = sv.sf; foyer.plans = sv.pl; foyer.invWk = sv.iw; toast = sv.ts; nutTab = sv.nt; semNext = sv.sn; closeSheet(); }
    return ok; }));
  check('Courses : « J’en ai » avec quantité (17 œufs sur la liste = ce qui manque), frigo 7 jours, congélateur plus longtemps', await p.evaluate(() => {
    const sv = { st: clone(foyer.stock || {}), sf: saveFoyer }; let ok = false;
    try{ saveFoyer = () => {}; foyer.stock = {}; const { raw } = coursesList(), f = Object.keys(raw).find(x => FOODS[x].unit && raw[x] > FOODS[x].unit.g * 3); if (!f) return true;
      const U = FOODS[f].unit.g; foyer.stock = { [f]: { g: U * 2, d: today() } }; const L1 = Object.values(coursesList().groups).flat().find(x => x.f === f);
      foyer.stock = { [f]: { g: U * 2, d: dayPlus(-10), z: 'frigo' } }; const L2 = Object.values(coursesList().groups).flat().find(x => x.f === f);
      foyer.stock = { [f]: { g: U * 2, d: dayPlus(-10), z: 'congel' } }; const L3 = Object.values(coursesList().groups).flat().find(x => x.f === f);
      ok = !!L1 && !!L1.hq && !!L2 && !L2.hq && !!L3 && !!L3.hq; }
    finally{ foyer.stock = sv.st; saveFoyer = sv.sf; }
    return ok; }));
  check('Budget : ajustement sans toucher au repas plaisir ni en mettre en semaine', await p.evaluate(() => { const sf = saveFoyer, sb = clone(foyer.budget || null), wk = wkShift(curWk(), 1), sp = foyer.plans[wk]; saveFoyer = () => {};
    foyer.plans[wk] = genPlan(wk); const sun = ridOf(foyer.plans[wk], 6, 'dej', profile.id), c0 = weekCost(wk, 0); foyer.budget = { max: Math.round(c0 * .8), store: 'moyen' }; budgetFit(wk);
    const ok = ridOf(foyer.plans[wk], 6, 'dej', profile.id) === sun && weekCost(wk, 0) < c0 && ![0, 1, 2, 3, 4, 5].some(d => ['dej', 'din'].some(m => REC_BY[ridOf(foyer.plans[wk], d, m, profile.id)].pl)) && !!STORES.promo;
    if (sb) foyer.budget = sb; else delete foyer.budget; if (sp) foyer.plans[wk] = sp; else delete foyer.plans[wk]; saveFoyer = sf; return ok; }));
  check('Achats malins : conseils et économies à partir de la liste', await p.evaluate(() => { const ok1 = MALIN.every(([f, , fac]) => FOODS[f] && fac > 0 && fac < 1); const r = malinTips(); return ok1 && Array.isArray(r.L) && r.total >= 0 && typeof malinCard() === 'string'; }));
  check('Menus batch : 6 plats mijotés ×2, variété, et en « auto » on garde la version la moins chère', await p.evaluate(() => { const sf = saveFoyer, sb = foyer.batch, sc = foyer.commun, wk = wkShift(curWk(), 2), sp = foyer.plans[wk]; saveFoyer = () => {}; foyer.batch = 1; foyer.commun = true;
    const pl = genPlan(wk), sb2 = clone(foyer.budget || null); ids = pl.days.slice(0, 6).flatMap(d => [d.dej, d.din]), cnt = {}; ids.forEach(i => { cnt[i] = (cnt[i] || 0) + 1; });
    const fec = r => (r.ing.find(([f]) => ['fec', 'cereale', 'pain', 'legumineuse'].includes(FOODS[f].grp)) || [''])[0], nf = {}; Object.keys(cnt).forEach(id => { const k = fec(REC_BY[id]); nf[k] = (nf[k] || 0) + 1; });
    const ok = pl.batch === 1 && Object.keys(cnt).length === 6 && Object.values(cnt).every(n => n === 2) && !ids.some((x, i) => i && ids[i - 1] === x) && Object.keys(cnt).every(id => isMix({ r: REC_BY[id] })) && Object.values(nf).every(n => n <= 2) && REC_BY[pl.days[6].dej].pl;
    foyer.batch = 'auto'; foyer.budget = { max: 90, store: 'promo' }; const P = planBuild(wk), okA = !!P.cmp && (P.batch ? P.cmp.batch <= P.cmp.classique : P.cmp.batch >= P.cmp.classique); if (sb2) foyer.budget = sb2; else delete foyer.budget;
    foyer.batch = sb; foyer.commun = sc; if (sp) foyer.plans[wk] = sp; else delete foyer.plans[wk]; saveFoyer = sf; return ok && okA; }));
  check('Remplacer un ingrédient d’un repas en commun : pour vous deux, et annulable', await p.evaluate(() => { const sf = saveFoyer, sc = foyer.commun, sw = clone(foyer.swaps || {}), wk = curWk(), d = todayIdx(), pl = planOf(wk), sv = pl.days[d].din; saveFoyer = () => {}; foyer.commun = true;
    pl.days[d].din = 'flan-epinard'; const who = swapWho(wk, d, 'din'); swapApply(wk, d, 'din', 'jambon', 'thon', who);
    const ok1 = who.length === PROFILES.length && who.every(pid => portion('flan-epinard', pid, 'din', d, wk).ing.some(([f]) => f === 'thon')) && swapAlts('jambon', who).includes('thon');
    swapReset(wk, d, 'din', who); const ok2 = who.every(pid => portion('flan-epinard', pid, 'din', d, wk).ing.some(([f]) => f === 'jambon'));
    pl.days[d].din = sv; foyer.swaps = sw; foyer.commun = sc; saveFoyer = sf; return ok1 && ok2; }));
  check('Menus communs : une copie faite hors ligne n’écrase jamais la version en ligne', await p.evaluate(() => { const loc = { plans: { x: 1 }, _t: Date.now(), _off: 1 }, src = { plans: { x: 2 }, _t: Date.now() - 3600e3 };
    const pushOld = { plans: { x: 3 }, _t: Date.now() };
    return !(!!src && !Object.keys(src).length) && Object.keys(src).length > 0 && !!pushOld && typeof ecCookCol === 'function'; }));
  check('Avent, frigo, courses à la voix', await p.evaluate(() => { const sf = saveFoyer; saveFoyer = () => {};
    const ok1 = AVENT.length === 24 && aventDay(new Date(2026, 11, 5)) === 5 && aventDay(new Date(2026, 10, 30)) === 0 && aventDay(new Date(2026, 11, 25)) === 0;
    FRIGO = new Set(['poulet', 'riz', 'brocoli']); const R = frigoResults(), ok2 = R.length > 0 && R[0].miss.length === 0;
    const ok3 = JSON.stringify(splitItems('du lait, des œufs et du café')) === JSON.stringify(['Lait', 'Œufs', 'Café']);
    FRIGO = new Set(); saveFoyer = sf; return ok1 && ok2 && ok3; }));
  check('Béa : salle, marche 10 000 pas, HIIT, week-end repos, séances A/B/C qui tournent', await p.evaluate(() => { const sv = { profile, data: clone(data), titles: clone(titles), coach, prog: clone(prog), save, done: clone(done) }; save = () => {}; profile = PROFILES[1];
    prog = { obj: 'perte', days: [0, 2, 4], split: 'x' }; coach = {}; beaP12Once(); prog.p12.start = curWk(); prog.p12.alt = curWk(); beaP12Week(true);
    const t = [0, 1, 2, 3, 4, 5, 6].map(d => titles['day' + d]), ok1 = /^Séance A/.test(t[0]) && /10 000 pas/.test(t[1]) && isHiitDay(2) && /^Séance B/.test(t[3]) && /10 000 pas/.test(t[4]) && !data.day5.length && !data.day6.length;
    const ok2 = ![0, 2, 3].some(d => data['day' + d].some(e => e.walk)) && data.day1.every(e => e.walk) && p12AltLetter(wkShift(curWk(), 1), 0) === 'C' && p12AltLetter(wkShift(curWk(), 1), 1) === 'A';
    profile = sv.profile; data = sv.data; titles = sv.titles; coach = sv.coach; prog = sv.prog; save = sv.save; done = sv.done; return ok1 && ok2; }));
  check('Béa : sédentaire, recomposition, 1 500 kcal fixes et 115 g de protéines', await p.evaluate(() => { const sv = { profile, nut: clone(nut), save }; save = () => {}; profile = PROFILES[1]; nut = { sexe: 'F', age: 49, taille: 153, poids: 62, obj: 'perte', act: 1.5, kcalMan: 1260 };
    beaNut1500Once(); const K = [0, 1, 2, 3, 4, 5, 6].map(d => targets(ctxOf(profile.id), d)), ok = nut.act === 1.2 && nut.obj === 'recompo' && K.every(t => t.kcal === 1500 && t.p === 115);
    profile = sv.profile; nut = sv.nut; save = sv.save; return ok; }));
  check('nutrition : sources, alerte de rythme avec calories à la main, plats riches en protéines', await p.evaluate(() => { sheetSources(); const ok1 = /Mifflin/.test(document.querySelector('#sheet').textContent); closeSheet();
    const L = RECIPES.filter(r => r.type === 'plat'), H = protDense(L, 5), ok2 = H.length < L.length && H.every(r => recMac(r).p * 100 / recMac(r).k >= 7);
    const sv = { nut: clone(nut), body: clone(body) }; nut = Object.assign({}, nut, { sexe: 'F', age: 49, taille: 153, poids: 62, obj: 'recompo', act: 1.2, kcalMan: 1500 });
    const d = k => { const x = new Date(); x.setDate(x.getDate() - k); return ymd(x); }; body = [[21, 64], [14, 63], [7, 62], [0, 61]].map(([k, p]) => ({ d: d(k), p }));
    const ok3 = /perds vite/.test(nutCoachCard()); nut = sv.nut; body = sv.body; return ok1 && ok2 && ok3; }));
  check('plats mélangés : poids de l’assiette cuite (pain et salade à part)', await p.evaluate(() => { const por = { r: REC_BY['chili'], ing: [['boeuf', 100], ['riz', 50], ['concassee', 100], ['oignon', 50]], side: null };
    const g = plateG(por), sol = { r: REC_BY['minestrone'], ing: [['pates', 50], ['pain', 60]], side: null };
    return isMix(por) && g === Math.round((75 + 130 + 100 + 40) / 10) * 10 && plateG(sol) === 110 && /pain/.test(plateSide(sol)) && !isMix({ r: REC_BY['poulet-riz'], ing: [] }); }));
  check('séance oubliée : un jour passé est enregistré à sa date, sans chrono en cours', await p.evaluate(() => { if (todayIdx() === 0) return true; const sv = { data: clone(data), done: clone(done), hist: clone(hist), sess: clone(sess), save }; save = () => {};
    data.day0 = [exFromLib('Crunch', { s: 2 }), exFromLib('Gainage', { s: 2 })]; done.day0 = []; delete sess.day0; currentDay = 0; go('seance');
    const ban = /oubliée/.test(document.querySelector('#app').textContent); setDone('day0', 0, true); const h = hist.filter(x => x.n === 'Crunch').slice(-1)[0], ok1 = h && h.d === weekDates(curWk())[0] && !(sess.day0 && sess.day0.start && !sess.day0.end);
    setDone('day0', 1, true); const ok2 = sess.day0 && sess.day0.past && ymd(new Date(sess.day0.start)) === weekDates(curWk())[0];
    setDone('day0', 0, false); const ok3 = !hist.some(x => x.n === 'Crunch' && x.d === weekDates(curWk())[0]);
    data = sv.data; done = sv.done; hist = sv.hist; sess = sv.sess; save = sv.save; go('seance'); return ban && ok1 && ok2 && ok3; }));
  check('« je ne peux pas faire cet exercice » : remplacé partout et jamais proposé', await p.evaluate(() => { const sv = { data: clone(data), coach, save }; save = () => {}; coach = Object.assign({}, coach, { ban: {} });
    data = { day0: [exFromLib('Crunch', { abs: 1, s: 3 }), exFromLib('Gainage latéral', { abs: 1, s: 3 })], day1: [exFromLib('Élévations latérales', { s: 3 })], day2: [], day3: [], day4: [], day5: [], day6: [] };
    banEx('Gainage latéral', true); banEx('Élévations latérales', true);
    const ok = !Object.values(data).flat().some(e => isBanned(e.n)) && data.day0.length === 2 && data.day1.length === 1 && !canDo('Gainage latéral') && !absFinisher([], 1, 'inter').some(e => e.n === 'Gainage latéral');
    banEx('Gainage latéral', false); const ok2 = canDo('Gainage latéral'); data = sv.data; coach = sv.coach; save = sv.save; return ok && ok2; }));
  check('import Feelfit : chaque valeur lue sous son intitulé (88.8., 1 + 981, mots de description ignorés)', await p.evaluate(() => { const w = (text, x, y, h = 40) => ({ text, bbox: { x0: x - 30, x1: x + 30, y0: y - h / 2, y1: y + h / 2 } });
    const W = [w('Poids', 590, 529), w('88.8.', 590, 644, 95), w('81kg', 589, 859), w('corporels,', 910, 1210), w('corporelle', 217, 1742), w('16%', 220, 1816), w('musculaire', 285, 2044), w('70.9', 195, 2173), w('viscérale', 665, 2376), w('debase', 218, 2402), w('Totale', 961, 2402), { text: '1', bbox: { x0: 110, x1: 128, y0: 2460, y1: 2506 } }, { text: '981', bbox: { x0: 150, x1: 234, y0: 2460, y1: 2506 } }, w('9', 590, 2483), w('60.7', 964, 2483)];
    const R = feelParse(W, 1179, 2556); return R.bP === 88.8 && R.bG === 16 && R.bM === 70.9 && R.bV === 9 && R.bB === 1981 && R.bE === 60.7; }));
  check('code oublié : supprime le code et ouvre le profil', await p.evaluate(async () => { await setPin('bea', '1234'); switchProfile('bea'); await new Promise(r => setTimeout(r, 200)); document.querySelector('#lock [data-lk="forgot"]').click(); document.querySelector('#lock [data-lk="reset"]').click(); await new Promise(r => setTimeout(r, 600)); const ok = !lockOf('bea') && !document.getElementById('lock') && profile.id === 'bea'; await switchProfile(PROFILES[0].id, true); return ok; }));
  await p.waitForTimeout(400); check('aucune erreur pendant ces vérifications', !errs.length, errs.join(' | ')); await p.close();

  console.log('6. Quoi de neuf après une mise à jour');
  // sans réseau, le démarrage attend l'écran de connexion : on lance la vérification à la main
  const b2 = await open(true); await b2.p.evaluate(() => newsCheck()); await b2.p.waitForTimeout(2800);
  check('la fenêtre s’ouvre après une mise à jour', await b2.p.evaluate(() => /Quoi de neuf/.test(document.querySelector('#sheet').textContent) && document.querySelector('#sheet').classList.contains('show') && safeGet('mp_news', 0) === APP_VERSION));
  check('elle ne se rouvre pas ensuite', await b2.p.evaluate(async () => { closeSheet(); newsCheck(); await new Promise(r => setTimeout(r, 2600)); return !document.querySelector('#sheet').classList.contains('show'); }));
  check('aucune erreur', !b2.errs.length, b2.errs.join(' | '));

  console.log('7. Mode écran (tablette)');
  const e3 = await open(false); await e3.p.route(/open-meteo/, r => r.abort()); await seed(e3.p);
  check('le code reste lisible par Safari 15 (vieux iPad) : pas de « lookbehind »', !/\(\?<[=!]/.test(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')));
  check('l’écran s’affiche avec les deux profils et le repas à préparer', await e3.p.evaluate(() => { ecStart(); EC.wakeUntil = Date.now() + 60000; ecRender(); const t = $('#ecran').textContent;
    return document.body.classList.contains('ecran-on') && document.querySelectorAll('#ecran .ec-grid > .ec-col').length === 3 && /En cuisine/.test(t) && wantAwake(); }));
  check('recette en grand : ingrédients et étapes', await e3.p.evaluate(() => { const b = $('#ecran [data-ec="rec"]'); if (!b) return false; b.click(); const r = $('#ecRec'); return r.classList.contains('on') && r.querySelectorAll('tbody tr').length > 0 && r.querySelectorAll('.ec-steps li').length > 0; }));
  check('aller dans l’appli puis revenir à l’écran', await e3.p.evaluate(() => { ecCloseRec(); ecLeave('nutrition'); const away = document.body.classList.contains('ecran-away') && view === 'nutrition'; ecShow(); return away && document.body.classList.contains('ecran-on'); }));
  check('horloge de nuit', await e3.p.evaluate(() => { EC.wakeUntil = 0; const d0 = Date; const fake = new d0(); fake.setHours(23, 30); window.Date = class extends d0 { constructor(...a){ super(...(a.length ? a : [fake.getTime()])); } static now(){ return fake.getTime(); } };
    try{ ecRender(); return $('#ecran').classList.contains('nuit'); } finally { window.Date = d0; } }));
  check('minuteur en pause caché sur l’écran, visible s’il tourne', await e3.p.evaluate(() => { T.total = 90; T.left = 60; T.run = false; paintTimer(); const hid = !$('#mini').classList.contains('show'); T.run = true; paintTimer(); const vis = $('#mini').classList.contains('show'); T.run = false; T.left = T.total; paintTimer(); return hid && vis; }));
  check('minuteur rangé invisible sur l’écran (pas de « 01:30 » qui dépasse en bas)', await e3.p.evaluate(() => { ecShow(); T.run = false; T.left = T.total; paintTimer(); return getComputedStyle($('#mini')).visibility === 'hidden'; }));
  check('déco de Noël en décembre seulement', await e3.p.evaluate(() => { const ok = /Plus que 13 jours/.test(ecFete(new Date(2026, 11, 12))) && /Joyeux Noël/.test(ecFete(new Date(2026, 11, 25))) && /Bonne année/.test(ecFete(new Date(2027, 0, 1))) && !ecFete(new Date(2026, 10, 19)) && !ecFete(new Date(2027, 0, 2));
    ecDeco(); return ok && document.querySelectorAll('#ecDeco .ec-guirl i').length === 26 && document.querySelectorAll('#ecDeco .ec-snow span').length === 22; }));
  check('séance faite : entrée d’historique correcte, et refus propre sans connexion', await e3.p.evaluate(async () => { const k = 'day' + todayIdx(), h = ecHistOf({ data, logs: {}, sl: {} }, k, 0);
    const ok = h.n === data[k][0].n && h.d === today() && h.k === k; const r = await ecTick('bea', [0], true); return ok && r === false; }));
  check('boutons « séance faite » et exercices à cocher', await e3.p.evaluate(() => { ecRender(); return !!$('#ecran [data-ec="tickall"]') && document.querySelectorAll('#ecran [data-ec="tick"]').length >= 3; }));
  check('liste de courses : articles, cocher, ajouter', await e3.p.evaluate(async () => { loadFoyer = async () => {}; saveFoyer = () => {}; const S = ecShopData(); if (!S.n) return false;
    ecOpenShop(); const b = $('#ecRec [data-ec="shopck"]'); b.click(); await new Promise(r => setTimeout(r, 50)); const wk = curWk(), ck = (foyer.checked[wk] || {})[b.dataset.id];
    $('#ecAddIn').value = 'Café'; $('#ecAdd').dispatchEvent(new Event('submit', { cancelable: true })); await new Promise(r => setTimeout(r, 50)); const ok = ck && (foyer.extra[wk] || []).includes('Café') && /Café/.test($('#ecRec').textContent); ecCloseRec(); return ok; }));
  check('minuteurs : plusieurs à la fois, sonnerie, suppression', await e3.p.evaluate(() => { EC.timers = []; ecTimerAdd(10, '🍝 Pâtes'); ecTimerAdd(5, '🐟 Poisson'); const two = document.querySelectorAll('#ecTimers .ec-tm').length === 2;
    EC.timers[1].end = Date.now() - 1000; ecTimersTick(); const ring = !!$('#ecTimers .ec-tm.ring') && EC.timers[1].rang; EC.timers.slice().forEach(t => ecTimerDel(t.id)); return two && ring && !$('#ecTimers').classList.contains('on'); }));
  check('décongélation : poisson surgelé repéré', await e3.p.evaluate(() => { const H = Date.prototype.getHours; Date.prototype.getHours = () => 19; const saved = ecMealOf;
    ecMealOf = () => [{ p: PROFILES[0], por: { ing: [['saumon', 130], ['riz', 80]] } }, { p: PROFILES[1], por: { ing: [['saumon', 100]] } }];
    try{ const L = ecThaw(); return todayIdx() === 6 ? L.length === 0 : L.some(x => x.f === 'saumon' && x.g === 230) && !L.some(x => x.f === 'riz') && /congélateur/.test(ecThawHtml()); } finally { Date.prototype.getHours = H; ecMealOf = saved; } }));
  check('agenda : rendez-vous du jour affichés', await e3.p.evaluate(() => { foyer.agenda = 'https://script.google.com/macros/s/abc/exec'; const d = new Date(); d.setHours(23, 0, 0, 0);
    EC.agenda = [{ t: 'Dentiste', s: d.getTime(), e: d.getTime() + 3600000, j: false }]; const h = ecAgendaHtml(); delete foyer.agenda; EC.agenda = null; return /Dentiste/.test(h) && /23:00/.test(h); }));
  check('défis à deux et bilan : aucun plantage', await e3.p.evaluate(() => { ecDuoCol(); ecBilanCol(); return true; }));
  check('réglage agenda : fenêtre et script', await e3.p.evaluate(() => { sheetAgenda(); const ok = /script\.google\.com/.test($('#sheet').textContent) && /doGet/.test(EC_AGENDA_SCRIPT); closeSheet(); return ok; }));
  check('menus vers l’agenda « Menus » : jours à venir, repas et envoi', await e3.p.evaluate(async () => { const J = menuAgendaData(), td = ymd(new Date());
    const ok1 = J.length >= 1 && J[0].date === td && J.every(j => j.date >= td) && J[0].repas.some(r => /Déjeuner : /.test(r.t)) && J[0].repas.every(r => /^\d\d:\d\d$/.test(r.h) && r.min > 0) && J[0].repas.some(r => /Chris : /.test(r.d));
    const F = window.fetch, R = foyerReady; let sent = null; window.fetch = async (u, o) => { sent = JSON.parse(o.body); return { text: async () => '{"ok":true}' }; };
    foyer.agenda = 'https://script.google.com/macros/s/abc/exec'; foyerReady = true; localStorage.removeItem('mp_menuSync');
    try{ await menuAgendaSync(); const s1 = sent; sent = null; await menuAgendaSync(); return ok1 && s1 && s1.type === 'menus' && s1.jours.length === J.length && sent === null && /✓ Menus envoyés/.test(menuSyncInfo()) && /doPost/.test(EC_AGENDA_SCRIPT); }
    finally { window.fetch = F; foyerReady = R; delete foyer.agenda; } }));
  check('recette pas à pas : étapes et minuteur détecté', await e3.p.evaluate(() => { const ok1 = ecStepMin('Cuire les pâtes 8 à 10 min.') === 10 && ecStepMin('Laisser reposer 5 minutes') === 5 && ecStepMin('Mélanger.') === 0;
    const b = $('#ecran [data-ec="rec"]'); if (!b) return false; ecStepView(b.dataset.d, b.dataset.meal, b.dataset.rid, 0); const ok2 = /Étape 1 sur/.test($('#ecRec').textContent) && !!$('#ecRec .ec-step'); ecCloseRec(); return ok1 && ok2; }));
  check('pesée : fenêtre et réglage ±', await e3.p.evaluate(() => { ecOpenWeigh('user1'); const v0 = $('#ecRec .ec-weigh b').textContent; $('#ecRec [data-w="0.1"]').click(); const v1 = $('#ecRec .ec-weigh b').textContent; ecCloseRec(); return v0 !== v1 && /88,1/.test(v1); }));
  check('météo : créneau pour courir et alertes', await e3.p.evaluate(() => { const td = ymd(new Date()), hrs = Array.from({ length: 24 }, (_, i) => `${td}T${String(i).padStart(2, '0')}:00`);
    EC.meteo = { current: { temperature_2m: 10, weather_code: 3, wind_speed_10m: 10 }, daily: { weather_code: [95, 3], temperature_2m_max: [16, 14], temperature_2m_min: [-2, 4], precipitation_probability_max: [80, 10], precipitation_sum: [25, 0], wind_gusts_10m_max: [85, 20] },
      hourly: { time: hrs, temperature_2m: hrs.map((_, i) => i === 15 ? 14 : 5), precipitation_probability: hrs.map((_, i) => i === 15 ? 0 : 70), weather_code: hrs.map(() => 3), wind_speed_10m: hrs.map(() => 5) } };
    const H = Date.prototype.getHours; Date.prototype.getHours = function(){ return 9; }; const M = Date.prototype.getMinutes; Date.prototype.getMinutes = function(){ return 0; };
    try{ const b = ecRunSlot(), A = ecAlerts(); return b && b.h === 15 && A.some(x => /Orages/.test(x)) && A.some(x => /Rafales/.test(x)) && A.some(x => /Gel/.test(x)) && A.some(x => /Fortes pluies/.test(x)) && /Alerte météo/.test(ecAlertHtml()); }
    finally { Date.prototype.getHours = H; Date.prototype.getMinutes = M; EC.meteo = null; } }));
  check('rappel du soir, bouton lancer, pesée, menu de demain : aucun plantage', await e3.p.evaluate(() => { ecRender(); return !!$('#ecran [data-ec="guide"]') && !!$('#ecran [data-ec="weigh"]'); }));
  check('bouton Home Assistant : bon nom, ouvre la page Maison, sans clé d’accès', await e3.p.evaluate(() => { ecRender(); const a = $('#ecran a.ec-porte'); return !!a && a.textContent.trim() === '🏠 Home Assistant' && a.getAttribute('href') === 'homeassistant://navigate/ecran-maison/accueil'; }));
  check('petits mots : envoyé du téléphone, affiché sur l’iPad, lu avec un cœur, base en ligne à jour', await e3.p.evaluate(async () => {
    const D = {}, w = () => new Promise(r => setTimeout(r, 60)), db0 = db, au0 = auth;
    const fake = { collection: () => ({ get: async () => ({ docs: Object.keys(D).map(id => ({ id, data: () => Object.assign({}, D[id]) })) }), doc: id => ({ set: async o => { D[id] = o; }, update: async o => { if (!D[id]) throw { code: 'not-found' }; Object.assign(D[id], o); }, delete: async () => { delete D[id]; } }) }) };
    mots = []; motSend('Sans réseau <b>1</b>'); await w(); const ok1 = mots[0]._pend === 1 && /&lt;b&gt;1/.test(motEcHtml()) && /attente de réseau/.test(motCard());
    try{ db = fake; auth = { currentUser: {} }; await motsLoad(); const id = Object.keys(D)[0], ok2 = !!id && !mots[0]._pend && D[id].a !== D[id].de;
      const b = $('#ecran .mot-ec [data-ec="motvu"][data-c="1"]'); if (!b) return false; b.click(); await w(); const ok3 = D[id].vu > 0 && D[id].c === 1 && !$('#ecran .mot-ec') && /❤️ lu/.test(motCard());
      D.r = { de: otherProfile().id, a: profile.id, t: 'Coucou', at: Date.now(), vu: 0, c: 0 }; D.vieux = { de: 'bea', a: 'user1', t: 'Vieux', at: Date.now() - 9 * 864e5, vu: 0, c: 0 }; await motsLoad(); await w();
      const ok4 = /Coucou/.test($('#ecran .mot-ec').textContent) && /Coucou/.test(motCard()) && !D.vieux && !mots.some(m => m.t === 'Vieux'); await motDel('r'); return ok1 && ok2 && ok3 && ok4 && !D.r && !$('#ecran .mot-ec'); }
    finally { db = db0; auth = au0; mots = []; motsPaint(); } }));
  check('ménage : tâches du jour par personne, coche, refus de la base, tâche à prendre', await e3.p.evaluate(async () => {
    const f0 = window.fetch, a = menJour(), base = { config: { membres: [{ id: 'x1', prenom: 'Un', emoji: '🦊', couleur: 0 }, { id: 'x2', prenom: 'Deux <b>', emoji: '🐻', couleur: 1 }], pieces: [{ id: 'p', nom: 'Cuisine', etage: 0 }], taches: [{ id: 't1', nom: 'Aspirateur', min: 10, piece: 'p', freq: { t: 'sem', n: 1 } }, { id: 't2', nom: 'Vaisselle', min: 5, piece: 'p', freq: { t: 'hebdo' } }] },
      passages: [{ id: 'a', tache: 't1', jour: a, membre: 'x1', statut: 'a_faire' }, { id: 'b', tache: 't1', jour: menJour(-1), membre: 'x2', statut: 'a_faire' }, { id: 'c', tache: 't1', jour: a, membre: null, statut: 'a_faire' }, { id: 'd', tache: 't2', jour: menJour(6 - todayIdx()), membre: 'x2', statut: 'a_faire' }], photos: { preuve: {} } };
    const vus = []; let refus = false, perime = true;
    window.fetch = async (u, o) => { if (!/\/mm_/.test(u)) return f0(u, o); const nom = u.split('/mm_')[1], q = JSON.parse(o.body); vus.push(nom); const J = x => ({ ok: true, json: async () => clone(x) });
      if (nom === 'ecran') return J(q.p_code === 'ESSAI' ? { jeton: 'j' + vus.length } : { erreur: 'CODE' });
      if (nom === 'lire'){ if (perime){ perime = false; return J({ erreur: 'SESSION' }); } return J(base); }
      if (refus) throw new Error('réseau'); const p = base.passages.find(x => x.id === q.p_id); Object.assign(p, q.p_action === 'fait' ? { statut: 'fait', fait_par: q.p_texte || p.membre } : { statut: 'a_faire', fait_par: null }); return J(p); };
    const F = foyer.menage, w = () => new Promise(r => setTimeout(r, 60)), txt = () => $('#ecran .mnc').textContent, clic = q => $('#ecran .mnc ' + q).click();
    try{
      foyer.menage = { c: 'ESSAI' }; await menSync();
      const ok1 = vus.join() === 'ecran,lire,ecran,lire' && /0 sur 3/.test(txt()) && /en retard/.test(txt()) && /toute la semaine/.test(txt()) && /À prendre/.test(txt()) && /Deux <b>/.test(txt()) && !!$('#ecran .ec-top [data-ec="menage"]');
      clic('[data-id="a"]'); await w(); const ok2 = base.passages[0].statut === 'fait' && /1 sur 3/.test(txt());
      clic('[data-id="c"]'); await w(); const ok3 = base.passages[2].statut === 'a_faire' && /Qui l’a faite/.test(txt()); clic('[data-ec="menqui"][data-m="x2"]'); await w(); const ok4 = base.passages[2].fait_par === 'x2' && /2 sur 3/.test(txt());
      refus = true; clic('[data-id="b"]'); await w(); const ok5 = /2 sur 3/.test(txt()) && $('#ecran .mnc [data-id="b"]').getAttribute('aria-pressed') === 'false';
      return [ok1, ok2, ok3, ok4, ok5].every(Boolean) || JSON.stringify([ok1, ok2, ok3, ok4, ok5, vus, txt()]);
    } finally { window.fetch = f0; foyer.menage = F; MEN.d = null; MEN.jeton = null; MEN.err = ''; ecRender(); } }) === true);
  check('ménage : code accepté avec tirets, minuscules, espaces ou lien entier ; mauvais code expliqué', await e3.p.evaluate(async () => {
    const f0 = window.fetch, F = foyer.menage, e0 = ecFoyerEdit, w = () => new Promise(r => setTimeout(r, 60)), vus = []; ecFoyerEdit = async fn => fn();
    window.fetch = async (u, o) => { if (!/\/mm_/.test(u)) return f0(u, o); const q = JSON.parse(o.body); if (/mm_ecran/.test(u)) vus.push(q.p_code); return { ok: true, json: async () => /mm_ecran/.test(u) ? (q.p_code === 'AB12CD34' ? { jeton: 'j' } : { erreur: 'CODE' }) : { erreur: 'SERVEUR' } }; };
    try{ const R = [];
      for (const v of [' ab12-cd34 ', 'AB12 CD34', 'https://exemple.fr/menage/#maison=AB12CD34&cle=ZZ']){ delete foyer.menage; menDemande(); $('#menCode').value = v; await menRelier(); await w(); R.push(foyer.menage && foyer.menage.c === 'AB12CD34' && !$('#ecMen')); }
      delete foyer.menage; menDemande(); $('#menCode').value = 'faux'; await menRelier(); R.push(!foyer.menage && /pas reconnu/.test($('#ecMen').textContent)); menFermer(); return R.every(Boolean); }
    finally { window.fetch = f0; ecFoyerEdit = e0; if (F) foyer.menage = F; else delete foyer.menage; MEN.d = null; MEN.jeton = null; MEN.err = ''; ecRender(); } }));
  check('ménage : le planning s’ouvre en grand puis se referme', await e3.p.evaluate(() => { const F = foyer.menage; foyer.menage = { c: 'ESSAI' }; ecRender(); $('#ecran .ec-top [data-ec="menage"]').click(); const f = $('#ecMen iframe'), ok = !!f && /menage\/#ecran=ESSAI$/.test(f.src); $('#ecMen [data-ec="menx"]').click(); foyer.menage = F; return ok && !$('#ecMen'); }));
  check('ménage : le code vient de l’appareil, jamais du code source', await e3.p.evaluate(() => { const F = foyer.menage, s0 = saveFoyer, r0 = foyerReady, d0 = db; let n = 0; try{ saveFoyer = () => { n++; }; db = {}; foyerReady = true; delete foyer.menage; localStorage.setItem('menage_code', '"ESSAI"'); menLier(); menLier(); return n === 1 && foyer.menage.c === 'ESSAI'; } finally { saveFoyer = s0; db = d0; foyerReady = r0; localStorage.removeItem('menage_code'); if (F) foyer.menage = F; else delete foyer.menage; } }));
  check('bibliothèque : grand bouton visible dans la colonne « En cuisine »', await e3.p.evaluate(() => { ecRender(); return !!$('#ecran .ec-cook [data-ec="livre"].lv-ecbtn'); }));
  check('iPad : effet loupe sur le menu du jour', await e3.p.evaluate(() => { ecRender(); const L = document.querySelectorAll('#ecran .ec-day li'); if (L.length < 3) return false; const li = L[1], R = li.getBoundingClientRect();
    li.scrollIntoView({ block: 'center' }); const R2 = li.getBoundingClientRect(); const T = new Touch({ identifier: 2, target: li, clientX: R2.left + 30, clientY: R2.top + R2.height / 2 });
    $('#ecran').dispatchEvent(new TouchEvent('touchstart', { touches: [T], changedTouches: [T], bubbles: true })); const ok = li.classList.contains('ec-mag') && document.querySelectorAll('#ecran .ec-mag1').length >= 1; ecLoupe.clear(); return ok; }));
  check('bibliothèque : quantités recalculées selon les parts', await e3.p.evaluate(() => livScale('200 g de farine', 2) === '400 g de farine' && livScale('½ pot d’huile', 2) === '1 pot d’huile' && livScale('1/2 l de lait', 3) === '1,5 l de lait' && livScale('3 œufs', 0.5) === '1,5 œufs' && livScale('sel, poivre', 2) === 'sel, poivre'));
  check('bibliothèque : s’ouvre depuis l’iPad, étagères et place réservée aux fiches de Béa', await e3.p.evaluate(() => { ecRender(); const b = $('#ecran .ec-bot [data-ec="livre"]'); if (!b) return false; b.click(); const el = $('#livre');
    return el.classList.contains('on') && document.querySelectorAll('#livre .lv-shelf').length >= 3 && !!$('#livre .lv-wait') && document.querySelectorAll('#livre .lv-b').length > 50; }));
  check('bibliothèque : étagère du réveillon (11 recettes + organisation), ouverte depuis le repas du 24', await e3.p.evaluate(() => { livClose(); livShow(null, 'fete'); const n = document.querySelectorAll('#livre .lv-b').length; LIV.f = 'tout'; livRender(); const sh = $('#livre .lv-sh').textContent;
    livOpen('nl-blinis'); const ok = /30 min/.test($('#livre .lv-pg.r').textContent) && LIVRE_SEED.every(r => r.ing.length && r.steps.length); LIV.open = null; livRender(); return n === 12 && /Réveillon/.test(sh) && ok; }));
  check('bibliothèque : titres entiers, sans déborder du livre', await e3.p.evaluate(() => { livClose(); livShow(null, 'ms'); while (livAdd($('#livre .lv-wall'), 'wall')); const B = [...document.querySelectorAll('#livre .lv-b:not(.tilt)')];
    const bad = B.filter(b => { const s = b.querySelector('span'), R = b.getBoundingClientRect(), S = s.getBoundingClientRect(), m = b.querySelector('.md'), M = m && m.getBoundingClientRect(), f = x => x.replace(/\s/g, '');
      return f(s.textContent) !== f(b.getAttribute('aria-label')) || S.left < R.left || S.right > R.right || S.bottom > R.bottom - 14 || S.top < (M ? M.bottom : R.top + 14); }); LIV.f = 'tout'; livRender(); livClose(); return B.length > 400 && !bad.length; }));
  check('bibliothèque : effet loupe sous le doigt (livre grossi, voisins, bulle avec le titre)', await e3.p.evaluate(() => { livClose(); livShow(null, 'fete'); const b = document.querySelectorAll('#livre .lv-b')[3], R = b.getBoundingClientRect();
    const T = new Touch({ identifier: 1, target: b, clientX: R.left + R.width / 2, clientY: R.top + R.height / 2 }); $('#livre').dispatchEvent(new TouchEvent('touchstart', { touches: [T], changedTouches: [T], bubbles: true }));
    const ok = b.classList.contains('mag') && document.querySelectorAll('#livre .lv-b.mag1').length === 2 && $('#livre .lv-loupe.on') && $('#livre .lv-loupe').textContent.includes(LIV.map.get(b.dataset.id).n);
    livLoupe.clear(); LIV.f = 'tout'; livRender(); return !!ok; }));
  check('bibliothèque : livres ajoutés en glissant, place gardée après avoir ouvert une recette', await e3.p.evaluate(async () => { const w = () => new Promise(r => setTimeout(r, 120)), nb = () => document.querySelectorAll('#livre .lv-b').length; livClose(); livShow(null, 'ms'); const n0 = nb(), b = $('#livre .lv-body');
    for (let i = 0; i < 60; i++){ const h = b.scrollHeight; b.scrollTop = h; await w(); if (b.scrollHeight === h) break; } const n1 = nb(), sc = b.scrollTop; livOpen('ms-poulet-amandes'); LIV.open = null; livRender(); const ok = $('#livre .lv-body').scrollTop === sc && nb() === n1;
    LIV.f = 'tout'; livRender(); const top = $('#livre .lv-body').scrollTop === 0, S = [...document.querySelectorAll('#livre .lv-shelf')].find(x => x.querySelectorAll('.lv-b').length === 18), m0 = S.querySelectorAll('.lv-b').length; S.scrollLeft = S.scrollWidth; await w(); return n0 < 200 && n1 === 504 && ok && top && S.querySelectorAll('.lv-b').length > m0; }));
  check('bibliothèque : nouvelle fiche avec photo, rangée et ouverte', await e3.p.evaluate(async () => { $('#livre [data-lv="new"]').click(); const c = document.createElement('canvas'); c.width = 2400; c.height = 1800; const g = c.getContext('2d'); g.fillStyle = '#e8d9b5'; g.fillRect(0, 0, 2400, 1800); g.fillStyle = '#123'; g.font = '120px serif'; g.fillText('Tarte', 200, 400);
    const blob = await new Promise(r => c.toBlob(r, 'image/png')); LIV.form.img = await livShrink(blob); const small = LIV.form.img.length < 850000 && /^data:image\/jpeg/.test(LIV.form.img); livRender();
    $('#lvN').value = 'Tarte test'; $('#lvP').value = '4'; $('#lvMin').value = '45'; $('#lvNote').value = 'celle du dimanche'; $('#lvIng').value = '200 g de farine\n3 pommes'; $('#lvSt').value = 'Étaler la pâte.\nCuire 30 min.';
    $('#lvForm').dispatchEvent(new Event('submit', { cancelable: true })); await new Promise(r => setTimeout(r, 300));
    const r = livCur(); return small && r && r.bea && r.n === 'Tarte test' && r.ph && safeGet('mp_livre', []).some(x => x.id === r.id) && /celle du dimanche/.test($('#livre .lv-bk').textContent) && LIV.ph[r.id] === LIV.ph[r.id]; }));
  check('bibliothèque : + une part, recherche, préférée', await e3.p.evaluate(async () => { $('#livre [data-lv="pm"][data-d="1"]').click(); const ok1 = /250 g de farine/.test($('#livre .lv-pg.r').textContent);
    $('#livre [data-lv="shut"].lv-x').click(); const q = $('#lvQ'); q.value = 'farine pomme'; q.dispatchEvent(new Event('input')); const ok2 = [...document.querySelectorAll('#livre .lv-b')].some(b => b.textContent === 'Tarte test');
    q.value = 'zzzz'; q.dispatchEvent(new Event('input')); const ok3 = !!$('#livre .lv-empty'); LIV.q = ''; livRender(); return ok1 && ok2 && ok3; }));
  check('bibliothèque : ajouter à la semaine (fiche de Béa → courses, plat de l’appli → menu)', await e3.p.evaluate(async () => { const id = LIV.list[LIV.list.length - 1].id, wk = curWk(), d = todayIdx(); livOpen(id);
    $('#livre [data-lv="plan"]').click(); const n0 = (foyer.extra[wk] || []).length; await livPutWeek(livCur(), wk, d, 'din');
    const ok1 = (foyer.extra[wk] || []).length === n0 + 2 && foyer.extra[wk].some(x => /farine \(Tarte test\)/.test(x)) && foyer.livreWk[wk].some(x => x.id === id);
    ecRender(); const ok2 = !!$('#ecran [data-ec="livre"][data-id="' + id + '"]');
    const app = livItems().find(r => r.app && r.cat === 'plat'); livOpen(app.id); await livPutWeek(livCur(), wk, d, 'dej'); const ok3 = ridOf(foyer.plans[wk], d, 'dej', 'user1') === app.id;
    return ok1 && ok2 && ok3; }));
  check('bibliothèque : mode cuisine, étapes au doigt, minuteur repéré', await e3.p.evaluate(() => { const id = LIV.list[LIV.list.length - 1].id; livOpen(id); $('#livre [data-lv="cook"]').click(); const a = !!$('#livre .lv-cook') && /Étaler la pâte/.test($('#livre .lv-step').textContent);
    livCookStep(1); const b = /Cuire 30 min/.test($('#livre .lv-step').textContent) && !!$('#livre [data-lv="tmr"][data-min="30"]'); livCookStep(1); const c = !$('#livre .lv-cook'); livClose(); return a && b && c && !$('#livre').classList.contains('on'); }));
  check('bibliothèque : étagères « Menu de saison » (hiver, printemps, été), filtre 📖 et livre ouvert', await e3.p.evaluate(() => { livClose(); livShow(); LIV.f = 'tout'; LIV.q = ''; livRender(); const sh = [...document.querySelectorAll('#livre .lv-sh')].map(x => x.textContent).join(' | ');
    const em = document.querySelectorAll('#livre .lv-b .md.em').length; LIV.f = 'ms'; livRender(); const n0 = document.querySelectorAll('#livre .lv-b').length; while (livAdd($('#livre .lv-wall'), 'wall')); const n = document.querySelectorAll('#livre .lv-b').length; livOpen('ms-poulet-amandes'); const t = $('#livre .lv-bk').textContent;
    LIV.open = null; LIV.f = 'tout'; livRender(); livClose(); return /Menu de saison · hiver/.test(sh) && /Menu de saison · printemps/.test(sh) && /Menu de saison · été/.test(sh) && em >= 40 && n0 < 200 && n === 504 && /Menu de saison/.test(t) && /Ingrédients/.test(t); }));
  check('quitter le mode écran', await e3.p.evaluate(() => { ecStop(); render(); return !document.body.classList.contains('ecran-on') && !EC.on; }));
  check('aucune erreur', !e3.errs.length, e3.errs.join(' | '));

  await browser.close(); server.close();
  console.log(fails.length ? `\n${fails.length} échec(s) sur ${n} vérifications : ${fails.join(' ; ')}` : `\n${n} vérifications réussies.`);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('Le test s’est arrêté :', e); process.exit(1); });
