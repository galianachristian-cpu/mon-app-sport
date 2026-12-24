// Fabrique solo/index.html : la version « sport seul », pour une seule personne, à partir de index.html.
// Lancer après chaque modification de index.html : node tools/solo.cjs   (les tests échouent si solo/ n'est plus à jour)
// Chaque retouche doit trouver son texte exact dans index.html : sinon le script s'arrête et dit laquelle revoir.
// Ne jamais modifier solo/index.html à la main.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');

function build(){
  let s = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const ver = +s.match(/const APP_VERSION = (\d+);/)[1];
  // sub : texte exact, présent une seule fois (n : nombre attendu) ; rx : expression régulière
  const sub = (name, a, b, n = 1) => { const c = s.split(a).length - 1; if (c !== n) throw new Error(`solo : « ${name} » trouvé ${c} fois au lieu de ${n}`); s = s.split(a).join(b); };
  const rx = (name, re, b) => { if (!re.test(s)) throw new Error(`solo : « ${name} » introuvable`); re.lastIndex = 0; s = s.replace(re, b); };
  // off : la fonction reste là, mais répond tout de suite « rien » (val)
  const off = (name, val) => { const m = [...s.matchAll(new RegExp('^((?:async )?function ' + name + '\\([^\\n]*?\\)\\s*\\{)', 'gm'))]; if (m.length !== 1) throw new Error(`solo : fonction ${name} trouvée ${m.length} fois`);
    const i = m[0].index + m[0][0].length; s = s.slice(0, i) + ` return ${val}; ` + s.slice(i); };

  /* ---------- données à part ---------- */
  // réglages et copies de l'appareil : autres noms que l'appli du foyer (même site, donc même mémoire de navigateur)
  s = s.replace(/\bmp_(?=[a-z])/g, 'solo_').replace(/mp-livre-ph/g, 'solo-livre-ph');
  // connexion à part (sinon l'appli reprendrait le compte déjà ouvert dans l'appli du foyer)
  sub('app Firebase', 'firebase.initializeApp(firebaseConfig);', "const fbApp = firebase.initializeApp(firebaseConfig, 'solo');");
  sub('auth', 'auth = firebase.auth();', 'auth = fbApp.auth();');
  sub('firestore', 'db = firebase.firestore();', 'db = fbApp.firestore();');
  // en ligne : tout est rangé sous solo/<compte>/…, le seul endroit que les règles ouvrent à ce compte
  s = s.replace(/\bdb\.collection\(/g, 'COL(');
  sub('collections', "const DOC = (id) =>", "const COL = n => db.collection('solo').doc((auth && auth.currentUser && auth.currentUser.uid) || '_').collection(n);\nconst DOC = (id) =>");
  // réparation : ne vider que les copies de cette appli
  sub('caches', '(await caches.keys()).forEach(k => caches.delete(k))', "(await caches.keys()).filter(k => /^solo-/.test(k)).forEach(k => caches.delete(k))");

  /* ---------- une seule personne ---------- */
  rx('profils', /const PROFILES = \[[\s\S]*?\n\];/, "const PROFILES = [\n  { id:'solo', nom:'Moi', a1:'#34d399', a2:'#22d3ee' }\n];");
  rx('nouveautés', /const NEWS = \[\n[\s\S]*?\]\]\]\];(?=\n)/, `const NEWS = [\n  [${ver}, [['👋', 'Bienvenue', 'ton appli de sport : tes séances, tes charges et tes records']]]\n];`);
  sub('titre', '<title>Mon Programme</title>', '<title>Mon Sport</title>');
  sub('titre iPhone', 'content="Mon Programme"', 'content="Mon Sport"');
  sub('titre haut', '<h1>Mon Programme<small', '<h1>Mon Sport<small');
  sub('titre connexion', '<h2>Mon Programme</h2>', '<h2>Mon Sport</h2>');
  sub('déconnexion', 'Se déconnecter de Mon Programme', 'Se déconnecter de Mon Sport');
  rx('garage', /  <a class="pill garage"[^\n]*\n/, '');
  sub('texte profils', 'Chaque profil a son programme, ses charges et ses progrès.', 'Ton programme, tes charges et tes progrès sont à toi, rangés à part.');
  sub('toast connexion', 'retrouver tes séances et tes repas', 'retrouver tes séances');
  rx('mode écran', /const ecWanted = [^\n]*/, 'const ecWanted = () => false;');
  off('duoChallenges', "''");
  off('aventHtml', "''");
  off('defiCard', "''");
  off('defiLine', "''");
  s = s.replace(/Ma semaine et nous deux/g, 'Ma semaine en détail');

  // chacun crée son compte et choisit son mot de passe lui-même
  sub('bouton créer un compte', '<button type="button" class="cnx-lien" id="cnxOubli">', '<button type="button" class="cnx-lien" id="cnxCreer">Première fois ? Créer mon compte</button>\n    <button type="button" class="cnx-lien" id="cnxOubli">');
  sub('créer un compte', "  document.getElementById('cnxLocal').onclick = () =>", `  document.getElementById('cnxCreer').onclick = async ev => {
    const b = ev.currentTarget, m = document.getElementById('cnxEmail').value.trim(), w = document.getElementById('cnxMdp').value;
    if (!m || w.length < 8){ err('Écris ton adresse email et choisis un mot de passe d’au moins 8 caractères, puis touche encore « Créer mon compte ».'); return; }
    b.disabled = true; err('Création du compte…');
    try{ await auth.createUserWithEmailAndPassword(m, w); cacherConnexion(); suite(); setTimeout(() => toast('✅ Compte créé'), 800); }
    catch(e){ const c = e && e.code || '';
      err(/already-in-use/.test(c) ? 'Ce compte existe déjà : touche « Se connecter ».' : /invalid-email/.test(c) ? 'Cette adresse email n’est pas valable.' : /weak|password/.test(c) ? 'Mot de passe trop simple : choisis-en un plus long.' : /network/.test(c) ? 'Pas de réseau : réessaie quand tu es connecté.' : 'Création impossible pour l’instant. Utilise « Continuer sans connexion ».'); }
    finally{ b.disabled = false; }
  };
  document.getElementById('cnxLocal').onclick = () =>`);
  sub('texte connexion', 'Connecte-toi pour retrouver tes séances. Tes données ne sont plus lisibles sans ce compte.', 'Connecte-toi pour retrouver tes séances sur tous tes appareils.');

  /* ---------- pas de nutrition, de courses, de budget, de poids ni de calories ---------- */
  rx('bouton Nutrition', /  <button data-go="nutrition">[^\n]*\n/, '');
  sub('ordre des onglets', "['seance','semaine','nutrition','progres','chrono']", "['seance','semaine','progres','chrono']");
  sub('largeur onglets', 'grid-template-columns:repeat(5,1fr);height:66px', 'grid-template-columns:repeat(4,1fr);height:66px');
  sub('pastille onglets', 'left:0;width:20%;height:3px', 'left:0;width:25%;height:3px');
  rx('nutrition jamais prête', /const nutReady = [^\n]*/, 'const nutReady = () => false;');
  off('viewNutrition', "go('seance')");
  sub('menus au démarrage', "budgetOnce(); batchOnce(); invRollOnce(); if (view === 'nutrition') render(); setTimeout(menuAgendaSync, 3000);", '');
  off('menuAgendaSync', 'null');
  sub('onglet Corps', ",['corps','⚖️ Corps']", '');
  off('eatBurnCard', "''");
  off('weightGoal', 'null');
  off('kcalEst', '0');

  off('kcalBox', "''");
  rx('kcal de la machine (carte)', / \+ stepper\(i, 'k', lg\.k, 10, 'kcal'[^;\n]*;/, ';');
  sub('kcal de la machine (guidée)', " + big('k', num(lg.k), 10, 'kcal')", '');
  sub('courbe cardio', "if (K.length >= 2 || t === 'k')", "if (t === 'k')");
  sub('kcal par séance (Perfs)', 'if (kt) sum +=', 'if (0) sum +=');
  sub('kcal par exercice (Perfs)', 'return KL.length ? `<h3 class="sec">Calories par exercice', 'return 0 ? `<h3 class="sec">Calories par exercice');
  rx('note sur les kcal (Bilan)', /\$\{S\.est && S\.kc \? ' ≈ : calories estimées[^\n]*?: ''\}/, '');
  sub('objectif sans historique', "const names = [...new Set(hist.map(h => h.n))].filter(n => bestOf(n) > 0)", "const names = [...new Set(hist.map(h => h.n))].filter(n => bestOf(n) > 0); if (!names.length) return toast('Fais d’abord une séance : tu pourras viser un record ensuite'); names");
  sub('pas de rappel de pesée', 'eau:false, pesee:true', 'eau:false, pesee:false');
  off('eqCard', "''");
  off('yearBtns', "''");
  off('calCard', "''");
  sub('comparaison imagée', "b = eqOf(EQ_KC, kcal, seed + 'c')", 'b = null');
  // accueil
  rx('cartes de l’accueil', /const HOME_CARDS = \[[\s\S]*?\]\];/, "const HOME_CARDS = [['week', '🔥 Ma semaine', 'Flammes des jours et compteurs'], ['mus', '💪 Muscles du jour', 'La silhouette des muscles travaillés'], ['actions', '🎯 Mes 3 actions', 'Les actions de la semaine'], ['bilan', '📊 Bilan de la semaine', 'Le bandeau vers le bilan']];");
  rx('cartes masquées', /const hOn = [^\n]*/, 'const hOn = id => HOME_CARDS.some(c => c[0] === id) && !homeCfg().hide[id];');
  rx('réglages iPad et agenda', /    <div class="toggle"><span><b>🖥️ Mode écran[^\n]*\n    <div class="toggle"><span><b>📅 Agenda Google[^\n]*\n/, '');
  rx('compteur kcal de la semaine', /      \$\{tile\(kc\(kc0\), 'kcal'[^\n]*\n/, '');
  sub('kcal sous les flammes', "${x.n ? kc(x.kcal) : ''}", '');
  sub('grille des compteurs', '</style>\n</head>', '.wct{grid-template-columns:repeat(3,1fr)!important}.three.four{grid-template-columns:repeat(3,1fr)!important}\n</style>\n</head>');
  sub('séance oubliée', ', avec tes charges et tes calories.', ', avec tes charges.');
  sub('sans programme', '<b>Jour de repos ?</b><p>Ajoute un exercice pour ce jour si tu veux t’entraîner.</p>', '<b>${prog ? \'Jour de repos\' : \'Bienvenue !\'}</b><p>${prog ? \'Ajoute un exercice pour ce jour si tu veux t’entraîner.\' : \'Choisis tes jours, ton niveau et ton matériel : l’appli te prépare ta semaine.\'}</p>${prog ? \'\' : \'<button class="btn pri" data-act="coach" style="margin:10px 6px 0">🧠 Créer mon programme</button>\'}');
  rx('titres des jours', /const DAY_SUB = \[[^\n]*/, "const DAY_SUB = Array(7).fill('Libre');");
  sub('première ouverture', 'data = src.data || clone(DEFAULT_DATA);', 'data = src.data || {};');
  // progrès et bilans
  rx('kcal de la semaine (Progrès)', /<div class="stat"><span class="si">🔥<\/span><div class="v">\$\{kc\(k0\)\}[^\n]*\n/, '\n');
  sub('kcal par jour (Synthèse)', "kc(x.kcal) + ' kcal'", "'fait'");
  rx('compteur kcal (Synthèse)', /      \$\{big\(kcP \?[^\n]*\n/, '');
  rx('kcal par période', /<span><b>\$\{kc\(S\.kc\)\}<\/b><small>kcal<\/small>\$\{dl\(pc\(S\.kc, P\.kc\)\)\}<\/span>/, '');
  rx('kcal (Bilan)', /    <div class="stat"><span class="si">🔥<\/span><div class="v">\$\{S\.est && S\.kc[^\n]*\n/, '');
  rx('poids (Bilan)', /    <div class="stat"><span class="si">⚖️<\/span><div class="v">\$\{S\.w1[^\n]*\n/, '');
  sub('barres kcal (Bilan)', "<h3 class=\"sec\">Calories dépensées</h3><div class=\"card\">${bars('kc', '#fb923c', v => kc(v) + ' kcal')}</div>", '');
  sub('détail du jour', "${h.kcal == null ? '≈ ' : ''}${kcalOfH(h)} kcal", '');
  sub('kcal du jour', "🔥 ${kc(kcal)} kcal${kg ? ' · ' +", "${kg ? ");
  off('sameMonthLY', "''");
  rx('mois de l’année', /  return `<h3 class="sec">Calories par mois<\/h3>[\s\S]*?<\/div>\n/, '  return `');
  sub('objectif de poids', '<option value="__poids">⚖️ Mon poids de corps</option>', '');
  sub('texte objectifs', '(charge, répétitions, temps ou poids)', '(charge, répétitions ou temps)');
  rx('badges', /  \['pese','⚖️'[^\n]*\n/, '');
  sub('dernier badge', "s => s.plyo, 50],", "s => s.plyo, 50]");
  // bilan de la semaine : seulement le sport et le sommeil
  sub('score', '(.4 * sSeances + .25 * Math.min(1, nutPct / 100) + .15 * Math.min(1, eauAvg / g) + .2 *', '(.8 * sSeances + .2 *');
  rx('conseil eau', /  if \(eauAvg < g \* \.6\) tips\.push[^\n]*\n/, '');
  rx('action eau', /  if \(r\.eauAvg < r\.g \* \.7\) add\('eau'[^\n]*\n/, '');
  rx('action pesée', /  const nWeigh = [^\n]*\n/, '');
  rx('tuiles repas, eau, poids', /\$\{tile\(nutReady\(nut\) \? r\.nutPct[^\n]*'verres d’eau \/ jour'\)\}(\$\{tile\(r\.som != null [^\n]*?'sommeil moyen'\)\})[^\n]*<\/div>/, '$1</div>');
  rx('tendance du poids', /    <h3 class="sec">Tendance du poids<\/h3>[\s\S]*?<\/form><\/div>\n/, '');
  rx('formulaire de poids', /  \$\('#cibF'\)\.onsubmit = [^\n]*\n/, '');
  sub('bandeau bilan', 'Séances, nutrition, sommeil, poids et conseils', 'Séances, sommeil et conseils', 2);
  sub('carte bilan', 'Résumé, tendance du poids et conseils', 'Résumé et conseils');
  sub('sauvegardes', '(programme, séances, charges, nutrition, poids…)', '(programme, séances, charges…)');
  // rappels
  rx('rappels eau et pesée', /,\['eau','Boire de l’eau'[^\]]*\],\['pesee','Pesée du dimanche'[^\]]*\]/, '');
  // programme : pas d'objectif de poids, pas la caserne par défaut
  rx('objectifs', /const OBJ = [^\n]*/, "const OBJ = { maintien:['Être en forme','🙂'], muscle:['Force et muscle','💪'] };");
  sub('objectif par défaut', "(nut && nut.obj) || 'muscle'", "'maintien'");
  sub('matériel caserne', "caserne:'Caserne Cruzy / Quarante', ", '');
  sub('matériel par défaut', "(p.mat || 'caserne')", "(p.mat || 'pdc')");
  sub('niveau par défaut', "(p.niv || 'inter')", "(p.niv || 'deb')");
  sub('durée par défaut', '(p.dur || 60) === m', '(p.dur || 45) === m');
  sub('texte HIIT', 'Brûle plus de calories et améliore ton cardio, sans perdre ta muscu.', 'Des séances courtes et intenses pour le cardio.');
  sub('HIIT machines', '(machines de la caserne, kettlebell, poids du corps)', '(machines, kettlebell, poids du corps)');
  sub('bouton matériel', '<button type="button" class="btn sm" id="gPre">🚒 Matériel de la caserne</button>', '<button type="button" class="btn sm" id="gPre" hidden></button>');
  // WOD de la semaine : au poids du corps, sans charge ni machine imposée
  sub('WOD sans charge', "['machine', 'charge', 'haut', 'bas', 'core'].map", "['haut', 'bas', 'core'].map");
  // chronos : le WOD de la semaine et les minuteurs, sans les séances de la caserne
  rx('séance de garde', /    <a class="card garde-carte"[^\n]*\n/, '');
  rx('WOD caserne', /    <h3 class="sec">🚒 WOD caserne<\/h3>[^\n]*\n[^\n]*data-x="wodrand"[^\n]*\n/, '');

  /* ---------- fichiers communs : ceux du dossier parent ---------- */
  s = s.replace(/((?:src|href)=")((?:icon-|apple-touch-icon|vendor\/|awake\.|img\/|garage-icon))/g, '$1../$2').replace(/(["'])(icon-192-v2\.png|vendor\/zxing)/g, '$1../$2');
  rx('recettes', /<script src="recettes-saison\.js"><\/script>\n/, '');
  return s.replace('<!DOCTYPE html>', '<!DOCTYPE html>\n<!-- Fichier fabriqué par tools/solo.cjs à partir de index.html : ne pas modifier à la main -->');
}
module.exports = { build };
if (require.main === module){ const out = build(); fs.mkdirSync(path.join(ROOT, 'solo'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'solo/index.html'), out); console.log('solo/index.html : ' + out.length + ' caractères'); }
