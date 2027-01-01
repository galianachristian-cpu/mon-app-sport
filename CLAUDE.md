# Mon Programme : carnet de bord pour Claude

À lire en début de session. Ce fichier est public (dépôt GitHub) : **aucune donnée personnelle ou de santé ici** (poids, calories, e-mails, adresses).

## Le projet
- App web installable (PWA) en français pour un couple : sport, nutrition, budget courses, écran tablette (iPad).
- Profils : `user1` (« Moi », Chris) et `bea` (Béa). Repas pris en commun (même plat, portions individuelles).
- Tout est dans **`index.html`** (HTML, CSS et JavaScript, environ 9 000 lignes). Autres fichiers : `sw.js` (service worker et cache), `vendor/` (Firebase 9.22.0 et ZXing hébergés localement), `garage/` et `pompiers/` (mini-apps séparées), `tests/smoke.cjs`.
- Données : Firebase Firestore. `users/<profil>` (fiche de chaque profil), document foyer partagé (menus, échanges d'ingrédients, budget, Avent), `backups/` (copies hebdomadaires), `histarch/<profil>_<année>` (historique de plus de 12 mois).
- En ligne : https://galianachristian-cpu.github.io/mon-app-sport/ (GitHub Pages, publié à chaque fusion dans `main`).

- **`solo/`** : version « sport seul » pour une seule personne (sans nutrition, courses, budget, poids ni mode à deux), avec son propre compte et ses données à part (`solo/<compte>/…`). `solo/index.html` est **fabriqué** par `node tools/solo.cjs` à partir de `index.html` : ne jamais le modifier à la main. Accès : un compte Firebase + une fiche `soloAcces/<adresse e-mail du compte>` (voir `firestore.rules`, dont la liste d'adresses en ligne est plus longue que celle du dépôt). Ne pas écrire de prénom dans ce dossier. `solo/tuto.html` est le tuto interactif (écrit à la main) ; ses images `solo/tuto/*.webp` sont de vrais écrans de 390 × 844 : les refaire si ces écrans changent.

- **`menage/`** : « Ménage Maison », planning du ménage de la famille (4 personnes, une gestionnaire). Appli indépendante de Mon Programme : `index.html` (écrans), `moteur.js` (répartition des tâches, état des pièces), `sw.js`, `sql/` (scripts déjà exécutés), `fonctions/rappels.ts` (envoi des rappels, fonction Supabase « rappels », lancée toutes les 10 minutes). `#ecran=<code>` : écran partagé pour l'iPad (rien n'y est gardé ; iPad Air 2 sous iPadOS 15, donc vieux Safari). Données dans un projet Supabase **à part** (« Menage Maison »), accessibles seulement par les fonctions `mm_*` ; schéma `menage` fermé. **Ne jamais écrire ici** les prénoms, le code de la maison ni le lien d'invitation. Rythme `hebdo` : tâche confiée à une personne pour toute la semaine (un seul passage, rangé au dimanche ; rien à cocher, jamais en retard ni relancée). À chaque modification : augmenter `VERSION` dans `menage/index.html` et `menage-vN` dans `menage/sw.js`, puis `node tests/menage.cjs`.

## S'orienter dans le code
- **Carte complète : `docs/CARTE.md`** (sections avec leur ligne de début, sous-sections, noms des fonctions). La consulter avant de relire `index.html`, puis lire seulement la zone utile (Grep sur le nom de la fonction, puis Read avec offset).
- Après une modification de `index.html`, lancer **`node tools/carte.cjs`** : les tests échouent si la carte n'est plus à jour.
- Fonctions centrales : `save()` (copie locale puis envoi en ligne de `remoteSnap()`), `load()`, `applyDoc()`, `render()`, `evoAct()` (aiguillage de presque tous les boutons, `data-x`, `data-act`), `go(vue)`.
- Nutrition : `targets()`, `portion()`, `genPlan()`, `planBuild()`, `planOf()`, `budgetFit()`, `coursesList()`, `dayPortions()`.
- Sport : `viewSeance()`, `buildProgram()`, `applyCycle()`, `rotateWeek()`, `fullPlan()`, `hiitSeq()`, `pauseInfo()`, `repriseCheck()`.
- Défis de la caserne (appli ICP, profil Moi seulement) : `icpCard()`, `icpAdd()`, `icpSync()`. Connexion Supabase à part, faite une fois par appareil (`mp_icp`, mot de passe jamais gardé). Ce qui est coché part dans `defis_contrib` avec une note finissant par « 📱 <exercice> », relue avant chaque écriture pour ne rien compter deux fois. Règles (unités, binômes, vélo ÷ 3) à garder identiques à celles du dépôt gestion-icp-sdis34. Test : `node tests/icp.cjs`.
- iPad (mode écran, `EC`) : `ecRender()`, `ecPersonCol()`, `ecCookCol()`, `ecMealBtn()` ; clics par `data-ec`.
- Réglages appliqués une seule fois au chargement : fonctions `…Once()` appelées dans `load()` (ex. `beaKiwiOnce`, `etirOff`).

## Façon de travailler (convenue avec l'utilisateur)
1. Modifier `index.html`. Puis augmenter `APP_VERSION`, le cache dans `sw.js` (`mon-programme-vNNN`) et ajouter une entrée en tête de `NEWS` (texte en français pour l'utilisateur).
2. `node tools/carte.cjs`, puis `node tools/solo.cjs` (et le même numéro de version dans `solo/sw.js`).
3. Tests : servir le dossier (`npx http-server -p 8099 -s`), puis `NODE_PATH=/opt/node22/lib/node_modules node tests/smoke.cjs`, `node tests/solo.cjs` et `node tests/icp.cjs`. Ajouter un test pour chaque nouvelle fonction importante.
4. Commit sur la branche de travail, PR, puis **fusion** : l'utilisateur a autorisé la fusion sans attendre sa validation quand tout est vérifié.
5. Vérifier que la nouvelle `APP_VERSION` est bien en ligne, puis expliquer en français simple comment voir la nouveauté (fermer et rouvrir l'app ; sur l'iPad, « 🔄 Actualiser »).

## Pièges déjà rencontrés
- Noms de classes CSS déjà pris (`.lock`, `.duo`, `.ec-duo`…) : vérifier avec Grep avant d'en créer, et préfixer les nouvelles.
- `weekDates(wk)` ignore son argument : utiliser `wkDates(wk)`.
- Deux appareils ouverts en même temps : ne jamais écrire une fiche entière avec `DOC(id).set(...)`. Passer par `save()` ou `saveFoyer()`, qui relisent et fusionnent (`mergeDoc()`, `pushRemote()`, `pushFoyer()`). Une nouvelle liste où chacun ajoute des lignes doit être déclarée dans `MLISTS`.
- Accueil : la séance et son bouton restent en haut ; toute nouvelle carte secondaire va dans le bloc replié « Ma semaine et nous deux » (`more` dans `viewSeance()`).
- Foyer partagé : la version en ligne gagne toujours. `_off` et `foyerWaiting()` évitent d'afficher un menu fabriqué sur l'iPad avant le chargement.
- Plusieurs variables sont des `const` (`DOC`, `notifOk`, `budgetCfg`…) : dans les tests, simuler `db` ou `Notification` plutôt que les réassigner.
- Tests Playwright : cliquer via `evaluate`, bloquer les service workers si besoin, couper Firebase et les domaines externes avec `route`.
- Firebase limite une fiche à 1 Mo : c'est pour ça que l'historique ancien est rangé (`arcRun`, `arcLoad`, `remoteSnap`).
- La publication copie tout le dépôt sauf `CLAUDE.md`, `docs/`, `tools/`, `tests/` et `.github/` (voir `.github/workflows/pages.yml`).

## Préférences de l'utilisateur
- Réponses en français, franches, sans jargon. Une seule étape à la fois quand il doit faire une manipulation lui-même (captures d'écran à l'appui).
- Ne jamais demander de mot de passe ni de clé dans la discussion : il les tape lui-même sur ses appareils.
- Quand il demande « des idées », proposer une liste numérotée : il répond par numéros (ex. « 1.2.3.6 »).
- Il n'a pas voulu de Graphify dans le projet : une recherche directe et cette carte suffisent.

## Décisions déjà prises (ne pas revenir dessus sans qu'il le demande)
- Pas de sarrasin dans les recettes ; pas de kiwi pour Béa ; plus aucun étirement dans les séances de Chris (échauffement gardé).
- Dessert au déjeuner et au dîner à la place de la collation.
- Budget courses d'environ 90 € par semaine, prix « promos » ; batch cooking seulement s'il revient moins cher que les menus classiques.
- Poulet et viande hachée : 2 repas chacun par semaine au plus ; agneau une semaine sur deux (un repas au plus, jamais deux semaines de suite, décidé en décembre 2026).
- Féculents du soir (décembre 2026, à partir de la semaine 2026-W53, `FM_FROM`) : avec l'option, tous les féculents du dîner sont gardés en portion maîtrisée (moitié de la recette, quantité fixe) et les dîners ne sont plus filtrés. Avant cette semaine s'appliquait l'ancienne règle :
- Option « pas de féculents le soir » (décidé en décembre 2026, appliqué à partir de la semaine 2026-W50, `FC_FROM`) : un féculent indispensable au plat (`fecCore()` : pâtes d'une carbonara, pommes de terre d'une tortilla, pain des tartines…) est gardé en petite portion, prise sur le reste de l'assiette ; les autres féculents sont retirés et la fiche recette le signale (`noFecNote()`) ; les dîners proposés, y compris par l'ajustement au budget, évitent les plats à féculent indispensable (sauf le repas d'agneau).
- Abats (décembre 2026) : Chris aime tous les abats, Béa n'en mange pas. Plats d'abats (`ABATS`) au plus 2 repas par semaine ; `exclOf()` les retire toujours pour Béa, sa portion prend une autre viande (`SUBS`).
- Scanner de produits : note maison sur 100 à partir d'Open Food Facts, sans copier Yuka (ni nom, ni note, ni apparence).

## Projets en cours (hors de ce dépôt)
- Home Assistant installé sur une machine virtuelle de la Freebox : alarme et caméra Free Home connectées ; garage Refoss RSG100 (fabriqué par Meross) à ajouter avec HACS et Meross LAN. Avant de les afficher sur l'iPad, il faut un accès HTTPS à Home Assistant (Home Assistant Cloud recommandé). La clé d'accès ne devra jamais être dans le dépôt : elle sera saisie une seule fois sur l'iPad.
