# Carte du code de index.html

_Générée par `node tools/carte.cjs`, ne pas modifier à la main. 60 sections, 931 fonctions. Les numéros de ligne sont ceux du début de chaque section._

## Début du fichier (HTML et CSS) · ligne 1

## CONFIGURATION FIREBASE (inchangée : mêmes données qu'avant) · ligne 1325

Fonctions : `DOC`, `backupKey`

## BIBLIOTHÈQUE D'EXERCICES · ligne 1354

Fonctions : `homeHas`, `isBanned`, `canDo`, `altDoable`, `equipOf`, `gifOf`, `exVis`, `gifFail`, `pick`, `clone`

## CONSTANTES · ligne 1937

## ÉTAT — champs historiques (data, done, logs) gardés à l'identique · ligne 1950

Fonctions : `$`, `noTag`, `esc`, `safeGet`, `safeSet`, `todayIdx`, `ymd`, `isoWeek`, `wkOf`, `dayTitle`, `num`, `fr`, `typ`, `topReps`, `incOf`, `barLoads`, `availW`, `snapW`

## SAUVEGARDE (Firebase + copie sur l'appareil) · ligne 2014
- sauvegardes automatiques : une copie complète par semaine, en ligne (8 semaines gardées)

Fonctions : `setStatus`, `savePillTap`, `diagTest`, `sheetDiag`, `snapshot`, `plainObj`, `fsEnc`, `fsDec`, `hasNested`, `richness`, `localNewer`, `gardeImport`, `applyDoc`, `pbKey`, `cleanDoc`, `hasDoc`, `eqv`, `eqDoc`, `canon`, `dOf`, `mergeList`, `merge3`, `mergeDoc`, `setBase`, `markDirty`, `applyMerged`, `mergeIn`, `syncWrite`, `syncQueue`, `syncLater`, `syncOk`, `paintSync`, `quietGet`, `syncBack`, `fetchDoc`, `load`, `retrySync`, `ARC`, `hKey`, `arcCutOf`, `remoteSnap`, `arcLoad`, `arcRun`, `bkSum`, `bkWrite`, `autoBackup`, `sheetBackups`, `bkRestore`, `pushRemote`, `save`, `flushSave`

## PROFILS ET MODE DUO · ligne 2383
- quoi de neuf : affiché une fois après chaque mise à jour, et depuis la fenêtre des profils

Fonctions : `otherProfile`, `loadOther`, `applyProfileTheme`, `switchProfile`, `sheetNews`, `newsCheck`, `sheetProfiles`

## CALCULS : séries, volume, records, progression · ligne 2569

Fonctions : `keyOf`, `okVal`, `setsOf`, `volOf`, `bodyKg`, `kcalEst`, `kcalOfH`, `kcalVal`, `bestKcal`, `sugK`, `adviceK`, `adviceC`, `scoreOf`, `unitOf`, `histOf`, `lastOf`, `bestOf`, `lastTxt`, `advice`, `weekStats`, `fmtVol`

## OUTILS D'AFFICHAGE · ligne 2669

Fonctions : `toast`, `ring`, `mcol`, `fmtD`, `lineChart`

## VUE SÉANCE · ligne 2697

Fonctions : `duoLine`

## DEPUIS LA DERNIÈRE SÉANCE : jours écoulés, séances prévues manquées (les jours de repos ne comptent pas), · ligne 2708
- accueil personnalisable : cartes à afficher ou masquer (réglage gardé sur ce téléphone)

Fonctions : `planDayOf`, `lastSessDate`, `pauseInfo`, `pauseTxt`, `pauseSub`, `weekMiss`, `repriseCheck`, `repriseOn`, `pauseCard`, `streakDays`, `rings3`, `cumulOf`, `weekHero`, `homeCfg`, `hOn`, `homeCards`, `sheetHome`, `todayCard`, `dayMuscles`, `dayMusCard`, `viewSeance`, `sessStarted`, `exInfo`, `fplList`, `storyRow`, `stripRow`, `elapsed`, `stepper`, `openIdx`, `exCard`

