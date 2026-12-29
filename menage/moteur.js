/* Ménage Maison : calculs purs (dates, répartition, état des pièces). Utilisé par index.html et par tests/menage.cjs. */
(function (G) {
  const JOUR = 864e5, PLEIN = 45;
  const num = s => Date.parse(s + 'T00:00:00Z') / JOUR;
  const iso = n => new Date(n * JOUR).toISOString().slice(0, 10);
  const plus = (s, n) => iso(num(s) + n);
  const jsem = s => (new Date(num(s) * JOUR).getUTCDay() + 6) % 7 + 1;      // 1 = lundi … 7 = dimanche
  const lundiDe = s => plus(s, 1 - jsem(s));
  const semaineNo = lundi => Math.round((num(lundi) - 4) / 7);              // numéro continu, sert aux tâches « toutes les N semaines »
  const periode = t => t.freq.t === 'jours' ? 7 / Math.max(1, t.freq.j.length) : t.freq.t === 'sem' ? 7 * t.freq.n : null;
  const absent = (m, jour) => (m.absences || []).some(a => a.du <= jour && jour <= a.au);
  const present = (m, jour) => !absent(m, jour) && (m.jours || [1, 2, 3, 4, 5, 6, 7]).includes(jsem(jour));
  const niveau = (m, comp) => { const n = (m.comp || {})[comp]; return n == null ? 2 : n; };  // 2 sait faire, 1 apprend, 0 on ne lui confie pas
  // « hebdo » : confiée à quelqu'un pour toute la semaine, sans jour ni validation. Un seul passage par semaine, rangé au dimanche.
  const hebdo = t => !!t.freq && t.freq.t === 'hebdo';
  const due = (t, lundi) => t.freq.t === 'jours' || hebdo(t) || (t.freq.t === 'sem' && (((semaineNo(lundi) + (t.dec || 0)) % t.freq.n) + t.freq.n) % t.freq.n === 0);

  // Pièce réservée (piece.pour : liste de personnes) : seules elles sont proposées pour ses tâches. Sans liste, tout le monde.
  const equipe = (cfg, t) => { const p = cfg.pieces.find(x => x.id === t.piece), L = p && p.pour ? cfg.membres.filter(m => p.pour.includes(m.id)) : []; return L.length ? L : cfg.membres; };

  /* Propose une semaine. histo : passages déjà connus (faits ou prévus). hasard : 0 à 1, pour obtenir une autre proposition. */
  function proposer(cfg, lundi, histo, aujourdhui, hasard) {
    // tâche.debut { lundi, qui, jour (facultatif, 1 à 7) } : cette semaine-là, c'est cette personne qui commence ; ensuite la tâche tourne comme prévu
    cfg = { ...cfg, taches: cfg.taches.map(t => t.debut && t.debut.lundi === lundi ? { ...t, qui: t.debut.qui, freq: t.debut.jour ? { ...t.freq, j: t.debut.jour } : t.freq } : t) };
    const gens = t => equipe(cfg, t).filter(m => (m.part == null ? 100 : m.part) > 0), out = [];
    const jours = [0, 1, 2, 3, 4, 5, 6].map(i => plus(lundi, i)).filter(j => j >= aujourdhui), fin = plus(lundi, 6);
    if (!jours.length) return out;
    const sem = {}, jr = {}, nb = {}, avant = {};
    const T = Object.fromEntries(cfg.taches.map(t => [t.id, t]));
    const compter = (m, t, j) => { sem[m] = (sem[m] || 0) + t.min; if (!hebdo(t)) jr[m + j] = (jr[m + j] || 0) + t.min; nb[m + t.id] = (nb[m + t.id] || 0) + 1; };
    const faits = histo.filter(p => p.jour >= lundi && p.jour <= fin && p.statut === 'fait');
    faits.forEach(p => T[p.tache] && compter(p.fait_par || p.membre, T[p.tache], p.jour));
    histo.filter(p => p.jour < lundi).sort((a, b) => a.jour < b.jour ? -1 : 1).forEach(p => { avant[p.tache] = p.fait_par || p.membre; });
    const poids = (m, t, j) => {
      const part = (m.part == null ? 100 : m.part) / 100;
      return ((sem[m.id] || 0) + t.min) / part + (jr[m.id + j] || 0) * .8 + (nb[m.id + t.id] || 0) * 6
        + (avant[t.id] === m.id && t.freq.t === 'sem' ? 25 : 0) + (niveau(m, t.comp) === 1 ? 8 : 0)
        + (t.min >= 30 && t.freq.t === 'sem' && ![3, 6, 7].includes(jsem(j)) ? 12 : 0) + (hasard ? G.Math.random() * 30 * hasard : 0);
    };
    // semaine entamée : on ne fait pas tenir sept jours de ménage dans ce qu'il en reste (au plus PLEIN minutes par personne et par jour)
    const plein = (m, t, j) => jours.length < 7 && t.freq.t === 'sem' && (jr[m.id + j] || 0) + t.min > PLEIN * (m.part == null ? 100 : m.part) / 100;
    const poser = (t, dates) => {
      if (t.qui === 'libre') return out.push({ tache: t.id, jour: dates[dates.length - 1], membre: null });
      let best = null, trop = false;
      const fixe = t.qui && t.qui !== 'auto' ? cfg.membres.find(m => m.id === t.qui) : null;
      (fixe ? [fixe] : gens(t)).forEach(m => dates.forEach(j => {
        if (absent(m, j) || (!fixe && (!present(m, j) || niveau(m, t.comp) === 0))) return;
        if (plein(m, t, j)) { trop = true; return; }
        const s = poids(m, t, j); if (!best || s < best.s) best = { s, m: m.id, j };
      }));
      if (!best && trop) return;
      if (!best) return out.push({ tache: t.id, jour: dates[0], membre: null, personne: true }); // personne de disponible : le gestionnaire tranche
      compter(best.m, t, best.j); out.push({ tache: t.id, jour: best.j, membre: best.m });
    };
    const dues = cfg.taches.filter(t => !t.sup && due(t, lundi)), ordre = t => (t.qui && t.qui !== 'auto' ? 0 : 1e4) - t.min;
    const une = [];
    dues.sort((a, b) => ordre(a) - ordre(b)).forEach(t => {
      if (t.freq.t === 'jours') jours.filter(j => t.freq.j.includes(jsem(j)) && !faits.some(p => p.tache === t.id && p.jour === j)).forEach(j => une.push([t, [j]]));
      else if (!faits.some(p => p.tache === t.id)) {
        if (hebdo(t)) return une.push([t, [fin]]);
        const voulu = t.freq.j ? jours.filter(j => jsem(j) === t.freq.j) : [];
        une.push([t, voulu.length ? voulu : jours]);
      }
    });
    // « une personne par semaine » : le suivant dans l'ordre de la famille ; ses jours d'absence vont à quelqu'un d'autre
    // … sauf celui qui a déjà son compte avec ce que lui seul peut faire (le linge, par exemple) : il passe son tour
    const seul = {}, partDe = m => m.part == null ? 100 : m.part;
    une.forEach(([t]) => { const L = t.qui && t.qui !== 'auto' ? cfg.membres.filter(m => m.id === t.qui) : t.qui === 'libre' ? [] : gens(t).filter(m => niveau(m, t.comp) > 0); if (L.length === 1) seul[L[0].id] = (seul[L[0].id] || 0) + t.min; });
    const charge = (m, t) => seul[m.id] && seul[m.id] + une.filter(u => u[0] === t).length * t.min > une.reduce((s, u) => s + u[0].min, 0) * partDe(m) / cfg.membres.reduce((s, x) => s + partDe(x), 0) + 15;
    const tenant = t => {
      const membres = gens(t), cette = histo.find(p => p.tache === t.id && p.membre && p.jour >= lundi && p.jour <= fin), dates = hebdo(t) ? jours : une.filter(u => u[0] === t).map(u => u[1][0]), n = membres.length;
      if (cette && membres.some(m => m.id === cette.membre)) return cette.membre;
      const vieux = histo.filter(p => p.tache === t.id && p.jour < lundi && p.membre).sort((a, b) => a.jour < b.jour ? 1 : -1), der = vieux.length ? lundiDe(vieux[0].jour) : null, nb = {};
      vieux.filter(p => p.jour >= der).forEach(p => { nb[p.membre] = (nb[p.membre] || 0) + 1; });
      const dernier = Object.keys(nb).sort((a, b) => nb[b] - nb[a])[0], i = membres.findIndex(m => m.id === dernier);
      const rang = i >= 0 ? i + 1 : hasard ? G.Math.floor(G.Math.random() * n) : 0, tour = membres.map((_, k) => membres[(rang + k) % n]).filter(m => niveau(m, t.comp) > 0);
      const jrs = m => dates.filter(j => present(m, j)).length;
      return (tour.find(m => jrs(m) > dates.length / 2 && !charge(m, t)) || tour.find(m => jrs(m) > dates.length / 2) || tour.find(jrs) || {}).id;
    };
    const semaine = {}; dues.filter(t => t.qui === 'semaine' || (hebdo(t) && t.qui !== 'libre')).forEach(t => { const f = cfg.membres.find(m => m.id === t.qui); semaine[t.id] = f ? (jours.some(j => !absent(f, j)) ? f.id : null) : tenant(t); });
    for (let i = une.length - 1; i >= 0; i--) { const [t, d] = une[i], m = cfg.membres.find(x => x.id === semaine[t.id]), j = m && (hebdo(t) ? fin : d.find(x => present(m, x))); if (j) { compter(m.id, t, j); out.push({ tache: t.id, jour: j, membre: m.id }); une.splice(i, 1); } }
    // d'abord ce que peu de personnes peuvent faire : leur temps est compté avant de partager le reste
    const combien = t => t.qui && t.qui !== 'auto' ? 0 : gens(t).filter(m => niveau(m, t.comp) > 0).length;
    une.sort((a, b) => combien(a[0]) - combien(b[0]) || a[1].length - b[1].length || b[0].min - a[0].min);
    const debut = out.length; une.forEach(([t, d]) => { const n = out.length; poser(t, d); if (out[n]) out[n].dates = d; });
    equilibrer(out, debut);
    return out.map(({ dates, ...p }) => p);

    /* Améliore la proposition par petits échanges : même temps pour chacun (selon sa part), les tâches d'une même pièce
       ensemble, des journées comparables et variées (ni jour vide, ni jour réduit à une seule petite tâche
       ou à ce que cette personne est seule à savoir faire). */
    function equilibrer(L, debut) {
      const part = m => (m.part == null ? 100 : m.part) / 100, G0 = {}, alea = {};
      const base = faits.filter(p => T[p.tache]).map(p => ({ tache: p.tache, jour: p.jour, membre: p.fait_par || p.membre })), tout = base.concat(L), mobiles = L.slice(debut).filter(p => p.membre && p.dates);
      cfg.membres.forEach(m => { G0[m.id] = tout.filter(p => p.membre === m.id); });
      const juste = tout.reduce((s, p) => s + T[p.tache].min, 0) / Math.max(.01, cfg.membres.reduce((s, m) => s + part(m), 0)); // minutes pour une part entière
      const special = {}; cfg.membres.length > 1 && cfg.taches.forEach(t => { special[t.comp] ??= cfg.membres.filter(m => niveau(m, t.comp) > 0).length === 1; });
      const cout = (m, X) => {
        let s = 0, c = 0; const j = {}, k = {}, q = {}, g = {}, n = {}, autre = {};
        X.forEach(p => { const t = T[p.tache]; s += t.min; if (hebdo(t)) return; j[p.jour] = (j[p.jour] || 0) + t.min; k[t.comp] = (k[t.comp] || 0) + t.min; q[t.id] = (q[t.id] || 0) + 1; const lieu = t.piece + p.jour; g[lieu] = (g[lieu] || 0) + 1; n[p.jour] = (n[p.jour] || 0) + 1; if (!special[t.comp]) autre[p.jour] = 1;
          if (avant[t.id] === m.id && t.freq.t === 'sem') c += 300; if (niveau(m, t.comp) === 1) c += 150; if (t.min >= 30 && t.freq.t === 'sem' && ![3, 6, 7].includes(jsem(p.jour))) c += 200;
          if (hasard) c += (alea[t.id + m.id + p.jour] ??= G.Math.random() * 300 * hasard); });
        c += s * s * 2 / part(m) + Math.max(0, s - juste * part(m) - 10) ** 2 * 8; for (const x in j) c += j[x] * j[x] * .8 / part(m) + ((n[x] === 1 || !autre[x]) && j[x] < 30 ? 900 : 0);
        if (part(m) >= .5) jours.forEach(x => { if (!n[x] && present(m, x)) c += 1800; }); for (const x in g) c -= (g[x] - 1) * 350; for (const x in k) c += k[x] * k[x] * .3; for (const x in q) c += (q[x] - 1) * (q[x] - 1) * 60;
        return c;
      };
      const M0 = Object.fromEntries(cfg.membres.map(m => [m.id, m])), C = Object.fromEntries(cfg.membres.map(m => [m.id, cout(m, G0[m.id])]));
      const peut = (p, id, j) => { const t = T[p.tache], m = M0[id]; if (t.qui && t.qui !== 'auto') return id === t.qui && !absent(m, j); return gens(t).includes(m) && present(m, j) && niveau(m, t.comp) > 0; };
      const tient = (id, X) => jours.every(j => { const Y = X.filter(p => p.jour === j && !hebdo(T[p.tache])); return !Y.some(p => T[p.tache].freq.t === 'sem') || Y.reduce((s, p) => s + T[p.tache].min, 0) <= PLEIN * part(M0[id]); });
      const essayer = chg => { // chg : [[passage, membre, jour], …] ; garde si c'est mieux
        const av = chg.map(([p]) => [p.membre, p.jour]), qui = [...new Set(chg.flatMap(([p, m]) => [p.membre, m]))];
        const ens = qui.map(id => G0[id].filter(p => !chg.some(x => x[0] === p)).concat(chg.filter(x => x[1] === id).map(x => x[0])));
        chg.forEach(([p, m, j]) => { p.membre = m; p.jour = j; });
        const nv = qui.map((id, i) => cout(M0[id], ens[i])), gain = qui.reduce((s, id) => s + C[id], 0) - nv.reduce((a, b) => a + b, 0);
        const ok = gain > 1 && (jours.length === 7 || qui.every((id, i) => tient(id, ens[i])));
        if (!ok) { chg.forEach(([p], i) => { [p.membre, p.jour] = av[i]; }); return false; }
        qui.forEach((id, i) => { G0[id] = ens[i]; C[id] = nv[i]; }); return true;
      };
      const memeLieu = p => mobiles.filter(q => q.membre === p.membre && q.jour === p.jour && T[q.tache].piece === T[p.tache].piece);
      for (let tour = 0, mieux = true; mieux && tour < 30; tour++) {
        mieux = false;
        mobiles.forEach(p => cfg.membres.forEach(m => p.dates.forEach(j => { if ((m.id !== p.membre || j !== p.jour) && peut(p, m.id, j) && essayer([[p, m.id, j]])) mieux = true; })));
        // tout ce qu'une personne fait dans une pièce ce jour-là, d'un bloc
        mobiles.forEach(p => cfg.membres.forEach(m => p.dates.forEach(j => { const B = memeLieu(p); if (B.length > 1 && (m.id !== p.membre || j !== p.jour) && B.every(q => q.dates.includes(j) && peut(q, m.id, j)) && essayer(B.map(q => [q, m.id, j]))) mieux = true; })));
        mobiles.forEach((p, i) => mobiles.slice(i + 1).forEach(q => { if (p.membre !== q.membre && peut(p, q.membre, p.jour) && peut(q, p.membre, q.jour) && essayer([[p, q.membre, p.jour], [q, p.membre, q.jour]])) mieux = true; }));
      }
    }
  }

  // Tâche propre à quelqu'un : toujours la même personne, ou une pièce réservée à certains.
  const propre = (cfg, t) => !t.sup && t.qui !== 'libre' && (cfg.membres.some(m => m.id === t.qui) || equipe(cfg, t).length < cfg.membres.length);
  /* Pose toutes seules les tâches propres d'une semaine, sans toucher à ce qui y est déjà. deja : tâches déjà traitées pour cette semaine
     (une tâche retirée par le gestionnaire ne revient pas). Utilisé par la fonction « completer » (menage/fonctions/). */
  function completer(cfg, lundi, passages, aujourdhui, deja) {
    const fin = plus(lundi, 6), la = passages.filter(p => p.jour >= lundi && p.jour <= fin);
    const voir = cfg.taches.filter(t => propre(cfg, t) && due(t, lundi) && !deja.includes(t.id)), poser = voir.filter(t => !la.some(p => p.tache === t.id)).map(t => t.id);
    const histo = passages.filter(p => p.jour < lundi).concat(la.map(p => ({ ...p, statut: 'fait' }))); // ce qui est déjà posé compte dans l'équilibre
    if (!poser.length) return { taches: voir.map(t => t.id), passages: [] };
    // on calcule la semaine entière, pour tenir compte de ce que chacun aura à faire en plus, et on ne pose que les tâches propres
    const tout = proposer({ ...cfg, taches: cfg.taches.map(t => propre(cfg, t) && !poser.includes(t.id) ? { ...t, sup: true } : t) }, lundi, histo, aujourdhui);
    return { taches: voir.map(t => t.id), passages: tout.filter(p => poser.includes(p.tache)).map(({ tache, jour, membre }) => ({ tache, jour, membre })) };
  }

  /* Bilan d'une semaine. membres : minutes et nombre de tâches, comparés à la part juste (selon la part de chacun et ses jours d'absence).
     manques : tâches prévues par leur rythme mais pas posées (jours restants) ; aPrendre : posées sans personne ; soucis : quelqu'un ne peut pas (une tâche reportée n'en est plus un).
     Une tâche reportée (reporte_de) compte pour le jour où elle était prévue.
     code : vide, manque (il reste à donner ou à régler), ecart (tout est donné mais quelqu'un en a trop ou pas assez), ok. */
  function bilan(cfg, lundi, passages, aujourdhui) {
    const js = [0, 1, 2, 3, 4, 5, 6].map(i => plus(lundi, i)), reste = js.filter(j => j >= aujourdhui), T = Object.fromEntries(cfg.taches.map(t => [t.id, t]));
    const la = passages.filter(p => T[p.tache] && p.jour >= js[0] && p.jour <= js[6]), qui = p => p.statut === 'fait' ? p.fait_par || p.membre : p.membre;
    const poids = m => (m.part == null ? 100 : m.part) * js.filter(j => present(m, j)).length, somme = cfg.membres.reduce((s, m) => s + poids(m), 0);
    const membres = cfg.membres.map(m => { const L = la.filter(p => qui(p) === m.id); return { id: m.id, n: L.length, min: L.reduce((s, p) => s + T[p.tache].min, 0) }; });
    const total = membres.reduce((s, m) => s + m.min, 0);
    membres.forEach((m, i) => { m.juste = somme ? total * poids(cfg.membres[i]) / somme : 0; m.ecart = Math.round(m.min - m.juste); });
    const prevu = p => p.reporte_de || p.jour, prevues = passages.filter(p => T[p.tache] && prevu(p) >= js[0] && prevu(p) <= js[6]);
    const manques = cfg.taches.filter(t => !t.sup && due(t, lundi)).map(t => {
      const L = prevues.filter(p => p.tache === t.id);
      return { tache: t.id, jours: t.freq.t === 'jours' ? reste.filter(j => t.freq.j.includes(jsem(j)) && !L.some(p => p.jour === j || prevu(p) === j)) : null, n: L.length || !reste.length ? 0 : 1 };
    }).map(x => x.jours ? { ...x, n: x.jours.length } : x).filter(x => x.n);
    const ouvertes = la.filter(p => p.statut !== 'fait'), aPrendre = ouvertes.filter(p => !p.membre), soucis = ouvertes.filter(p => p.membre && p.souci && !p.reporte_de);
    const nManque = manques.reduce((s, x) => s + x.n, 0), marge = Math.max(15, total / Math.max(1, cfg.membres.length) * .15);
    const code = !la.length ? 'vide' : nManque || aPrendre.length || soucis.length ? 'manque' : membres.some(m => Math.abs(m.ecart) > marge) ? 'ecart' : 'ok';
    return { code, membres, total, manques, nManque, aPrendre, soucis, marge };
  }

  /* Lumière d'une pièce : part de ses tâches faites depuis moins longtemps que leur rythme. */
  function etatPiece(cfg, piece, dernieres, aujourdhui) {
    let n = 0, ok = 0, vu = false;
    cfg.taches.filter(t => t.piece === piece && !t.sup && periode(t)).forEach(t => {
      const d = dernieres[t.id], p = periode(t);
      if (d) { vu = true; n++; if (num(aujourdhui) - num(d.jour) <= Math.max(1, p * 1.15)) ok++; }
      else if (p <= 7) n++;
    });
    const r = n ? ok / n : 0;
    return { r, vide: !n, code: !n ? 'vide' : r >= .85 ? 'nickel' : r >= .4 ? 'moyen' : vu ? 'afaire' : 'attente' };
  }
  G.Moteur = { num, iso, plus, jsem, lundiDe, semaineNo, periode, absent, present, niveau, hebdo, due, equipe, propre, completer, proposer, bilan, etatPiece };
  if (typeof module !== 'undefined') module.exports = G.Moteur;
})(globalThis);
