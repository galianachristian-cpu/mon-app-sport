// Vérifie « Ménage Maison » (menage/) : répartition des tâches, puis écrans avec une base simulée (prénoms inventés).
// Lancer : node tests/menage.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const M = require('../menage/moteur.js');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };
const fails = []; let n = 0;
const check = (nom, ok, detail) => { n++; if (ok) console.log('  ok  ' + nom); else { fails.push(nom); console.log('  ÉCHEC  ' + nom + (detail ? ' → ' + detail : '')); } };

const tous = [1, 2, 3, 4, 5, 6, 7];
const membre = (id, prenom, o) => ({ id, prenom, emoji: '🐻', couleur: 0, chef: false, part: 100, jours: tous, comp: {}, absences: [], ...o });
const tache = (id, o) => ({ id, nom: 'Tâche ' + id, piece: 'p1', min: 15, comp: 'c1', freq: { t: 'sem', n: 1, j: null }, qui: 'auto', dec: 0, aide: '', ...o });
const config = o => ({ nom: 'Test', mot: null, guide: {}, membres: [membre('m1', 'Lise', { chef: true }), membre('m2', 'Paul', { couleur: 1 }), membre('m3', 'Tom', { couleur: 2 })],
  pieces: [{ id: 'p1', nom: 'Cuisine', emoji: '🍳', etage: 0 }, { id: 'p2', nom: 'Hall', emoji: '🚪', etage: 1 }], comps: [{ id: 'c1', nom: 'Aspirateur', emoji: '🌀' }, { id: 'c2', nom: 'Vitres', emoji: '🪟' }],
  taches: [tache('t1', { freq: { t: 'jours', j: tous } }), tache('t2'), tache('t3', { min: 30 }), tache('t4', { piece: 'p2' }), tache('t5', { piece: 'p2', min: 45 })], ...o });
const L = '2026-11-02', avant = '2026-11-01';

