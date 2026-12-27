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
  const due = (t, lundi) => t.freq.t === 'jours' || (t.freq.t === 'sem' && (((semaineNo(lundi) + (t.dec || 0)) % t.freq.n) + t.freq.n) % t.freq.n === 0);

  // Pièce réservée (piece.pour : liste de personnes) : seules elles sont proposées pour ses tâches. Sans liste, tout le monde.
  const equipe = (cfg, t) => { const p = cfg.pieces.find(x => x.id === t.piece), L = p && p.pour ? cfg.membres.filter(m => p.pour.includes(m.id)) : []; return L.length ? L : cfg.membres; };

  /* Propose une semaine. histo : passages déjà connus (faits ou prévus). hasard : 0 à 1, pour obtenir une autre proposition. */
  function proposer(cfg, lundi, histo, aujourdhui, hasard) {
    const gens = t => equipe(cfg, t).filter(m => (m.part == null ? 100 : m.part) > 0), out = [];
    const jours = [0, 1, 2, 3, 4, 5, 6].map(i => plus(lundi, i)).filter(j => j >= aujourdhui), fin = plus(lundi, 6);
    if (!jours.length) return out;
    const sem = {}, jr = {}, nb = {}, avant = {};
    const T = Object.fromEntries(cfg.taches.map(t => [t.id, t]));
    const compter = (m, t, j) => { sem[m] = (sem[m] || 0) + t.min; jr[m + j] = (jr[m + j] || 0) + t.min; nb[m + t.id] = (nb[m + t.id] || 0) + 1; };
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
        const voulu = t.freq.j ? jours.filter(j => jsem(j) === t.freq.j) : [];
        une.push([t, voulu.length ? voulu : jours]);
      }
    });
    // « une personne par semaine » : le suivant dans l'ordre de la famille ; ses jours d'absence vont à quelqu'un d'autre
    const tenant = t => {
      const membres = gens(t), cette = faits.find(p => p.tache === t.id), dates = une.filter(u => u[0] === t).map(u => u[1][0]), n = membres.length;
      if (cette && membres.some(m => m.id === cette.membre)) return cette.membre;
      const vieux = histo.filter(p => p.tache === t.id && p.jour < lundi && p.membre).sort((a, b) => a.jour < b.jour ? 1 : -1), der = vieux.length ? lundiDe(vieux[0].jour) : null, nb = {};
      vieux.filter(p => p.jour >= der).forEach(p => { nb[p.membre] = (nb[p.membre] || 0) + 1; });
      const dernier = Object.keys(nb).sort((a, b) => nb[b] - nb[a])[0], i = membres.findIndex(m => m.id === dernier);
      const rang = i >= 0 ? i + 1 : hasard ? G.Math.floor(G.Math.random() * n) : 0, tour = membres.map((_, k) => membres[(rang + k) % n]).filter(m => niveau(m, t.comp) > 0);
      const jrs = m => dates.filter(j => present(m, j)).length;
      return (tour.find(m => jrs(m) > dates.length / 2) || tour.find(jrs) || {}).id;
    };
    const semaine = {}; dues.filter(t => t.qui === 'semaine').forEach(t => { semaine[t.id] = tenant(t); });
    for (let i = une.length - 1; i >= 0; i--) { const [t, d] = une[i], m = cfg.membres.find(x => x.id === semaine[t.id]), j = m && d.find(x => present(m, x)); if (j) { compter(m.id, t, j); out.push({ tache: t.id, jour: j, membre: m.id }); une.splice(i, 1); } }
    une.sort((a, b) => (a[0].qui && a[0].qui !== 'auto' ? 0 : 1) - (b[0].qui && b[0].qui !== 'auto' ? 0 : 1) || a[1].length - b[1].length || b[0].min - a[0].min);
    une.forEach(([t, d]) => poser(t, d));
    return out;
  }

  // Tâche propre à quelqu'un : toujours la même personne, ou une pièce réservée à certains.
  const propre = (cfg, t) => !t.sup && t.qui !== 'libre' && (cfg.membres.some(m => m.id === t.qui) || equipe(cfg, t).length < cfg.membres.length);
  /* Pose toutes seules les tâches propres d'une semaine, sans toucher à ce qui y est déjà. deja : tâches déjà traitées pour cette semaine
     (une tâche retirée par le gestionnaire ne revient pas). Utilisé par la fonction « completer » (menage/fonctions/). */
  function completer(cfg, lundi, passages, aujourdhui, deja) {
    const fin = plus(lundi, 6), la = passages.filter(p => p.jour >= lundi && p.jour <= fin);
    const voir = cfg.taches.filter(t => propre(cfg, t) && due(t, lundi) && !deja.includes(t.id)), poser = voir.filter(t => !la.some(p => p.tache === t.id)).map(t => t.id);
    const histo = passages.filter(p => p.jour < lundi).concat(la.map(p => ({ ...p, statut: 'fait' }))); // ce qui est déjà posé compte dans l'équilibre
    return { taches: voir.map(t => t.id), passages: poser.length ? proposer({ ...cfg, taches: cfg.taches.map(t => poser.includes(t.id) ? t : { ...t, sup: true }) }, lundi, histo, aujourdhui).map(({ tache, jour, membre }) => ({ tache, jour, membre })) : [] };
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
  G.Moteur = { num, iso, plus, jsem, lundiDe, semaineNo, periode, absent, present, niveau, due, equipe, propre, completer, proposer, etatPiece };
  if (typeof module !== 'undefined') module.exports = G.Moteur;
})(globalThis);