## LECTURE DE L'ÉCRAN DES MACHINES : photo → chiffres (Tesseract, dans le téléphone) · ligne 2980
- IMPORT D'UNE CAPTURE FEELFIT (« Détails des indicateurs ») : chaque valeur est cherchée juste sous son intitul
- équilibre musculaire et fatigue

Fonctions : `loadTess`, `ocrStart`, `ocrPrep`, `ocrParse`, `feelNorm`, `feelParse`, `feelStart`, `feelRun`, `ocrRun`, `ocrApply`, `lowReps`, `stepW`, `feelRow`, `askFeel`, `hideFeel`, `setFeel`, `shortClear`, `shortSession`, `sheetCible`, `sheetShort`, `planSets`, `isFitProg`, `balanceIssues`, `balanceCard`, `balFix`, `fatigueSigns`, `fatigueCard`, `loadHelp`, `duoStats`, `duoChallenges`, `isPastDay`, `dayDate`, `startSession`, `record`, `setDone`, `logSet`, `sheetSet`

## BILAN DE FIN DE SÉANCE · ligne 3334
- silhouette des muscles (face / dos)
- récap de fin de séance façon « story »
- équivalences parlantes : poids soulevé en objets, calories en nourriture (ordres de grandeur)
- objectifs : charge, répétitions, secondes, cardio et poids, avec progression et date probable
- petits mots : écrits sur un téléphone, affichés en grand sur l'iPad (collection « mots » en ligne, une fiche p
- encouragements entre profils : chacun écrit dans son propre profil, l'autre le lit
- mon année en story

Fonctions : `bilanData`, `setsByMuscle`, `bodyMap`, `weekBodyCard`, `eqOf`, `agr`, `deOf`, `eqLine`, `eqNext`, `eqCard`, `perfTrend`, `dLong`, `goalInfo`, `weightGoal`, `goalsCard`, `sheetGoal`, `mots`, `motOnline`, `motNom`, `motLive`, `motHeure`, `motWait`, `motsPaint`, `motsLoad`, `motSend`, `motVu`, `motDel`, `motCard`, `sheetMot`, `motEcHtml`, `dayLbl`, `otherSessions`, `cheerCard`, `yearData`, `storyYear`, `yearImage`, `yearBtns`, `storyRecap`, `storyGo`, `storyEnd`, `storyShare`, `kcalBox`, `sheetBilan`

## VUE PROGRAMME (+ rappels agenda) · ligne 3697

Fonctions : `viewSemaine`, `downloadFile`, `makeIcs`

## VUE PROGRÈS (stats, duo, courbes, corps, photos, séances) · ligne 3743
- défi du mois (Chris vs Béa) : même objectif pour les deux, un nouveau chaque mois
- records personnels
- bilan de la semaine en image
- calendrier de l'année : 12 mois, une case par jour, couleur selon la séance

Fonctions : `perfPts`, `viewProgres`, `duoCard`, `tabPerf`, `bilanRange`, `trimHist`, `monthTot`, `bilanStats`, `gauge`, `tabSynth`, `defiOf`, `monthName`, `deMois`, `defiRes`, `defiPalmares`, `defiBar`, `defiCard`, `defiLine`, `recEvents`, `tabRecs`, `fitText`, `shareCanvas`, `weekImage`, `eatBurnCard`, `calCard`, `sheetDay`, `synthCard`, `tabBilan`, `sameMonthLY`, `yearCards`, `tabSeances`, `lastComp`, `leanKg`, `compCard`, `tabCorps`, `bindCorps`, `idb`, `photoTx`, `photoAdd`, `photoDel`, `photoAll`, `shrink`, `sheetMesures`, `mesCard`, `phPoseOf`, `phWeight`, `phSil`, `phBeep`, `phStop`, `phSave`, `phGuided`, `paintPhotos`

## CHRONO DE REPOS · ligne 4289