/* 1. Répartition */
{
  const c = config(), r = M.proposer(c, L, [], avant), min = id => r.filter(p => p.membre === id).reduce((s, p) => s + c.taches.find(t => t.id === p.tache).min, 0);
  check('chaque tâche due est posée une fois, la quotidienne sept fois', r.length === 11 && r.filter(p => p.tache === 't1').length === 7);
  const v = ['m1', 'm2', 'm3'].map(min); check('minutes équilibrées entre les personnes', Math.max(...v) - Math.min(...v) <= 15, v.join('/'));
  const sans = M.proposer(config({ membres: [membre('m1', 'Lise', { comp: { c1: 0 } }), membre('m2', 'Paul')] }), L, [], avant);
  check('une compétence « pas confiée » n’est jamais donnée', sans.every(p => p.membre === 'm2'));
  const abs = M.proposer(config({ membres: [membre('m1', 'Lise', { absences: [{ du: L, au: M.plus(L, 6) }] }), membre('m2', 'Paul', { jours: [6, 7] })] }), L, [], avant);
  check('absences et jours disponibles respectés, sinon « à prendre » et signalé', abs.every(p => p.membre !== 'm1' && (p.membre ? M.jsem(p.jour) >= 6 : p.personne)));
  const garde = config(); garde.taches[1].qui = 'm3'; garde.membres[2].part = 0; garde.taches[2].qui = 'libre'; const g = M.proposer(garde, L, [], avant);
  check('tâche réservée : toujours la même personne, même avec une part nulle', g.find(p => p.tache === 't2').membre === 'm3' && g.filter(p => p.membre === 'm3').length === 1);
  check('tâche pour volontaire : laissée à prendre', g.find(p => p.tache === 't3').membre === null);
  const quatre = config({ taches: [tache('t9', { freq: { t: 'sem', n: 4, j: 3 } })] }); let vus = [];
  for (let i = 0; i < 8; i++) vus.push(...M.proposer(quatre, M.plus(L, 7 * i), [], avant));
  check('toutes les 4 semaines : deux fois en 8 semaines, le mercredi', vus.length === 2 && M.num(vus[1].jour) - M.num(vus[0].jour) === 28 && M.jsem(vus[0].jour) === 3);
  const fait = M.proposer(c, L, [{ tache: 't2', jour: L, membre: 'm2', fait_par: 'm2', statut: 'fait' }], M.plus(L, 2));
  check('semaine entamée : rien dans le passé, rien de déjà fait', fait.every(p => p.jour >= M.plus(L, 2) && p.tache !== 't2'));
  const dim = M.proposer(c, L, [], M.plus(L, 6)), jour = {}; dim.filter(p => p.tache !== 't1').forEach(p => jour[p.membre] = (jour[p.membre] || 0) + c.taches.find(t => t.id === p.tache).min);
  check('dimanche : on n’entasse pas toute la semaine sur un jour', Object.values(jour).every(x => x <= 45), JSON.stringify(jour));
  const tour = M.proposer(config({ taches: [tache('t2')] }), L, [{ tache: 't2', jour: avant, membre: 'm1', statut: 'fait', fait_par: 'm1' }], avant);
  check('à tour de rôle : pas la même personne deux semaines de suite', tour[0].membre !== 'm1');
  const lv = config({ taches: [tache('t1', { freq: { t: 'jours', j: tous }, qui: 'semaine', min: 10 }), tache('t2')] }); let hs = []; const qui = [];
  for (let i = 0; i < 4; i++) { const r = M.proposer(lv, M.plus(L, 7 * i), hs, avant), s = new Set(r.filter(p => p.tache === 't1').map(p => p.membre)); qui.push([...s].join('+')); hs = hs.concat(r.map(p => ({ ...p, statut: 'a_faire' }))); }
  check('une personne par semaine : la même sept jours, puis la suivante', qui.join() === 'm1,m2,m3,m1', qui.join());
  const mi = M.proposer(lv, L, [{ tache: 't1', jour: L, membre: 'm2', fait_par: 'm1', statut: 'fait' }], M.plus(L, 2));
  check('une personne par semaine : on garde la même si la semaine est commencée', mi.filter(p => p.tache === 't1').length === 5 && mi.filter(p => p.tache === 't1').every(p => p.membre === 'm2'));
  lv.membres[0].absences = [{ du: L, au: M.plus(L, 1) }]; const ab = M.proposer(lv, L, [], avant).filter(p => p.tache === 't1');
  check('une personne par semaine : ses jours d’absence vont à un autre', ab.length === 7 && ab.filter(p => p.membre === 'm1').length === 5);
  const res = config({ membres: [...config().membres, membre('m4', 'Zoé')], pieces: [{ id: 'p1', nom: 'Bain', pour: ['m2', 'm4'] }, { id: 'p2', nom: 'Hall' }] }); let hr = [];
  for (let i = 0; i < 4; i++) hr = hr.concat(M.proposer(res, M.plus(L, 7 * i), hr, avant).map(p => ({ ...p, statut: 'a_faire' })));
  const dans = p => new Set(hr.filter(x => res.taches.find(t => t.id === x.tache).piece === p).map(x => x.membre));
  check('pièce réservée : seulement ses personnes, les autres pièces pour tous', [...dans('p1')].sort().join() === 'm2,m4' && dans('p2').has('m1') && dans('p2').has('m3'), [...dans('p1')].join());
  res.taches[0].qui = 'semaine'; const rs = [0, 1, 2].map(i => (hr = i ? hr : [], hr = hr.concat(M.proposer(res, M.plus(L, 7 * i), hr, avant).map(p => ({ ...p, statut: 'a_faire' }))), hr.filter(p => p.tache === 't1').pop().membre));
  check('pièce réservée et « une personne par semaine » : on alterne entre ses personnes', rs.join() === 'm2,m4,m2', rs.join());
  res.membres.forEach(m => { if (['m2', 'm4'].includes(m.id)) m.absences = [{ du: L, au: M.plus(L, 6) }]; });
  check('pièce réservée, tous absents : à prendre, pas donné à un autre', M.proposer(res, L, [], avant).filter(p => p.tache !== 't4' && p.tache !== 't5').every(p => !p.membre && p.personne));
  // tâches propres posées toutes seules : p1 réservée à m2 et m4, t4 toujours à m1, t5 commune, t6 pour volontaire
  const pr = config({ membres: [...config().membres, membre('m4', 'Zoé')], pieces: [{ id: 'p1', nom: 'Bain', pour: ['m2', 'm4'] }, { id: 'p2', nom: 'Hall' }] }); pr.taches[3].qui = 'm1'; pr.taches.push(tache('t6', { qui: 'libre' }));
  const c1 = M.completer(pr, L, [], avant, []), ps = c1.passages;
  check('tâches propres : posées pour les bonnes personnes, sans les communes ni les volontaires', c1.taches.join() === 't1,t2,t3,t4' && ps.length === 10 && ps.every(p => p.tache === 't4' ? p.membre === 'm1' : ['m2', 'm4'].includes(p.membre)), JSON.stringify(c1.taches));
  const c2 = M.completer(pr, L, [{ tache: 't2', jour: M.plus(L, 3), membre: 'm2', statut: 'a_faire' }], avant, ['t4']);
  check('tâches propres : ni ce qui est déjà posé, ni ce qui a été retiré', !c2.passages.some(p => ['t2', 't4'].includes(p.tache)) && c2.taches.includes('t2') && c2.passages.some(p => p.tache === 't3'));
  // équité : une seule personne sait faire le linge ; le reste s'équilibre autour, et partager le pliage lui donne des tâches variées
  const eq = partage => { const g = ['m1', 'm2', 'm3', 'm4'].map(id => membre(id, id, { comp: id === 'm2' ? {} : { linge: 0 } })), ts = []; for (let i = 0; i < 14; i++) ts.push(tache('a' + i, { min: 10 + i % 3 * 10, comp: 'x' + i % 5, freq: i % 4 ? { t: 'sem', n: 1, j: null } : { t: 'jours', j: [3, 6] } }));
    ts.push(tache('l1', { min: 20, comp: 'linge', freq: { t: 'jours', j: [1, 3, 6] } }), tache('l2', { min: 20, comp: partage ? 'plier' : 'linge', freq: { t: 'jours', j: [2, 4, 7] } }));
    const r = M.proposer(config({ membres: g, taches: ts }), L, [], avant), min = g.map(m => r.filter(p => p.membre === m.id).reduce((s, p) => s + ts.find(t => t.id === p.tache).min, 0)); return { r, min, ecart: Math.max(...min) - Math.min(...min), types: new Set(r.filter(p => p.membre === 'm2').map(p => ts.find(t => t.id === p.tache).comp)).size }; };
  const e1 = eq(false), e2 = eq(true); check('équité : à 15 minutes près dans la semaine, chaque jour prévu respecté', e2.ecart <= 15 && e2.r.length === 24 && e2.r.filter(p => p.tache === 'l1').map(p => M.jsem(p.jour)).sort().join() === '1,3,6' && !('dates' in e2.r[0]), e1.min.join('/') + ' ' + e2.min.join('/') + ' ' + e2.r.length);
  check('équité : partager le pliage varie les tâches de la personne qui fait le linge', e2.types > e1.types && e2.types >= 3 && e2.r.filter(p => p.tache === 'l1').every(p => p.membre === 'm2'), e1.types + ' → ' + e2.types);
  const main = config({ taches: [tache('t1', { freq: { t: 'jours', j: tous }, qui: 'semaine' })] }); check('la personne choisie à la main pour la semaine la garde', M.proposer(main, L, [{ tache: 't1', jour: L, membre: 'm3', statut: 'a_faire' }], avant).every(p => p.membre === 'm3'));
  // journées variées : tout le linge pour une seule personne, les autres corvées se glissent dans ses journées sans dépasser les autres
  { const g = ['m1', 'm2', 'm3', 'm4'].map(id => membre(id, id, { comp: id === 'm2' ? {} : { linge: 0 } })), ts = [tache('l1', { min: 20, piece: 'p9', comp: 'linge', freq: { t: 'jours', j: [1, 3, 6] } }), tache('l2', { min: 20, piece: 'p9', comp: 'linge', freq: { t: 'jours', j: [2, 4, 7] } }), tache('l3', { min: 45, piece: 'p9', comp: 'linge' }), tache('lv', { min: 10, comp: 'cuis', qui: 'semaine', freq: { t: 'jours', j: tous } }), tache('c', { freq: { t: 'jours', j: tous }, comp: 'cuis' })];
    for (let i = 0; i < 24; i++) ts.push(tache('b' + i, { min: 10 + i % 3 * 10, piece: 'q' + (i >> 1), comp: 'x' + i % 5 }));
    const T = Object.fromEntries(ts.map(t => [t.id, t])), min = X => X.reduce((s, p) => s + T[p.tache].min, 0), cj = config({ membres: g, taches: ts }); let hj = [], sem = [];
    for (let w = 0; w < 4; w++) { const l = M.plus(L, 7 * w), r = M.proposer(cj, l, hj, avant); sem.push(r); hj = hj.concat(r.map(p => ({ ...p, statut: 'a_faire' }))); }
    const seuls = sem.map(r => tous.filter(i => { const X = r.filter(p => p.membre === 'm2' && M.jsem(p.jour) === i); return X.length === 1 && min(X) < 30; }).length), tot = sem.map(r => g.map(m => min(r.filter(p => p.membre === m.id))));
    check('linge pour une seule personne : trois jours au plus avec une seule petite tâche, quand le linge fait presque toute sa part', seuls.every(x => x <= 3) && sem.every(r => r.filter(p => p.tache[0] === 'l' && p.tache !== 'lv').every(p => p.membre === 'm2')), seuls.join());
    check('linge pour une seule personne : à peu près le même temps que les autres', tot.every(v => Math.max(...v) - Math.min(...v) <= 30), tot.map(v => v.join('/')).join(' '));
    check('chacun a quelque chose chaque jour', sem.every(r => g.every(m => tous.every(i => r.some(p => p.membre === m.id && M.jsem(p.jour) === i)))));
    const leger = config({ membres: g, taches: ts.map(t => t.id === 'l3' ? { ...t, min: 15 } : t.comp === 'linge' ? { ...t, min: 5 } : t) }), rl = M.proposer(leger, L, [], avant);
    check('linge compté léger : aucun jour avec le linge seul, aucun jour vide, chacun sa part', tous.every(i => rl.some(p => p.membre === 'm2' && M.jsem(p.jour) === i && !['l1', 'l2', 'l3'].includes(p.tache)) && g.every(m => rl.some(p => p.membre === m.id && M.jsem(p.jour) === i))) && M.bilan(leger, L, rl, avant).code === 'ok');
    const tenus = sem.map(r => r.find(p => p.tache === 'lv').membre); check('lave-vaisselle : elle passe son tour, les autres tournent', !tenus.includes('m2') && new Set(tenus).size === 3, tenus.join()); }
  { const dc = config(); dc.taches[2].debut = { lundi: L, qui: 'm3', jour: 2 }; const d1 = M.proposer(dc, L, [], avant), d2 = M.proposer(dc, M.plus(L, 7), d1, avant);
    check('« commence par » : la personne choisie la première semaine, puis une autre', d1.find(p => p.tache === 't3').membre === 'm3' && M.jsem(d1.find(p => p.tache === 't3').jour) === 2 && d2.find(p => p.tache === 't3').membre !== 'm3'); }
  // « hebdo » : confiée pour la semaine, un seul passage, sans jour
  { const hc = config({ taches: [tache('lv', { freq: { t: 'hebdo' }, qui: 'semaine', min: 45 }), ...config().taches] }), dim = i => M.plus(L, 7 * i + 6), T = Object.fromEntries(hc.taches.map(t => [t.id, t])); let h = []; const S = [0, 1, 2, 3].map(i => { const r = M.proposer(hc, M.plus(L, 7 * i), h, avant); h = h.concat(r.map(p => ({ ...p, statut: 'a_faire' }))); return r; }), lv = S.map(r => r.filter(p => p.tache === 'lv'));
    check('hebdo : un seul passage par semaine, rangé au dimanche, puis au suivant', lv.every((x, i) => x.length === 1 && x[0].jour === dim(i)) && lv.map(x => x[0].membre).join() === 'm1,m2,m3,m1', JSON.stringify(lv));
    const m0 = S[0].reduce((o, p) => (o[p.membre] = (o[p.membre] || 0) + T[p.tache].min, o), {}), v = Object.values(m0); check('hebdo : son temps compte dans l’équilibre', Math.max(...v) - Math.min(...v) <= 15 && M.bilan(hc, L, S[0].map(p => ({ ...p, statut: 'a_faire' })), avant).code === 'ok', JSON.stringify(m0));
    const mi = M.proposer(hc, L, [{ tache: 'lv', jour: dim(0), membre: 'm3', statut: 'a_faire' }], M.plus(L, 3)).filter(p => p.tache === 'lv'); check('hebdo : semaine entamée, la même personne la garde', mi.length === 1 && mi[0].membre === 'm3');
    hc.membres[0].absences = [{ du: L, au: dim(0) }]; check('hebdo : absent toute la semaine, la suivante s’en charge', M.proposer(hc, L, [], avant).find(p => p.tache === 'lv').membre === 'm2');
    hc.membres[0].absences = [{ du: dim(0), au: dim(0) }]; check('hebdo : absent le dimanche seulement, elle reste à cette personne', M.proposer(hc, L, [], avant).find(p => p.tache === 'lv').membre === 'm1');
    hc.taches[0].qui = 'm1'; check('hebdo : « toujours la même personne » respecté', M.proposer(hc, L, [], avant).find(p => p.tache === 'lv').membre === 'm1' && M.completer(hc, L, [], avant, []).passages.filter(p => p.tache === 'lv').length === 1);
    check('hebdo : manquante, le bilan le dit ; elle ne pèse pas sur la lumière de la pièce', M.bilan(hc, L, S[0].filter(p => p.tache !== 'lv'), avant).manques.some(x => x.tache === 'lv' && x.n === 1) && M.etatPiece({ ...hc, taches: [hc.taches[0]] }, 'p1', {}, L).code === 'vide'); }
  // bilan de la semaine
  { const bc = config(), bp = M.proposer(bc, L, [], avant).map((p, i) => ({ ...p, id: 'x' + i, statut: 'a_faire' })), b = M.bilan(bc, L, bp, avant);
    check('bilan : semaine complète et équilibrée', b.code === 'ok' && !b.nManque && b.membres.reduce((s, m) => s + m.n, 0) === 11, JSON.stringify(b.membres));
    const m = M.bilan(bc, L, bp.filter(p => p.tache !== 't2' && !(p.tache === 't1' && p.jour === M.plus(L, 3))), avant); check('bilan : les tâches oubliées sont signalées, jour compris', m.code === 'manque' && m.nManque === 2 && m.manques.find(x => x.tache === 't1').jours.join() === M.plus(L, 3));
    const u = M.bilan(bc, L, bp.map(p => ({ ...p, membre: 'm1' })), avant); check('bilan : tout sur une personne, écart signalé', u.code === 'ecart' && u.membres[0].ecart > 60 && u.membres[1].ecart < 0);
    check('bilan : tâche sans personne et souci signalés', M.bilan(bc, L, bp.map((p, i) => i === 0 ? { ...p, membre: null } : i === 1 ? { ...p, souci: 'Pas le temps' } : p), avant).code === 'manque');
    const ab2 = config(); ab2.membres[0].absences = [{ du: L, au: M.plus(L, 6) }]; const ba = M.bilan(ab2, L, M.proposer(ab2, L, [], avant), avant); check('bilan : une personne absente toute la semaine n’est pas « en dessous »', ba.membres[0].juste === 0 && ba.membres[0].ecart === 0 && ba.code === 'ok', JSON.stringify(ba.membres));
    check('bilan : une semaine passée ne réclame plus rien, une semaine vide le dit', M.bilan(bc, L, bp.slice(0, 3), M.plus(L, 9)).nManque === 0 && M.bilan(bc, L, [], avant).code === 'vide'); }
  const e = d => M.etatPiece(c, 'p2', d, '2026-11-10').code, d = (a, b) => ({ t4: { jour: a, par: 'm1' }, t5: { jour: b, par: 'm1' } });
  check('lumière des pièces : nickel, ça va, à faire', e(d('2026-11-08', '2026-11-09')) === 'nickel' && e(d('2026-11-08', '2026-10-01')) === 'moyen' && e(d('2026-10-01', '2026-10-01')) === 'afaire' && e({}) === 'attente');
}