Fonctions : `fmtT`, `tick`, `paintTimer`, `countdown`, `cdShow`, `unlockAudio`, `startTimer`, `pauseTimer`, `resetTimer`, `addTime`, `alarm`, `viewChrono`, `viewRepos`

## FEUILLES : détail, édition, bibliothèque, confirmation · ligne 4362

Fonctions : `openSheet`, `closeSheet`

## PLUS FACILE / PLUS DUR : chaînes de progression (du plus facile au plus dur), changement pour aujourd'hui seulement · ligne 4367

Fonctions : `stepName`, `swapLevel`, `lvlBtns`

## WOD DE LA SEMAINE : le même pour toute la maison, 3 niveaux, tableau des scores · ligne 4394

Fonctions : `weekWod`, `wodLine`, `wodKey`, `wodBestOf`, `weekWodCard`, `wwStart`

## FICHE TECHNIQUE : muscles principaux et secondaires, étapes numérotées · ligne 4439

Fonctions : `musclesOf`, `techCard`, `sheetDetail`, `sheetEdit`, `sheetLib`, `replaceEx`, `sheetConfirm`, `sheetTitle`, `remapKeys`, `moveEx`, `reorderEx`, `dragPaint`, `dragEnd`, `delEx`

## CALENDRIER DE L'AVENT SPORTIF (1er → 24 décembre) : un défi par jour, à cocher chacun, partagé (foyer.avent) · ligne 4610

Fonctions : `aventKey`, `aventOf`, `aventToggle`, `aventScore`, `aventHtml`

## QU'EST-CE QU'ON MANGE CE SOIR ? on coche ce qu'on a, l'appli propose les plats qui collent · ligne 4634

Fonctions : `frigoResults`, `frigoHtml`, `frigoSet`, `sheetFrigo`, `frigoAct`, `ecOpenFrigo`

## COURSES À LA VOIX : « du lait, des œufs et du café » → 3 articles ajoutés · ligne 4667

Fonctions : `dictate`, `splitItems`, `voiceAdd`

## CONFETTIS · ligne 4685

Fonctions : `confetti`

## NUTRITION — ALIMENTS (valeurs pour 100 g, poids cru / sec, moyennes type table Ciqual) · ligne 4696

Fonctions : `cuitG`, `isMix`, `isDs`, `offPlate`, `plateG`, `plateSide`, `cuitTxt`, `R`, `phImg`, `recHero`, `dessertOn`, `mealsOf`, `mealShare`, `fecSide`, `fecCore`

## NUTRITION — CALCULS · ligne 5113
- D'où viennent les chiffres : références scientifiques et règles pratiques

Fonctions : `hashN`, `rng`, `curWk`, `weekDates`, `ctxOf`, `nutReady`, `weightOf`, `sessionKcal`, `targets`, `weightProj`, `projTxt`, `strengthTrend`, `goalBox`, `nutCoach`, `autoAdjust`, `sheetSources`, `nutCoachCard`

## NUTRITION — MENUS ET PORTIONS · ligne 5253
- INVENTAIRE : frigo, congélateur, placard
- PRODUITS DE SAISON (France) : fruits et légumes frais, mois où on les trouve en saison ; surgelés, conserves e

Fonctions : `exclOf`, `subFor`, `convert`, `recipeOk`, `kcalOf`, `macrosOf`, `roundG`, `macroFix`, `portion`, `favOf`, `histSave`, `platsIn`, `platsOf`, `zoneDef`, `dayPlus`, `stockOk`, `stockMap`, `invUrg`, `weekUse`, `invRollOnce`, `pickW`, `recMac`, `monthOfWk`, `seasonOk`, `seasonal`, `protDense`, `genPlan`, `protOk`, `ridOf`, `feteApply`, `planOf`, `dayPortions`

## BUDGET — prix moyens en supermarché (€ par kg, poids acheté), modifiables avec les prix de son magasin · ligne 5488

Fonctions : `budgetCfg`, `priceDef`, `priceKg`, `costOf`, `eur`, `weekCost`, `budgetFit`, `bonsPlans`, `malinTips`, `malinCard`, `budgetCard`, `sheetPrices`, `awayRecOf`, `isAway`, `setAway`, `awayCount`, `sheetAway`, `sheetHaveQ`, `sheetStock`, `sheetInvAdd`, `offFood`, `offQty`, `invFromScan`, `stockReplan`, `awayChanged`, `FOYER_DEF`, `foyerIn`, `pushFoyer`, `loadFoyer`, `planBuild`, `batchOnce`, `budgetOnce`, `foyerWaiting`, `saveFoyer`

## NUTRITION — VUES · ligne 5800

Fonctions : `kc`, `qty`, `viewNutrition`, `journalOf`, `eatenTotals`, `tipsFor`, `macroBar`, `nutJour`, `sameDish`, `duoTable`, `duoBlock`, `mealCard`, `bindJour`, `foodIco`, `recTimes`, `recTimeCell`, `noFecNote`, `recSteps`, `sheetRecette`, `swapWho`, `swapAlts`, `swapApply`, `swapReset`, `sheetSwap`, `changeMeal`, `sheetOther`, `trimJournal`

## VITAMINES, MINÉRAUX ET PROTÉINES PAR REPAS · ligne 5984
- liste de courses en PDF : pages A4 dessinées puis assemblées en PDF (hors ligne, sans service externe)
- MODE MAGASIN : la même liste que le PDF, à cocher sur le téléphone ; cochée à deux (chaque case est enregistré

Fonctions : `refOf`, `microOf`, `dayMeals`, `portOf`, `portTxt`, `topFoods`, `microCard`, `sheetTop`, `protCard`, `nutSemaine`, `nutSemaineNext`, `sheetRecNext`, `coursesList`, `nutCourses`, `coursesText`, `pdfFromJpegs`, `rayOrder`, `byAisle`, `sheetAisles`, `shopKeyCk`, `shopPull`, `shopRender`, `shopOpen`, `shopClose`, `coursesPDF`, `coursesSharePDF`, `bindCourses`, `nutProfil`, `bindProfil`

## COACH — GÉNÉRATION DU PROGRAMME ET RECALCUL HEBDOMADAIRE · ligne 6360
- programme vidé : jours de musculation sans aucun exercice de muscu
- chaque lundi : les exercices secondaires changent (les gros exercices tous les 4 semaines)
- SÉANCES TABATA (méthode décrite par docteur-fitness : 20 s à fond, 10 s de repos, 8 tours = 4 min ; on varie l
- SÉANCE COMPLÈTE GUIDÉE (Tabata ou HIIT) : échauffement → corps de séance → abdos → étirements, sans rien touch
- PROGRAMME 12 SEMAINES « jambes, hanches et silhouette » (PDF du 18 novembre 2026, Béa, version caserne)

Fonctions : `scheme`, `exFromLib`, `absFinisher`, `withAbs`, `animOnce`, `brokenDays`, `canRepair`, `repairProg`, `progFixCard`, `slotOf`, `rotPlan`, `rotateWeek`, `nextWeekPlan`, `sheetNextWeek`, `nextWeekCard`, `rotCard`, `tabEx`, `tabataSession`, `tabBlocks`, `tabSeq`, `tabSessCard`, `fullPlan`, `fullCard`, `fullRun`, `tabataRun`, `beaFitOnce`, `muscuCard`, `beaKcalOnce`, `beaPompesOnce`, `isP12`, `P12_PH`, `p12Phase`, `p12Week`, `P12_WALK`, `p12Build`, `beaP12Once`, `beaWeOnce`, `P12_WALKDAY`, `p12Steps`, `p12FatWeek`, `venueDay`, `venueOn`, `venueCan`, `homeDay`, `beaFatOnce`, `beaKcalCoach`, `p12AltLetter`, `beaAltOnce`, `beaP12Week`, `p12Best`, `p12MedCard`, `p12Card`, `sheetP12Bilan`, `beaNut1500Once`, `replaceBanned`, `banEx`, `beaKiwiOnce`, `isEtir`, `etirOff`, `beaBanOnce`, `hasAbs`, `absOnce`, `buildProgram`, `cycleIdx`, `applyCycle`, `stalled`, `coachWeekly`, `adaptBtns`

## SEMAINE AVEC 2 SÉANCES HIIT : jours choisis → HIIT, le reste de la muscu regroupé · ligne 6971
- séances HIIT guidées : une rotation de formats, 3 niveaux, pilotées par le minuteur
- HIIT MIXÉ : 4 blocs de formats différents, exercices variés qui changent chaque semaine (comme les Tabata)

Fonctions : `musOf`, `isHiitDay`, `hiitList`, `hiitEx`, `hiitBT`, `hiitOfDay`, `hiitSeq`, `hiitKey`, `hiitSessCard`, `hiitRun`, `hiitAfter`, `planHiit`, `sheetHiit`, `applyHiit`, `hiitCard`, `coachCard`, `sheetCoach`, `sheetGear`, `caserneChanges`, `adaptBanner`, `sheetAdapt`, `adaptCaserne`, `coachUndo`

## BILAN DE FORME (sommeil, énergie, courbatures, douleurs) · ligne 7273

Fonctions : `today`, `formeOf`, `formeMode`, `isTodayView`, `lightOn`, `modeToday`, `isSkip`, `effS`, `estMin`, `sugW`, `restoreTemp`, `applyPain`, `sheetForme`

## CALCULATEUR DE BARRE, 1RM ET ÉCHAUFFEMENT · ligne 7356

Fonctions : `plates`, `platesTxt`, `oneRM`, `warmup`, `wuTxt`, `barBox`

## SÉANCE GUIDÉE PLEIN ÉCRAN + VOIX · ligne 7390

Fonctions : `speak`, `nextIdx`, `sgoBtn`, `guideNext`, `startGuide`, `closeGuide`, `announceEx`, `guideRender`, `guideAction`, `afterSet`, `guideTick`, `guideTimerEnd`

## BADGES ET DÉFI DU MOIS · ligne 7492

Fonctions : `statsAll`, `checkBadges`, `tabBadges`

## EAU ET SOMMEIL · ligne 7530

Fonctions : `eauGoal`, `eauCard`, `bienCard`

## CODE-BARRES (Open Food Facts) ET ALIMENTS PERSO · ligne 7546

Fonctions : `addMyFood`, `mergeFoyerExtras`, `lookupBarcode`, `stopScan`, `loadZXing`, `scanDetector`, `normCode`, `startScan`

## SCANNER DE PRODUITS : fiche, note sur 100, alertes pour nous deux · ligne 7594

Fonctions : `addOf`, `nutriEst`, `scanScore`, `scoreLbl`, `nrm`, `scanExcl`, `scanGoal`, `offProduct`, `g1`, `scanCard`, `sheetScan`, `scanLook`, `scanAgain`, `scanShop`

## RECETTES PERSO · ligne 7706

Fonctions : `sheetRecipe`, `recettesCard`

## PROGRAMME EN PDF (impression) · ligne 7743

Fonctions : `printProgram`

## INSTALLATION (PWA) · ligne 7756

Fonctions : `installCard`

## THÈME CLAIR / SOMBRE · ligne 7769

Fonctions : `applyTheme`

## OUTILS COMMUNS (semaines, sons, plein écran) · ligne 7780

Fonctions : `wkDates`, `wkDiff`, `wkShift`, `fmtDur`, `fmtPace`, `mixAudio`, `beep`, `openFull`, `closeFull`

## BILAN DE LA SEMAINE (le dimanche) · ligne 7800
- plan d'action : 3 actions concrètes pour la semaine, suivies automatiquement

Fonctions : `weightTrend`, `weekReport`, `repSeen`, `reportDue`, `reportBanner`, `reportCard`, `nutWeek`, `weekActions`, `planOfWeek`, `actionProgress`, `actionsCard`, `sheetReport`

## MINUTEURS D'ENTRAÎNEMENT (HIIT, Tabata, EMOM, circuit) · ligne 7928
- mes WOD : WOD recopiés (Litobox, salle, collègue…), enregistrés avec leur nom et partagés avec l'autre profil

Fonctions : `itCfg`, `itLines`, `itSeq`, `wodRandom`, `wodLoad`, `wodScore`, `wodBest`, `wodSave`, `mwKey`, `mwList`, `mwDesc`, `mwAll`, `wodParse`, `sheetMyWod`, `sheetWodInfo`, `mwStart`, `myWodsCard`, `viewIT`, `itStart`, `itEnter`, `itTick`, `itCount`, `itRender`, `itAct`, `itLog`, `itFinish`

## COURSE ET MARCHE (GPS) · ligne 8156

Fonctions : `hav`, `runSec`, `runStart`, `runPos`, `runCur`, `runPaint`, `runKcal`, `runPause`, `simplify`, `runStop`, `traceSvg`, `viewRun`, `sheetRunDetail`, `loadLeaflet`, `runMap`

## SÉANCE EN DUO (un seul téléphone, chacun ses charges) · ligne 8250

Fonctions : `duoSug`, `startDuo`, `duoRender`, `duoAct`, `duoEnd`

## BATCH COOKING DU DIMANCHE · ligne 8321

Fonctions : `batchData`, `batchSteps`, `batchDefault`, `sheetBatch`

## RAPPELS (notifications + agenda) · ligne 8372

Fonctions : `remCfg`, `notifOk`, `remCard`, `notify`, `remCheck`, `remIcs`

## ONGLET CHRONO : repos, intervalles, course · ligne 8418

Fonctions : `chronoSeg`

## ACTIONS DES NOUVEAUTÉS · ligne 8424

Fonctions : `evoAct`

## PICTOGRAMMES ANIMÉS : un personnage qui fait l'exercice · ligne 8614

Fonctions : `pkJoints`, `pkPlace`, `pkLerp`, `pkFull`, `pkSvg`, `BENCH`, `pkKey`, `picto`

## ÉTIREMENTS : routine guidée selon les muscles travaillés · ligne 8841
- échauffement : 2 min de cardio léger puis mobilité des zones du jour

Fonctions : `stretchList`, `startStretch`, `warmZones`, `warmList`, `warmCardio`, `sheetWarm`, `sheetCool`

## DÉFIS DE LA CASERNE (appli ICP) : le défi en cours s'ajoute à l'échauffement ou à la séance, et ce qui est coché ici est compté là-bas · ligne 8881
- échanges avec l'appli ICP
- connexion, une seule fois
- ajouter le défi du jour, ou compter ce qui est déjà fait
- la carte sur l'accueil

Fonctions : `icpMoi`, `icpSes`, `icpKey`, `icpMulti`, `icpMac`, `icpGenre`, `icpExo`, `icpVal`, `icpNote`, `icpTag`, `icpDel`, `icpUndo`, `icpLater`, `icpFetch`, `icpAuth`, `icpJeton`, `icpApi`, `icpQui`, `icpSync`, `sheetIcp`, `icpOff`, `sheetIcpAdd`, `icpAdd`, `icpClean`, `icpCand`, `icpCompte`, `sheetIcpFait`, `icpRetire`, `icpCard`

## RENDU ET ÉVÉNEMENTS · ligne 9073

Fonctions : `wantAwake`, `vidAwake`, `syncAwake`, `render`, `go`, `drawRings`, `enterFx`, `tagStagger`, `countUp`, `inHScroll`

## VERROUILLAGE : code PIN par profil + Face ID / Touch ID · ligne 9257

Fonctions : `lockCfg`, `lockOf`, `lockPut`, `b64`, `unb64`, `pinHash`, `setPin`, `pinOk`, `bioAvail`, `bioEnroll`, `bioCheck`, `showLock`, `paintLock`, `hideLock`, `lockTry`, `lockBio`, `lockSection`, `pinForm`, `lockAction`

## CONNEXION : la base en ligne n'est lisible qu'avec ton compte. · ligne 9392

Fonctions : `attendreConnexion`, `afficherConnexion`, `cacherConnexion`, `seDeconnecter`

## BIBLIOTHÈQUE DE RECETTES (iPad) : les fiches papier de Béa rangées comme des livres · ligne 9447
- base en ligne
- affichage
- mode cuisine : une étape en très grand, l'écran reste allumé
- ajouter ou modifier une fiche
- gestes et boutons

Fonctions : `livNorm`, `livHash`, `livScale`, `livItems`, `livFav`, `livFilter`, `livIng`, `livOnline`, `livLoad`, `livPut`, `livDel`, `livPhoto`, `livPhotoPut`, `livShrink`, `livEl`, `livTitle`, `livFontWait`, `livBook`, `livDeco`, `livLot`, `livAdd`, `livMore`, `livShelves`, `livRender`, `livCur`, `livOpenHtml`, `livPhotoFill`, `livDays`, `livPlanHtml`, `livPutWeek`, `ecLoupe`, `livEcBtn`, `livToday`, `livCookHtml`, `livAwake`, `livFormHtml`, `livFormBind`, `livFormKeep`, `livGo`, `livOpen`, `livDice`, `livShake`, `livLoupe`, `livSwipe`, `livCookStep`, `livCookEnd`, `livClick`, `livShow`, `livClose`

## MODE ÉCRAN : tablette posée à la maison (cuisine, salon) · ligne 9840
- météo (Open-Meteo, gratuit, sans clé)
- repas
- colonnes sport
- brief du matin
- affichage
- séance faite : cocher depuis la tablette
- défis à deux et bilan de la semaine
- décongélation
- liste de courses
- minuteurs de cuisson (plusieurs à la fois)
- agenda Google (via un petit script Google à installer une fois)
- menus copiés dans l'agenda Google « Menus » (même script, doPost) : le brief du matin de Chris les lit
- séance guidée sur la tablette
- pesée
- recette pas à pas
- météo : créneau pour courir et alertes
- menu de demain (le soir)
- fêtes de fin d'année
- ménage de la maison (appli « Ménage Maison », dossier menage/)

Fonctions : `ecWanted`, `ecNom`, `ecPerson`, `ecStreak`, `ecSession`, `EC_WMO`, `ecMeteo`, `ecMeteoHtml`, `ecNextMeal`, `ecMealOf`, `ecWho`, `ecMealBtn`, `ecCookCol`, `ecStepsOf`, `ecOpenRec`, `ecOpenSwap`, `ecSwapDo`, `ecCloseRec`, `ecPersonCol`, `ecBrief`, `ecIsNight`, `ecHistOf`, `ecTick`, `ecDuoCol`, `ecBilanCol`, `ecThaw`, `ecThawHtml`, `ecShopData`, `ecOpenShop`, `ecFoyerEdit`, `ecTimerAdd`, `ecTimerDel`, `ecRing`, `ecTimersPaint`, `ecTimersTick`, `ecOpenTimers`, `doPost`, `ecAgendaUrl`, `ecAgendaLoad`, `menuNom`, `menuDetail`, `menuAgendaData`, `menuAgendaSync`, `menuSyncInfo`, `ecAgendaDay`, `ecEvTxt`, `ecAgendaHtml`, `sheetAgenda`, `ecGuide`, `ecRemote`, `ecWeightInfo`, `ecKg`, `ecOpenWeigh`, `ecStepMin`, `ecStepView`, `ecRunSlot`, `ecRunHtml`, `ecAlerts`, `ecAlertHtml`, `ecTomorrowMenu`, `ecCdTxt`, `ecNoelHtml`, `ecFete`, `ecDeco`, `menCode`, `menJour`, `menLier`, `menRpc`, `menAppel`, `menSync`, `menListe`, `ecMenageHtml`, `menTick`, `menPropre`, `menDemande`, `menRelier`, `menOuvrir`, `menFermer`, `ecRender`, `ecSync`, `ecStart`, `ecStop`, `ecLeave`, `ecShow`