/* 2. Écrans, avec une base simulée qui suit les mêmes règles que sql/ */
(async () => {
  const src = fs.readFileSync(path.join(ROOT, 'menage/index.html'), 'utf8'), sw = fs.readFileSync(path.join(ROOT, 'menage/sw.js'), 'utf8'), racine = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('même version dans index.html et sw.js', src.match(/const VERSION = (\d+)/)[1] === sw.match(/menage-v(\d+)/)[1]);
  check('l’appli du foyer laisse menage/ tranquille (copies hors ligne)', racine.includes("includes('/menage/')) return;") && racine.includes("!k.startsWith('menage-')"));
  const base = { config: config(), version: 1, passages: [], pins: {}, jetons: {} }; let k = 0;
  base.config.membres[1].prenom = '<b>Paul</b>'; // un prénom ne doit jamais devenir du HTML
  const num = f => Object.fromEntries(Object.entries(base.photos).filter(([, p]) => f(p)).map(([id, p]) => [f(p), id])); base.photos = {};
  const rpc = {
    photo_mettre: (a, q) => { if (base.panne) return { erreur: 'SERVEUR' }; const m = a.p_genre === 'modele', p = base.passages.find(x => x.id === a.p_cible); if (m ? !q.chef : !q.chef && ![p.fait_par, p.membre].includes(q.id)) return { erreur: 'DROIT' }; if (!m && p.statut !== 'fait') return { erreur: 'ABSENT' }; for (const [i, x] of Object.entries(base.photos)) if (x[m ? 'tache' : 'passage'] === a.p_cible) delete base.photos[i]; const id = 'ph' + ++k; base.photos[id] = { [m ? 'tache' : 'passage']: a.p_cible, image: a.p_image }; return { id }; },
    reporter: (a, q) => { const p = base.passages.find(x => x.id === a.p_id); if (p.membre !== q.id) return { erreur: 'DROIT' }; return Object.assign(p, a.p_jour ? { reporte_de: p.reporte_de || p.jour, jour: a.p_jour, souci: a.p_texte } : { jour: p.reporte_de, reporte_de: null, souci: null }); },
    photo_lire: a => base.photos[a.p_id] ? { image: base.photos[a.p_id].image } : { erreur: 'PHOTO' }, photo_oter: a => (delete base.photos[a.p_id], { ok: 1 }),
    entree: a => a.p_code !== 'MAISON' ? { erreur: 'CODE' } : { nom: 'Test', membres: base.config.membres },
    connexion: a => { const m = base.config.membres.find(x => x.id === a.p_membre); if (m.chef && !base.pins[m.id]) { if (a.p_cle !== 'CLE') return { erreur: 'CLE' }; if (!/^\d{4,8}$/.test(a.p_pin || '')) return { erreur: 'PIN_A_CREER' }; base.pins[m.id] = a.p_pin; } else if (base.pins[m.id] && base.pins[m.id] !== a.p_pin) return { erreur: 'PIN' }; base.jetons['j' + ++k] = m.id; return { jeton: 'j' + k }; },
    lire: (a, q) => ({ moi: q.id, chef: q.chef, config: base.config, version: base.version, pins: Object.keys(base.pins), passages: base.passages, photos: { modele: num(p => p.tache), preuve: num(p => p.passage) }, dernieres: Object.fromEntries(base.passages.filter(p => p.statut === 'fait').map(p => [p.tache, { jour: p.jour, par: p.fait_par }])) }),
    config: (a, q) => !q.chef ? { erreur: 'DROIT' } : a.p_version !== base.version ? { erreur: 'VERSION' } : (base.config = a.p_config, { version: ++base.version }),
    planifier: (a, q) => { if (!q.chef) return { erreur: 'DROIT' }; base.passages = base.passages.filter(p => p.statut === 'fait' || p.reporte_de || p.jour < a.p_du || p.jour > a.p_au).concat(a.p_passages.map(p => ({ ...p, id: 'x' + ++k, statut: 'a_faire', souci: null, mot: null }))); return { ok: 1 }; },
    action: (a, q) => { const p = base.passages.find(x => x.id === a.p_id); if (a.p_action === 'fait') Object.assign(p, { statut: 'fait', fait_par: q.id === 'ecran' ? a.p_texte || p.membre : q.id, fait_le: new Date().toISOString() }); if (a.p_action === 'a_faire') Object.assign(p, { statut: 'a_faire', fait_par: null }); if (p.statut !== 'fait') for (const i in base.photos) if (base.photos[i].passage === p.id) delete base.photos[i]; if (a.p_action === 'prendre') p.membre = q.id; if (a.p_action === 'souci') p.souci = a.p_texte; return p; },
    ecran: a => a.p_code !== 'MAISON' ? { erreur: 'CODE' } : (base.jetons['j' + ++k] = 'ecran', { jeton: 'j' + k }),
    sortie: () => ({ ok: 1 }), cle_push: () => 'BPub-_AA', rappel: (a, q) => { base.abo = { ...a, membre: q.id }; return { ok: 1 }; },
    passage: (a, q) => { if (!q.chef) return { erreur: 'DROIT' }; if (!a.p_id) { const n = { id: 'x' + ++k, tache: a.p_tache, jour: a.p_jour, membre: a.p_membre || null, statut: 'a_faire', souci: null, mot: null }; base.passages.push(n); return { ...n }; } const p = base.passages.find(x => x.id === a.p_id); if (a.p_suppr) { base.passages = base.passages.filter(x => x !== p); return { ok: 1 }; } return Object.assign(p, { jour: a.p_jour, membre: a.p_membre || null, souci: null }); }
  };
  const server = http.createServer((q, r) => { const f = path.join(ROOT, q.url.split('?')[0].replace(/^\/mon-app-sport\//, '/').replace(/^\/menage-maison\//, '/menage/').replace(/\/$/, '/index.html')); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise(r => server.listen(0, r));
  const browser = await chromium.launch(), errs = [], adr = `http://localhost:${server.address().port}/menage/`;
  const ouvrir = async (hash, avant) => {
    const c = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message));
    await p.route(/supabase\.co/, async r => { if (base.lent) await new Promise(f => setTimeout(f, base.lent)); const a = r.request().postDataJSON(), q = base.jetons[a.p_jeton] === 'ecran' ? { id: 'ecran', chef: false } : base.config.membres.find(m => m.id === base.jetons[a.p_jeton]), nom = r.request().url().split('mm_')[1]; r.fulfill({ json: !q && !['entree', 'connexion', 'ecran', 'cle_push'].includes(nom) ? { erreur: 'SESSION' } : rpc[nom](a, q) }); });
    if (avant) await p.addInitScript(avant); await p.goto(adr + hash); return p;
  };
  const clic = async (p, s) => { await p.locator(s).first().click(); await p.waitForTimeout(150); };

  const paul = await ouvrir('#maison=maison'); await paul.waitForSelector('.qui');
  check('le code d’invitation ne reste pas dans l’adresse', !(await paul.evaluate(() => location.hash)));
  await clic(paul, '[data-a=jesuis][data-id=m1]'); check('gestionnaire : impossible d’entrer sans sa clé', /réservé/.test(await paul.innerText('dialog'))); await clic(paul, '.fermer');
  await clic(paul, '[data-a=jesuis][data-id=m2]'); await paul.waitForSelector('nav button');
  check('un membre ne voit pas « Gérer »', await paul.locator('nav button').count() === 3);
  check('un prénom ne peut pas injecter de HTML', (await paul.innerText('h1')).includes('<b>Paul</b>'));

  const lise = await ouvrir('#maison=MAISON&cle=CLE'); await lise.waitForSelector('.qui'); await clic(lise, '[data-a=jesuis][data-id=m1]');
  await lise.fill('#pin', '12'); await lise.keyboard.press('Enter'); await lise.waitForSelector('dialog .note'); check('code trop court refusé', !base.pins.m1);
  await lise.fill('#pin', '1234'); await lise.keyboard.press('Enter'); await lise.waitForSelector('nav button'); check('la gestionnaire a « Gérer »', await lise.locator('nav button').count() === 4);
  check('la gestionnaire voit le numéro de version dès le premier écran', new RegExp('Version ' + src.match(/const VERSION = (\d+)/)[1]).test(await lise.innerText('header')) && !/Version/.test(await paul.innerText('header')));
  await clic(lise, 'nav [data-v=gerer]'); await clic(lise, '[data-s=taches]'); await clic(lise, '[data-a=coeur][data-id=t2]'); check('le cœur réserve la tâche', base.config.taches[1].qui === 'm1');
  await clic(lise, '[data-a=retour]'); await clic(lise, '[data-s=comps]'); await clic(lise, '[data-m=m3][data-c=c1]'); await clic(lise, '[data-m=m3][data-c=c1]'); check('compétence changée d’une touche', base.config.membres[2].comp.c1 === 0);
  await clic(lise, '[data-a=retour]'); await clic(lise, '[data-s=pieces]'); await clic(lise, '[data-a=editpiece][data-id=p2]'); await clic(lise, 'dialog [data-n=pour][data-v*=m1]'); await clic(lise, 'dialog [data-n=pour][data-v*=m2]'); await clic(lise, '[data-a=okPiece]'); await lise.waitForSelector('dialog[open]', { state: 'detached' });
  check('une pièce peut être réservée à certaines personnes', base.config.pieces[1].pour.join() === 'm1,m2' && /Lise et/.test(await lise.innerText('.ligne[data-id=p2]')));
  await clic(lise, '[data-a=editpiece][data-id=p2]'); await clic(lise, 'dialog [data-n=pour][data-v=null]'); await clic(lise, '[data-a=okPiece]'); await lise.waitForSelector('dialog[open]', { state: 'detached' }); check('… puis rendue à tout le monde', !base.config.pieces[1].pour);
  await clic(lise, '[data-a=retour]'); await clic(lise, '.btn[data-a=preparer]');
  await lise.evaluate(() => generer(M.lundiDe(auj()), 1)); await lise.waitForSelector('.bandeau');
  check('une proposition reste privée tant qu’elle n’est pas envoyée', base.passages.length === 0);
  await clic(lise, '[data-a=publier]'); await lise.waitForSelector('.bandeau', { state: 'detached' });
  check('planning envoyé, sans la personne à qui on ne confie pas la tâche', base.passages.length > 0 && base.passages.every(p => p.membre !== 'm3'));

  base.passages.push({ id: 'z1', tache: 't1', jour: new Date().toLocaleDateString('sv'), membre: 'm2', statut: 'a_faire' }, { id: 'z2', tache: 't3', jour: new Date().toLocaleDateString('sv'), membre: 'm2', statut: 'a_faire' });
  await paul.evaluate(() => lire()); await clic(paul, '.coche[data-id=z2]'); check('cocher : la tâche est faite et signée', base.passages.find(p => p.id === 'z2').fait_par === 'm2');
  await clic(paul, '.corps[data-id=z1]'); await clic(paul, '[data-a=souci]'); check('« je ne peux pas » sur une tâche quotidienne : elle reste à la personne, le même jour', !!base.passages.find(p => p.id === 'z1').souci && base.passages.find(p => p.id === 'z1').membre === 'm2' && !base.passages.find(p => p.id === 'z1').reporte_de);
  await clic(lise, 'nav [data-v=jour]'); await lise.evaluate(() => lire()); check('la gestionnaire voit le souci', /ne peut pas/.test(await lise.innerText('#app')));
  await clic(lise, '.ligne[data-id=z1]'); await clic(lise, 'dialog [data-n=membre][data-v*=m1]'); check('elle donne la tâche à quelqu’un d’autre', base.passages.find(p => p.id === 'z1').membre === 'm1'); await clic(lise, '.fermer');
  // réseau lent : la fiche fermée avant la réponse ne se rouvre pas toute seule
  await lise.locator('#feuille').evaluate(d => d.close()); await lise.evaluate(() => fFiche('z1')); base.lent = 600; await lise.locator('dialog [data-n=membre][data-v*=m2]').click(); await lise.locator('.fermer').click(); await lise.waitForTimeout(1000); base.lent = 0;
  check('réseau lent : une fiche fermée reste fermée, le changement est gardé', !(await lise.locator('dialog[open]').count()) && base.passages.find(p => p.id === 'z1').membre === 'm2');
  for (const v of ['planning', 'famille', 'gerer', 'jour']) { await clic(lise, `nav [data-v=${v}]`); check('pas de débordement sur téléphone : ' + v, await lise.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }

  // tâche confiée pour toute la semaine : visible chaque jour, rien à cocher, jamais en retard
  { const jj = new Date().toLocaleDateString('sv'), S = M.lundiDe(jj), garde = base.passages, gt = base.config.taches, photo = (p, n) => process.env.ECRANS ? p.screenshot({ path: process.env.ECRANS + `/${n}.png` }) : 0;
    base.config.taches = [...gt, tache('lv', { nom: 'Vider la machine', freq: { t: 'hebdo' }, qui: 'semaine', min: 45 })];
    base.passages = [{ id: 'q0', tache: 'lv', jour: M.plus(S, -1), membre: 'm2', statut: 'a_faire' }, { id: 'q1', tache: 'lv', jour: M.plus(S, 6), membre: 'm2', statut: 'a_faire' }, { id: 'q2', tache: 'lv', jour: M.plus(S, 13), membre: 'm1', statut: 'a_faire' }];
    await paul.evaluate(() => { fermer(); vue = 'jour'; return lire(); }); await lise.evaluate(() => { fermer(); vue = 'planning'; lundi = M.lundiDe(auj()); return lire(); }); await photo(paul, 'hebdojour');
    const t = await paul.innerText('#app'); check('hebdo : annoncée à l’accueil, sans case à cocher ni retard', /Toute la semaine/.test(t) && /C’est toi/.test(t) && /Rien pour toi aujourd’hui/.test(t) && !(await paul.locator('.coche').count()) && !/Prévu/.test(t), t.slice(0, 300));
    await clic(paul, '.ligne[data-id=q1]'); await photo(paul, 'hebdofiche'); const fi = await paul.innerText('#feuille'); check('hebdo : la fiche ne demande pas de valider', !/C’est fait/.test(fi) && !/dimanche/.test(fi) && await paul.locator('#feuille [data-a=souci]').count() === 4, fi); await clic(paul, '.fermer');
    await photo(lise, 'hebdoplanning'); check('hebdo : au planning, au-dessus des jours, pas dans un jour', await lise.locator('.ligne[data-id=q1]').count() === 1 && await lise.locator('.bloc[data-id=q1],.corps[data-id=q1]').count() === 0);
    await clic(lise, '.ligne[data-id=q1]'); check('hebdo : la gestionnaire change la personne, pas le jour', !(await lise.locator('#feuille [data-n=jour]').count())); await clic(lise, '#feuille [data-n=membre][data-v*=m3]'); check('hebdo : confiée à quelqu’un d’autre pour la semaine', base.passages.find(p => p.id === 'q1').membre === 'm3' && base.passages.find(p => p.id === 'q1').jour === M.plus(S, 6)); await clic(lise, '.fermer');
    const ec = await ouvrir('#ecran=MAISON'); await ec.setViewportSize({ width: 1024, height: 768 }); await ec.waitForSelector('.cols'); await photo(ec, 'hebdoecran'); check('hebdo : sur l’écran partagé, sous le prénom, sans case', await ec.locator('.charge').count() === 1 && !(await ec.locator('.et').count())); await ec.context().close();
    // une proposition la redonne une seule fois ; l'envoi ne la double pas
    await lise.evaluate(() => { generer(M.lundiDe(auj()), 1); }); await clic(lise, '[data-a=publier]'); await lise.waitForSelector('.bandeau', { state: 'detached' }); const q = base.passages.filter(p => p.tache === 'lv' && p.jour >= S && p.jour <= M.plus(S, 6)); check('hebdo : un nouveau planning la garde à la même personne, sans doublon', q.length === 1 && q[0].membre === 'm3', JSON.stringify(q));
    // réglages : création, puis modification sans perdre le rythme ; ajout à la main
    await lise.evaluate(() => { vue = 'gerer'; sous = 'taches'; dessiner(); }); await clic(lise, '.btn[data-a=tache]'); await lise.fill('[data-f=nom]', 'Sortir le chien'); await clic(lise, '[data-n=rythme][data-v*=hebdo]'); await photo(lise, 'hebdoreglage'); await clic(lise, '[data-a=okTache]'); const n = () => base.config.taches.find(x => x.nom === 'Sortir le chien');
    check('hebdo : créée depuis les réglages', n() && n().freq.t === 'hebdo' && n().qui === 'semaine', JSON.stringify(n())); await clic(lise, `button.t[data-id=${n().id}]`); await clic(lise, '[data-a=okTache]'); check('hebdo : modifier la tâche garde son rythme', n().freq.t === 'hebdo');
    await lise.evaluate(() => { vue = 'planning'; dessiner(); }); await clic(lise, '[data-a=ajouter]'); await lise.selectOption('dialog select', n().id); await clic(lise, 'dialog [data-n=membre][data-v*=m2]'); await clic(lise, `dialog [data-n=sem][data-v*="${M.plus(S, 7)}"]`); await clic(lise, '[data-a=okAjout]'); await lise.waitForSelector('dialog[open]', { state: 'detached' });
    const aj = base.passages.filter(p => p.tache === n().id); check('hebdo : ajoutée à la main, une seule fois pour la semaine', aj.length === 1 && aj[0].jour === M.plus(S, 13) && aj[0].membre === 'm2', JSON.stringify(aj));
    base.passages = garde; base.config.taches = gt; await lise.evaluate(() => { vue = 'planning'; lundi = M.lundiDe(auj()); return lire(); }); await paul.evaluate(() => lire()); }

  // ajout à la main d'une tâche « la même toute la semaine »
  { const garde = base.passages, S = M.plus(M.lundiDe(new Date().toLocaleDateString('sv')), 7); base.passages = [{ id: 'w1', tache: 't1', jour: M.plus(S, 2), membre: 'm1', statut: 'a_faire' }]; base.config.taches[0].qui = 'semaine'; await lise.evaluate(() => lire());
    await clic(lise, 'nav [data-v=planning]'); await clic(lise, '[data-a=ajouter]'); await lise.selectOption('dialog select', 't2'); check('ajout d’une tâche ordinaire : on choisit un jour', await lise.locator('dialog [data-n=jour]').count() > 0);
    await lise.selectOption('dialog select', 't1'); await clic(lise, 'dialog [data-n=membre][data-v*=m2]'); await clic(lise, `dialog [data-n=sem][data-v*="${S}"]`); await clic(lise, '[data-a=okAjout]'); await lise.waitForSelector('dialog[open]', { state: 'detached' });
    const w = base.passages.filter(p => p.tache === 't1'); check('« la même toute la semaine » ajoutée à la main : sept jours, une seule personne, sans doublon', w.length === 7 && new Set(w.map(p => p.jour)).size === 7 && w.every(p => p.membre === 'm2' && p.jour >= S && p.jour <= M.plus(S, 6)), JSON.stringify(w.map(p => p.jour + p.membre)));
    base.passages = garde; base.config.taches[0].qui = 'auto'; await lise.evaluate(() => lire()); }

  // glisser-déposer : à la souris dans le tableau, au doigt avec le quai du téléphone
  { const garde = base.passages, J = new Date().toLocaleDateString('sv'), S = M.plus(M.lundiDe(J), 7), g = () => base.passages.find(p => p.id === 'g1'); base.passages = [{ id: 'g1', tache: 't4', jour: S, membre: 'm1', statut: 'a_faire' }, { id: 'g2', tache: 't2', jour: S, membre: 'm2', statut: 'fait', fait_par: 'm2' }];
    await lise.evaluate(() => lire()); await clic(lise, 'nav [data-v=planning]'); await lise.setViewportSize({ width: 1280, height: 800 }); await lise.evaluate(s => { lundi = s; dessiner(); }, S);
    const milieu = async (p, s) => { const b = await p.locator(s).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }, vers = `td[data-j="${M.plus(S, 2)}"][data-m=m2]`;
    await lise.mouse.move(...await milieu(lise, '.bloc[data-id=g1]')); await lise.mouse.down(); await lise.mouse.move(...await milieu(lise, vers), { steps: 6 }); if (process.env.CAPTURE) await lise.screenshot({ path: process.env.CAPTURE + '-souris.png' }); await lise.mouse.up(); await lise.waitForTimeout(250);
    check('glisser à la souris : nouveau jour et nouvelle personne, sans ouvrir la fiche', g().jour === M.plus(S, 2) && g().membre === 'm2' && !(await lise.locator('dialog[open]').count()), JSON.stringify(g()));
    check('une tâche faite ne se glisse pas', !(await lise.locator('.bloc.glisse-ok[data-id=g2]').count()));
    base.config.membres[2].absences = [{ du: S, au: S }]; await lise.evaluate(() => lire()); await lise.waitForTimeout(150); await lise.mouse.move(...await milieu(lise, '.bloc[data-id=g1]')); await lise.mouse.down(); await lise.mouse.move(...await milieu(lise, `td[data-j="${S}"][data-m=m3]`), { steps: 6 }); await lise.mouse.up(); await lise.waitForTimeout(200);
    check('glisser vers quelqu’un d’absent : refusé et expliqué', g().membre === 'm2' && /absent/.test(await lise.innerText('#toast'))); base.config.membres[2].absences = [];
    await lise.setViewportSize({ width: 390, height: 844 }); await lise.evaluate(j => { choisi = j; return lire(); }, M.plus(S, 2)); await lise.waitForTimeout(500);
    const cdp = await lise.context().newCDPSession(lise), doigt = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const d = await milieu(lise, '.corps[data-id=g1]'); await doigt('touchStart', ...d); await lise.waitForTimeout(450); check('au doigt : le quai s’ouvre après un appui', await lise.locator('#quai').count() === 1);
    const q = await milieu(lise, '#quai [data-m=m3]'); await doigt('touchMove', (d[0] + q[0]) / 2, (d[1] + q[1]) / 2); await doigt('touchMove', ...q); if (process.env.CAPTURE) await lise.screenshot({ path: process.env.CAPTURE + '-doigt.png' }); await doigt('touchEnd'); await lise.waitForTimeout(250);
    check('au doigt : la tâche change de personne, le quai se ferme', g().membre === 'm3' && g().jour === M.plus(S, 2) && !(await lise.locator('#quai').count()), JSON.stringify(g()));
    await lise.waitForTimeout(400); await clic(lise, '.corps[data-id=g1]'); check('un simple appui ouvre toujours la fiche', await lise.locator('dialog[open]').count() === 1); await clic(lise, '.fermer');
    await paul.evaluate(() => lire()); await clic(paul, 'nav [data-v=planning]'); check('les autres membres ne peuvent pas glisser', !(await paul.locator('.glisse-ok').count()));
    base.passages = garde; await lise.evaluate(() => { lundi = M.lundiDe(auj()); return lire(); }); }

  // bilan de la semaine sur le planning
  { const garde = base.passages, S = M.plus(M.lundiDe(new Date().toLocaleDateString('sv')), 7); base.passages = [{ id: 'k1', tache: 't3', jour: S, membre: 'm1', statut: 'a_faire' }];
    await lise.evaluate(() => lire()); await clic(lise, 'nav [data-v=planning]'); await lise.evaluate(s => { lundi = s; dessiner(); }, S);
    check('bilan affiché sur le planning', /Pas encore complet/.test(await lise.innerText('.bilan')) && await lise.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); if (process.env.CAPTURE) await lise.screenshot({ path: process.env.CAPTURE + '-bilan.png' });
    await clic(lise, '[data-a=bilan]'); check('détail du bilan : tâches oubliées et bouton pour préparer', /Pas encore données/.test(await lise.innerText('dialog')) && await lise.locator('dialog [data-a=preparer]').count() === 1); if (process.env.CAPTURE) await lise.screenshot({ path: process.env.CAPTURE + '-detail.png' }); await clic(lise, '.fermer');
    base.passages = garde; await lise.evaluate(() => { lundi = M.lundiDe(auj()); return lire(); }); }

  // le mois : on prolonge une semaine relue sans y toucher, puis une semaine envoyée ne bouge pas
  { const garde = base.passages, S = M.plus(M.lundiDe(new Date().toLocaleDateString('sv')), 7), sem = i => lise.evaluate(([s, i]) => B.liste.filter(p => p.jour >= M.plus(s, 7 * i) && p.jour <= M.plus(s, 7 * i + 6)).map(p => p.tache + p.jour + p.membre).join(), [S, i]); base.passages = [];
    await lise.evaluate(() => lire()); await clic(lise, 'nav [data-v=planning]'); await lise.evaluate(s => generer(s, 1), S); await lise.evaluate(() => { const p = B.liste.find(x => x.tache === 't4'); p.membre = p.membre === 'm2' ? 'm1' : 'm2'; garderB(B); dessiner(); }); const s1 = await sem(0);
    await clic(lise, '[data-a=prolonger]'); const s2 = await sem(1); check('mois : quatre semaines, la première gardée comme elle a été relue', await sem(0) === s1 && s2.length > 0 && (await sem(3)).length > 0 && await lise.locator('[data-a=voirsem]').count() === 4 && !(await lise.locator('[data-a=prolonger]').count()));
    check('mois : pas de débordement sur téléphone', await lise.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); if (process.env.CAPTURE) await lise.screenshot({ path: process.env.CAPTURE + '-mois.png' });
    await clic(lise, '[data-a=rebattre]'); check('mois : « autre proposition » ne touche pas la semaine relue', await sem(0) === s1);
    await clic(lise, '[data-a=abandon]'); base.passages = Array.from({ length: 11 }, (_, i) => ({ id: 'y' + i, tache: 't' + (2 + i % 4), jour: M.plus(S, i % 7), membre: 'm1', statut: 'a_faire' })); await lise.evaluate(() => lire()); await lise.evaluate(() => fPreparer());
    await lise.locator('dialog [data-a=gen][data-n="3"]').click(); await lise.waitForSelector('.bandeau'); check('mois : une semaine déjà envoyée ne bouge pas', await lise.evaluate(s => B.efface === M.plus(s, 7) && B.liste.every(p => p.jour >= M.plus(s, 7)), S));
    await clic(lise, '[data-a=abandon]'); base.passages = garde; await lise.evaluate(() => { lundi = M.lundiDe(auj()); return lire(); }); }

  // photos : le résultat attendu, et la tâche faite (facultative)
  { const jj = new Date().toLocaleDateString('sv'), garde = base.passages; base.passages = [{ id: 'f1', tache: 't2', jour: jj, membre: 'm2', statut: 'a_faire' }, { id: 'f2', tache: 't3', jour: jj, membre: 'm2', statut: 'a_faire' }, { id: 'f3', tache: 't4', jour: jj, membre: 'm1', statut: 'a_faire' }];
    const brut = Buffer.from((await lise.evaluate(() => { const c = document.createElement('canvas'); c.width = 3000; c.height = 2000; const x = c.getContext('2d'); for (let i = 0; i < 400; i++) { x.fillStyle = `hsl(${i * 7},70%,50%)`; x.fillRect(i * 37 % 3000, i * 53 % 2000, 300, 200); } return c.toDataURL('image/jpeg', .9).split(',')[1]; })), 'base64');
    const lieu = Buffer.from('Exif\0\0LIEU-SECRET'), app1 = Buffer.concat([Buffer.from([0xff, 0xe1, 0, lieu.length + 2]), lieu]), fichier = { name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.concat([brut.subarray(0, 2), app1, brut.subarray(2)]) };
    const prendre = async (p, s, x = fichier) => { const [c] = await Promise.all([p.waitForEvent('filechooser'), p.locator(s).first().click()]); await c.setFiles(x); await p.waitForFunction(() => !occupe); await p.waitForTimeout(100); };
    const vue = (p, s) => p.waitForFunction(s => { const i = document.querySelector(s); return i && i.naturalWidth > 0; }, s).then(() => true, () => false);
    await lise.evaluate(() => { fermer(); generer(M.plus(M.lundiDe(auj()), 7), 1); vue = 'gerer'; sous = 'taches'; return lire(); }); const propo = await lise.evaluate(() => localStorage.getItem('menage_brouillon'));
    await clic(lise, '[data-a=tache][data-id=t2]'); await prendre(lise, '#feuille [data-a=modele]:not([data-x])');
    const mod = Object.values(base.photos)[0], jpg = Buffer.from(mod.image, 'base64'), t = await lise.evaluate(async i => { const x = new Image(); x.src = 'data:image/jpeg;base64,' + i; await x.decode(); return [x.naturalWidth, x.naturalHeight]; }, mod.image);
    check('photo modèle : rangée sur la tâche, réduite, sans le lieu de prise de vue', mod.tache === 't2' && t[0] === 1280 && Math.abs(t[1] - 853) < 2 && mod.image.length < 420000 && !jpg.includes('LIEU-SECRET') && await vue(lise, '#feuille .vig img'), t.join('x') + ' ' + mod.image.length);
    await clic(lise, '#feuille .fermer'); await clic(lise, '.btn[data-a=tache]'); await lise.fill('[data-f=nom]', 'Neuve'); await prendre(lise, '#feuille [data-a=modele]:not([data-x])'); check('nouvelle tâche : la photo attend, le nom tapé reste', Object.keys(base.photos).length === 1 && await lise.inputValue('[data-f=nom]') === 'Neuve');
    await clic(lise, '[data-a=okTache]'); await lise.waitForTimeout(300); const neuve = base.config.taches.find(x => x.nom === 'Neuve'); check('nouvelle tâche : la photo part avec elle', Object.values(base.photos).some(x => x.tache === neuve.id));
    check('mettre des photos ne touche pas à la proposition pas encore envoyée', await lise.evaluate(() => localStorage.getItem('menage_brouillon')) === propo && !!propo);
    await lise.reload(); await lise.waitForSelector('nav button'); check('… et elle est toujours là après avoir rouvert l’appli', await lise.evaluate(() => localStorage.getItem('menage_brouillon')) === propo && await lise.evaluate(() => !!B));
    await lise.evaluate(() => garderB(null));
    await paul.evaluate(() => { fermer(); vue = 'jour'; return lire(); }); check('la liste signale l’exemple en photo', /exemple en photo/.test(await paul.locator('.corps[data-id=f1]').innerText()));
    await clic(paul, '.corps[data-id=f1]'); check('un membre voit le modèle, sans pouvoir le changer', await vue(paul, '#feuille .vig img') && !(await paul.locator('#feuille [data-a=modele]').count()));
    await clic(paul, '#feuille .vig'); check('la photo s’agrandit, un membre ne peut pas enlever le modèle', await vue(paul, '#voir[open] img') && !(await paul.locator('[data-a=oterPhoto]').count())); await clic(paul, '[data-a=fermerVoir]');
    await prendre(paul, '#feuille [data-a=preuve]'); check('« C’est fait, avec une photo » coche et envoie', base.passages[0].statut === 'fait' && Object.values(base.photos).some(x => x.passage === 'f1') && !(await paul.locator('#feuille[open]').count()));
    await clic(paul, '.coche[data-id=f2]'); check('sans photo, on coche comme avant', base.passages[1].statut === 'fait' && !Object.values(base.photos).some(x => x.passage === 'f2'));
    await paul.evaluate(() => { fermer(); }); base.panne = 1; await prendre(paul, '.appareil[data-id=f2]'); check('photo pas partie : la tâche reste cochée et c’est dit', base.passages[1].statut === 'fait' && /pas|base/.test(await paul.innerText('#toast'))); base.panne = 0;
    await prendre(paul, '.appareil[data-id=f2]'); check('photo ajoutée après coup', Object.values(base.photos).some(x => x.passage === 'f2'));
    await clic(paul, '.coche[data-id=f1]'); check('décocher une tâche avec photo demande avant', base.passages[0].statut === 'fait' && await paul.locator('#feuille[open]').count() === 1); await clic(paul, '#feuille .fermer');
    await lise.evaluate(() => { vue = 'planning'; lundi = M.lundiDe(auj()); choisi = auj(); return lire(); }); await clic(lise, '.appareil[data-c=f1]'); check('la gestionnaire voit la photo de la tâche faite', await vue(lise, '#voir[open] img')); await clic(lise, '[data-a=fermerVoir]');
    await clic(lise, '.corps[data-id=f1]'); check('elle compare les deux photos côte à côte', await lise.locator('#feuille .photos .vig').count() === 2);
    if (process.env.ECRANS) { await vue(lise, '#feuille .photos>div:nth-child(2) img'); await lise.screenshot({ path: process.env.ECRANS + '/fiche.png' }); await lise.locator('#feuille').evaluate(d => d.close()); await lise.screenshot({ path: process.env.ECRANS + '/planning.png' }); await paul.waitForTimeout(3300); await paul.screenshot({ path: process.env.ECRANS + '/jour.png' }); await lise.evaluate(() => fTache('t2')); await lise.locator('#feuille').evaluate(d => d.scrollTop = 1e4); await lise.screenshot({ path: process.env.ECRANS + '/tache.png' }); await lise.evaluate(() => fVoir('modele', 't2')); await lise.screenshot({ path: process.env.ECRANS + '/voir.png' }); await lise.evaluate(() => { $('#voir').close(); fermer(); fFiche('f1'); }); }
    await clic(lise, '#feuille .photos>div:nth-child(2) .vig'); await clic(lise, '[data-a=oterPhoto]'); const une = Object.values(base.photos).some(x => x.passage === 'f1'); await clic(lise, '[data-a=oterPhoto]'); check('enlever une photo demande deux touches', une && !Object.values(base.photos).some(x => x.passage === 'f1'));
    await lise.evaluate(() => fermer()); base.photos = {}; base.passages = garde; base.config.taches = base.config.taches.filter(x => x !== neuve); await lise.evaluate(() => lire()); await paul.evaluate(() => lire()); }

  // consigne « aérer la pièce », réglée tâche par tâche ; modifier une tâche garde « qui commence »
  { const jj = new Date().toLocaleDateString('sv'), garde = base.passages, t2 = () => base.config.taches.find(x => x.id === 't2'); t2().debut = { lundi: L, qui: 'm1', jour: 2 }; base.passages = [{ id: 'g1', tache: 't2', jour: jj, membre: 'm2', statut: 'a_faire' }, { id: 'g2', tache: 't3', jour: jj, membre: 'm2', statut: 'a_faire' }];
    await lise.evaluate(() => { vue = 'gerer'; sous = 'taches'; return lire(); }); await clic(lise, '[data-a=tache][data-id=t2]'); await clic(lise, '[data-n=aerer][data-v=true]'); await clic(lise, '[data-a=okTache]');
    check('aérer : réglé sur la tâche, sans perdre « qui commence »', t2().aerer === true && t2().debut.qui === 'm1');
    await paul.evaluate(() => { vue = 'jour'; return lire(); }); check('aérer : rappelé dans la liste, seulement pour cette tâche', /Aérer/.test(await paul.locator('.corps[data-id=g1]').innerText()) && !/Aérer/.test(await paul.locator('.corps[data-id=g2]').innerText()));
    await clic(paul, '.corps[data-id=g1]'); check('aérer : la fiche donne la consigne', /ouvre la fenêtre/.test(await paul.innerText('#feuille'))); if (process.env.ECRANS) { await paul.screenshot({ path: process.env.ECRANS + '/aererfiche.png' }); await paul.locator('#feuille').evaluate(d => d.close()); await paul.screenshot({ path: process.env.ECRANS + '/aerer.png' }); await paul.evaluate(() => fFiche('g1')); } await clic(paul, '#feuille .fermer');
    delete t2().debut; delete t2().aerer; base.passages = garde; await lise.evaluate(() => { vue = 'planning'; return lire(); }); await paul.evaluate(() => lire()); }

  // « je ne peux pas » : la tâche change de jour, pas de personne, et un nouveau planning ne la redonne pas
  { const jj = new Date().toLocaleDateString('sv'), garde = base.passages, h = () => base.passages.find(p => p.id === 'h1'); base.passages = [{ id: 'h1', tache: 't2', jour: jj, membre: 'm2', statut: 'a_faire', souci: null }];
    await paul.evaluate(() => { fermer(); vue = 'jour'; return lire(); }); await clic(paul, '.corps[data-id=h1]'); const dit = await paul.innerText('#feuille'); if (process.env.ECRANS) await paul.screenshot({ path: process.env.ECRANS + '/report.png' });
    await clic(paul, '[data-a=souci]:has-text("temps")'); const dem = M.plus(jj, 1);
    check('reporter : le lendemain, toujours à la même personne', /reste à toi et passe à/.test(dit) && h().jour === dem && h().reporte_de === jj && h().membre === 'm2' && /elle reste à toi/.test(await paul.innerText('#toast')));
    await lise.evaluate(() => { fermer(); vue = 'jour'; return lire(); }); check('reporter : un simple report ne demande rien à la gestionnaire', !(await lise.evaluate(() => aRegler().some(x => /h1/.test(x.h)))));
    const pub = await lise.evaluate(j => { const d = M.lundiDe(j); generer(d, 2); const L = B.liste.filter(p => p.tache === 't2' && !doublon(p) && p.jour <= M.plus(d, 6)); return { n: L.length, b: M.bilan(D.config, d, [0, 1, 2, 3, 4, 5, 6].flatMap(i => passages(M.plus(d, i))).concat(D.passages.filter(p => p.reporte_de && p.jour > M.plus(d, 6))), auj()).manques.some(x => x.tache === 't2') }; }, jj);
    check('reporter : une nouvelle proposition ne la redonne pas, et ne la dit pas manquante', pub.n === 0 && !pub.b, JSON.stringify(pub));
    await lise.evaluate(() => { vue = 'planning'; dessiner(); }); await clic(lise, '[data-a=publier]'); await lise.waitForSelector('.bandeau', { state: 'detached' }); check('reporter : elle survit à l’envoi d’un planning', !!h() && h().membre === 'm2' && h().jour === dem);
    await paul.evaluate(() => lire()); await paul.evaluate(() => fFiche('h1')); if (process.env.ECRANS) await paul.screenshot({ path: process.env.ECRANS + '/reporte.png' }); await clic(paul, '[data-a=souci][data-v=""]'); check('reporter : on peut revenir au jour prévu', h().jour === jj && !h().reporte_de && !h().souci);
    base.passages = garde; await lise.evaluate(() => { vue = 'planning'; lundi = M.lundiDe(auj()); return lire(); }); await paul.evaluate(() => lire()); }

  // mettre l'appli sur l'écran d'accueil
  { const tel = async (ua, debut, ou = adr) => { const c = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: ua, serviceWorkers: 'block', hasTouch: true }), p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); await p.route(/supabase\.co/, r => { const a = r.request().postDataJSON(), q = base.config.membres.find(m => m.id === base.jetons[a.p_jeton]), n = r.request().url().split('mm_')[1]; r.fulfill({ json: !q && !['entree', 'connexion'].includes(n) ? { erreur: 'SESSION' } : rpc[n](a, q) }); }); if (debut) await p.addInitScript(debut); await p.goto(ou + '#maison=MAISON'); await p.waitForSelector('.qui'); return p; };
    const safari = (os, v) => `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${v} Mobile/15E148 Safari/604.1`, photo = (p, n) => process.env.ECRANS ? p.screenshot({ path: process.env.ECRANS + `/${n}.png` }) : 0;
    for (const [os, v, n, mot] of [['17_5', '17.5', 5, /Partager, en bas/], ['18_6', '26.0', 6, /trois points/], ['18_7', '27.0', 6, /trois traits/]].map(x => (x[2] = x[2] - (x[1] === '17.5' ? 1 : 0), x))) { const p = await tel(safari(os, v)); await photo(p, 'entree' + parseInt(v)); await clic(p, '.poser [data-a=installer]'); const t = await p.innerText('.gestes'); await photo(p, 'poser' + parseInt(v)); check(`iPhone, Safari ${parseInt(v)} : les bons gestes, et l’adresse de la maison gardée`, mot.test(t) && /écran d’accueil/.test(t) && await p.locator('.gestes li').count() === n && await p.evaluate(() => location.hash) === '#maison=MAISON', t); await p.context().close(); }
    { const p = await tel('Mozilla/5.0 (iPhone; CPU iPhone OS 27_3_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/451.3 Mobile/15E148 Safari/604.1'); await clic(p, '.poser [data-a=installer]'); const t = await p.innerText('.gestes'); await photo(p, 'poserGoogle');
      check('iPhone, ouvert dans l’appli Google : on envoie vers Safari, sans gestes impossibles', /Safari/.test(t) && !/Ajouter/.test(t) && await p.locator('#feuille [data-a=copierLien]').count() === 1, t); await p.context().close(); }
    const androide = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36', p = await tel(androide); await clic(p, '[data-a=jesuis][data-id=m3]'); await p.waitForSelector('nav button');
    await photo(p, 'jourandroid'); await clic(p, '.poser [data-a=installer]'); check('Android sans installation directe : les gestes', /trois points/.test(await p.innerText('.gestes'))); await photo(p, 'poserandroid'); await clic(p, '#feuille .fermer');
    await p.evaluate(() => { const ev = new Event('beforeinstallprompt', { cancelable: true }); ev.prompt = () => { window.demande = 1; }; ev.userChoice = Promise.resolve({ outcome: 'accepted' }); dispatchEvent(ev); }); await clic(p, '.poser [data-a=installer]');
    check('Android : le bouton ouvre l’installation du téléphone', await p.evaluate(() => window.demande === 1 && !$('#feuille').open)); await p.evaluate(() => dispatchEvent(new Event('appinstalled'))); check('une fois installée, le bouton disparaît', !(await p.locator('.poser').count()));
    await clic(p, '[data-a=profil]'); check('le bouton reste dans le profil', await p.locator('#feuille [data-a=installer]').count() === 1); await p.context().close();
    // l'adresse d'origine est dans le périmètre de l'appli sport : le bouton mène à l'adresse à part, sans se reconnecter
    const site = adr.replace('/menage/', ''), s = await tel(androide, null, site + '/mon-app-sport/menage/'); await clic(s, '[data-a=jesuis][data-id=m3]'); await s.waitForSelector('nav button');
    check('ancienne adresse : elle marche, et le lien à partager est le nouveau', await s.evaluate(() => lienMaison()) === site + '/menage-maison/#maison=MAISON');
    await clic(s, '.poser [data-a=installer]'); await s.waitForURL(/menage-maison/); await s.waitForSelector('nav button'); check('adresse à part : la personne est déjà connectée, avec le bouton', /Tom/.test(await s.innerText('h1')) && await s.locator('.poser').count() === 1);
    await s.evaluate(() => setTimeout(() => { const ev = new Event('beforeinstallprompt', { cancelable: true }); ev.prompt = () => { window.demande = 1; }; ev.userChoice = Promise.resolve({}); dispatchEvent(ev); }, 600)); await s.locator('.poser [data-a=installer]').click(); check('adresse à part : installation, même si le téléphone met un instant', await s.waitForFunction(() => window.demande === 1).then(() => true, () => false)); await s.context().close();
    const ip = await tel(safari('17_5', '17.5'), null, site + '/mon-app-sport/menage/'); await clic(ip, '.poser [data-a=installer]'); check('iPhone à l’ancienne adresse : les gestes, sans changer de page', await ip.locator('.gestes li').count() === 4 && /mon-app-sport/.test(ip.url())); await ip.context().close();
    const q = await tel(safari('17_5', '17.5'), () => Object.defineProperty(navigator, 'standalone', { value: true })); check('ouverte depuis son icône : rien à proposer', !(await q.locator('.poser').count())); await q.context().close(); check('ordinateur : pas de bouton', !(await lise.locator('.poser').count())); }

  // écran partagé (iPad)
  const jourJ = new Date().toLocaleDateString('sv'); base.passages.push({ id: 'e1', tache: 't4', jour: jourJ, membre: 'm3', statut: 'a_faire' }, { id: 'e2', tache: 't5', jour: jourJ, membre: null, statut: 'a_faire' });
  const ipad = await ouvrir('#ecran=MAISON'); await ipad.setViewportSize({ width: 1024, height: 768 }); await ipad.waitForSelector('.cols');
  check('écran : une colonne par personne, plus « À prendre », sans menu', await ipad.locator('.col').count() === 4 && await ipad.locator('#nav').isHidden());
  await clic(ipad, '.et[data-id=e1]'); check('écran : cocher signe pour la personne prévue', base.passages.find(p => p.id === 'e1').fait_par === 'm3');
  await clic(ipad, '.et[data-id=e2]'); await clic(ipad, '[data-a=eparqui][data-v=m1]'); check('écran : tâche à prendre, on demande qui l’a faite', base.passages.find(p => p.id === 'e2').fait_par === 'm1');
  check('écran : rien n’est gardé sur la tablette, tout tient dans la page', await ipad.evaluate(() => !localStorage.length && document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth));
  base.jetons = Object.fromEntries(Object.entries(base.jetons).filter(([, m]) => m !== 'ecran')); await ipad.evaluate(() => lire()); await ipad.waitForTimeout(300); check('écran : se reconnecte tout seul', await ipad.locator('.col').count() === 3 && Object.values(base.jetons).includes('ecran'));

  // la tablette s'allume avant le réseau : elle doit repartir seule, personne n'est là pour toucher « Réessayer »
  { const mur = await ouvrir('', () => { const vrai = setTimeout; window.setTimeout = (f, t, ...a) => vrai(f, t === 20000 ? 300 : t, ...a); }); let coupe = true, lus = 0; await mur.route(/mm_lire/, r => { lus++; return coupe ? r.abort() : r.fallback(); });
    await mur.evaluate(() => { location.hash = '#ecran=MAISON'; }); await mur.waitForFunction(() => /Pas de réseau/.test(document.body.innerText)); coupe = false;
    check('écran : le réseau revient, le planning s’affiche sans rien toucher', await mur.waitForSelector('.cols', { timeout: 3000 }).then(() => true, () => false), lus + ' essai(s)'); await mur.context().close(); }
  // dans une page d'une autre adresse (tableau Home Assistant), mémoire du navigateur interdite, aux deux adresses
  for (const dossier of ['/mon-app-sport/menage/', '/menage-maison/']) { const c = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, serviceWorkers: 'block' }), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { if (window !== top) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('interdit', 'SecurityError'); } }); });
    await p.route(/supabase\.co/, r => { const a = r.request().postDataJSON(), q = base.jetons[a.p_jeton] ? { id: 'ecran' } : null, n = r.request().url().split('mm_')[1]; r.fulfill({ json: !q && n !== 'ecran' ? { erreur: 'SESSION' } : rpc[n](a, q) }); });
    const cadre = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(`<body style="margin:0"><iframe style="border:0;width:100%;height:768px" src="${adr.replace('/menage/', dossier)}#ecran=MAISON"></iframe>`); }); await new Promise(r => cadre.listen(0, '127.0.0.1', r)); await p.goto(`http://127.0.0.1:${cadre.address().port}/`);
    const f = p.frameLocator('iframe'); const ok = await f.locator('.col').first().waitFor({ timeout: 5000 }).then(() => true, () => false); if (process.env.ECRANS) await p.screenshot({ path: process.env.ECRANS + `/ipad${dossier.length}.png` });
    check('écran dans le tableau Home Assistant : ' + dossier, ok && await f.locator('.col').count() >= 3); await c.close(); cadre.close(); }

  // rappels, avec un navigateur simulé (les vraies notifications passent par la fonction « rappels »)
  const tom = await ouvrir('#maison=MAISON', () => { const abo = { options: {}, endpoint: 'https://fcm.googleapis.com/x', toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'a', auth: 'b' } }), unsubscribe: async () => { cour = null; } }; let cour = null;
    const reg = { pushManager: { getSubscription: async () => cour, subscribe: async () => cour = abo } }; Object.defineProperty(navigator, 'serviceWorker', { value: { ready: Promise.resolve(reg), getRegistration: async () => reg, register: async () => reg } }); window.PushManager = window.PushManager || function () {}; window.Notification = { permission: 'granted', requestPermission: async () => 'granted' }; Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile' }); localStorage.setItem('menage_pose', '1'); });
  await tom.waitForSelector('.qui'); await clic(tom, '[data-a=jesuis][data-id=m3]'); await tom.waitForSelector('nav button'); await tom.route(/functions\/v1/, r => { base.essai = r.request().postDataJSON(); r.fulfill({ json: { ok: 1 } }); });
  const abo = async (m, s) => { for (let i = 0; i < 40 && !(base.abo && base.abo.p_matin === m && base.abo.p_soir === s); i++) await tom.waitForTimeout(100); return !!base.abo && base.abo.p_matin === m && base.abo.p_soir === s; };
  if (process.env.ECRANS) await tom.screenshot({ path: process.env.ECRANS + '/rappelcarte.png' });
  await clic(tom, '.poser [data-a=rappelOui]'); check('accueil : un geste active la relance de 16 h, avec un essai', await abo(null, 960) && base.abo.membre === 'm3' && !!base.essai);
  await tom.waitForSelector('#feuille [data-n=soir][aria-pressed=true]'); check('la carte de l’accueil disparaît une fois les rappels activés', await tom.locator('.poser').count() === 0);
  if (process.env.ECRANS) await tom.screenshot({ path: process.env.ECRANS + '/rappels.png' });
  await clic(tom, '[data-n=matin][data-v="480"]'); check('rappel du matin en plus, la relance reste', await abo(480, 960));
  await clic(tom, '[data-n=soir][data-v="1080"]'); check('heure de la relance changée', await abo(480, 1080));
  await clic(tom, '[data-a=rappelStop]'); check('rappels coupés sur ce téléphone', await abo(null, null));
  await tom.waitForSelector('#feuille [data-a=rappelOui]'); await clic(tom, '#feuille [data-a=rappelOui]'); check('rappels réactivés depuis le profil, à 16 h', await abo(null, 960));
  await tom.waitForSelector('#feuille [data-n=soir]');
  await clic(tom, '[data-a=quitter]'); await tom.waitForSelector('.qui'); check('changer de personne coupe les rappels du téléphone', base.abo.p_matin === null && base.abo.p_soir === null);
  { // installation : le navigateur reconnaît une appli à son « id », calculé à partir du nom de domaine seul (pas du dossier)
    const id = (dossier, f) => { const m = JSON.parse(fs.readFileSync(path.join(ROOT, f))), o = 'https://exemple.test', d = new URL(m.start_url, o + dossier).href; return m.id ? new URL(m.id, o).href : d; };
    const ids = [id('/menage-maison/', 'menage/manifest.webmanifest'), id('/mon-app-sport/menage/', 'menage/manifest.webmanifest'), id('/mon-app-sport/', 'manifest.webmanifest'), id('/mon-app-sport/solo/', 'solo/manifest.webmanifest')];
    check('Android : chaque appli et chaque adresse a sa propre identité, sinon le téléphone la croit déjà installée', new Set(ids).size === 4, ids.join(' ')); }
  check('iPhone : le manifeste garde l’adresse d’invitation (pas de start_url)', !JSON.parse(fs.readFileSync(path.join(ROOT, 'menage/manifest-ios.webmanifest'))).start_url);

  // l'installation technique des rappels n'aboutit jamais : on le dit, et l'appli continue de répondre
  { const p = await ouvrir('#maison=MAISON', () => { const vrai = setTimeout; window.setTimeout = (f, t, ...a) => vrai(f, t === 10000 ? 300 : t, ...a); Object.defineProperty(navigator, 'serviceWorker', { value: { ready: new Promise(() => {}), getRegistration: async () => undefined, register: async () => { throw new Error('non'); } } }); window.PushManager = window.PushManager || function () {}; window.Notification = { permission: 'granted', requestPermission: async () => 'granted' }; });
    await p.waitForSelector('.qui'); await clic(p, '[data-a=jesuis][data-id=m3]'); await p.waitForSelector('nav button'); await clic(p, '[data-a=profil]'); await clic(p, '#feuille [data-a=rappelOui]'); await p.waitForTimeout(700);
    check('rappels impossibles : c’est dit, et les boutons répondent toujours', /pas accepté/.test(await p.innerText('#toast')) && await p.evaluate(() => !occupe && !LS.get('rappels'))); await p.context().close(); }

  base.jetons = {}; await lise.evaluate(() => lire()); await lise.waitForSelector('.qui'); check('accès retiré : retour à l’écran d’entrée', true);
  check('aucune erreur JavaScript', !errs.length, errs.join(' | '));
  await browser.close(); server.close();
  console.log(`\n${n - fails.length}/${n} vérifications réussies`); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
