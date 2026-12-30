# Patrium — contexte du projet

> Mémoire du projet pour Claude : ce qu'il faut savoir pour reprendre sans relire les conversations.
> Le code se lit par la carte graphify (`graphify-out/`). Le README (très détaillé) et `HORIZON_SPEC.md` font autorité.

## But et utilisateurs
Dashboard personnel de **gestion de patrimoine et de simulation financière** : livrets, PEA & bourse
(positions, plus-values après impôt, import PDF de relevés, alertes, heatmap), screener fondamental (6 recettes,
score sur 100), fiche financière avec historique des ratios, rééquilibrage, calendrier financier, simulation,
immobilier & crédit, objectifs datés. Module **Horizon** : assistant de simulation par IA agentive.
L'appli démarre vide (jeu d'exemple sur demande, annoncé comme inventé).

## Stack et déploiement
- React 19 + Vite 8 + Tailwind 3, recharts, lucide-react ; Vitest + Testing Library ; ESLint 9 **à zéro avertissement**.
- Backend : **quatre fonctions serverless Vercel seulement** dans `api/` (le plan Hobby en autorise 12) :
  `api/market.js` (routeur unique : quote, search, history, calendar, profile, fx, screen, fundamentals, rates, health, signaux, vad),
  `api/advisor.js` (Horizon, auth obligatoire), `api/resume.js` (résumés de publications, auth obligatoire),
  `api/parse-pdf.js` (relevés jusqu'à 12 Mo, auth obligatoire).
- `shared/` : code chargé à la fois par le navigateur et les fonctions (moteur Horizon, anonymiseur, adaptateurs de modèles).
- Données : `localStorage` + miroir Supabase `kv_store` si compte (RLS). Projet Supabase gratuit **`ekvkn…`, partagé avec
  Atlas et Tribus**. Sources : Yahoo Finance, info-financiere.gouv.fr (calendrier), Google Translate (descriptions).
  Horizon : Gemini par défaut, sinon Groq, sinon Ollama. Vercel Web Analytics.
- Production : **https://patriapp.vercel.app**, dépôt `matvanghe2-boop/patriapp` (**public**).
- Commandes : `npm run dev` (aperçu de l'appli Claude : port **5173**, **sans compte**, via le launch.json OneDrive), `npm run verify` (lint + tests + build),
  `npm run structure` (régénère `structure.txt`), `npm run univers`.
- Vérification imposée en fin de tour (hook global, `.claude/verify.json`) : `structure.txt` à jour, lint avec cache, seulement les tests liés aux
  fichiers non commités (`vitest run --changed`), puis build ; 20 à 40 s au lieu de ~5 min pour `npm run verify`
  (plus de 2 100 tests). La suite complète tourne dans la CI GitHub (`ci.yml`) à chaque push sur `main` et chaque PR.

## Architecture (repères)
- `src/` : écrans (`App.jsx`, `Dashboard.jsx`, `Bourse.jsx`, `Screener.jsx`, `FicheLigne.jsx`, `FinancialCalendar.jsx`,
  `RatesHub.jsx`, `SuiviDividendes.jsx`…), `storage.js`, `finance.js`, `resume.js`, `calendar.js`, `infoFinanciere.js`.
- `api/_lib/routes/` : quotas et durées de cache de chaque route du marché.
- `shared/analyse/` : moteur d'analyse des sociétés (`ANALYSE_SPEC.md` fait autorité, un test le compare au code). `node scripts/analyser-univers.mjs` écrit `public/analyse/` (tâche GitHub du
  dimanche, avec les univers), `node scripts/essai-passe.mjs` rejoue les notes sur le passé. Écrans : `src/components/analyse/`.
- `structure.txt` décrit l'arborescence (à régénérer après des ajouts).

## Décisions et ce qui a été écarté exprès
- **Confidentialité d'abord** : aucun montant, solde, quantité, PRU ni revenu n'est jamais envoyé ; `/api/*` ne reçoit que des
  tickers. Horizon reçoit un contexte **anonymisé** (pourcentages, base 100) ; le mode « montants réels » est désactivé par
  défaut, derrière un consentement, avec bandeau permanent et bouton « Voir ce qui est envoyé ».
- La synchro Supabase **n'est pas une sauvegarde** : l'export JSON est la seule copie de secours (rappel après 30 jours).
- **« Depuis le début » se mesure sur l'argent versé** (2026-12-29) : (valeur − versements nets) ÷ versements nets (`performanceSurInvesti`), donc latent, réalisé, dividendes et frais.
  Le rendement hors versements depuis le premier relevé trompait (+8,9 % pour +15,4 % gagnés) : il reste en petit dessous, et sert toujours aux autres périodes et à Comparer.
  Les taux par an, eux, partent de la valeur du premier relevé (`computeXIRR`) : les dates des versements d'avant sont inconnues.
- Corriger la poche cash crée un **ajustement de solde**, pas un versement (les versements entrent dans la performance).
- Variation du jour mesurée depuis la clôture de la veille de chaque ligne, pas depuis un relevé interne.
- Rééquilibrage par poids cibles ligne par ligne, qui remplace l'ancien simulateur d'ordre ligne à ligne.
- **Le journal d'opérations fait foi et est tenu en euros** ; une position garde PRU, cours et dividende dans sa devise de
  cotation. Toute écriture le fait rejouer en entier (`src/lib/rattrapage.js`) : la plus-value d'une vente vient du PRU à sa
  date, jamais de la position du jour. Les écritures déjà absorbées par la ligne de base ne sont pas réinterprétées.
  Afficher un prix : `prixEnDevise` ; une valeur : `valeurPosition` (convertie). Changer un achat en vente reste bloqué.
- **Taux fiscaux : une seule source, `shared/horizon.js`**, un taux de prélèvements sociaux par enveloppe (18,6 % ou 17,2 %).
  Aucun taux en dur dans un écran (`ratesCatalog.test.js`). CEL et PEL : sources contradictoires, justice.fr suivi.
- **Moteur d'analyse** (2026-12-28) : le code calcule, l'IA gratuite ne fait que relier des constats ; toute phrase avec un nombre inconnu ou un conseil est retirée. Sept notes par
  rang dans le secteur, **jamais de note globale** (elle égalerait une excellente société hors de prix et une médiocre bradée). Le relevé couvre tout l'univers : aucune requête ne
  dit ce qui est détenu. Rejouées sur le passé, six notes sur sept n'ont rien prédit : gardées comme description, l'écran le dit. Vérifier tout nouveau calcul sur un cas
  connu (un ETF World doit suivre les actions) : c'est ainsi qu'un décalage d'une semaine entre Paris et New York a été vu, que les tests ne montraient pas.
- **Exposition par zone** (2026-12-28, demande de l'utilisateur ; remplace « un bloc n'est jamais découpé au jugé ») : ce qu'une société ou un indice ne sépare pas est rangé dans les zones,
  d'après une base écrite dans le catalogue (`chiffreAffairesZones.js`, `compositionEtf.js`) et affichée sous « Sur quelles bases ». La part estimée est comptée et estompée ; la part publiée reste exacte.
  **La publication la plus récente d'abord** (demande du 2026-12-28) : neuf mois de 2026 pour VU, DG, SU et AI, même si le trimestriel détaille moins que le rapport annuel ; le dernier détail publié sert
  alors de clé. La part estimée monte donc (SU 42 %, AI 40 %, DG 21 %, VU 100 %). À refaire après chaque trimestriel : prochain passage fin février 2027.
- **Recherche** (2026-12-28) : valeurs européennes d'abord (`classementRecherche.js`), sur leur place principale ; un ticker américain tapé exactement reste premier. Vaut aussi pour la
  Watchlist et l'ajout d'une position. Une ligne allemande d'une société américaine n'est pas européenne.
- **Positions vendeuses** (2026-12-28) : la courbe seule, sans liste d'attaques ni résumé de rapport (« juste »). Source AMF, donc sociétés suivies par elle, à partir de 0,5 % du capital ;
  ailleurs, l'écran dit « autre régulateur », jamais « aucun vendeur ».
- **Mode discret** : tout montant personnel, quantité × prix comprise, porte `ghost-blur` (`modeDiscret.test.jsx`).
- **Performance en cinq parties** (demandé le 2026-12-22, après un premier refus) : une question par partie, une seule montée à la
  fois, dans l'adresse (`usePartie`, 3e segment du hash). Le chiffre d'abord, le texte de méthode replié (`Explication.jsx`) ou au clic
  (`ChiffresCles.jsx`) : ne pas remettre de paragraphe sous les cartes. Retiré exprès : le bouton « Avec / Sans dividendes » du
  graphique des indices, qui ne changeait que son propre texte (la courbe compte toujours les dividendes).
- **Écartés par l'utilisateur** (2026-12-22), ne pas reproposer : plusieurs comptes, bilan fiscal annuel, ordres en devise ; en 3D :
  téléscripteur, cloche, arbre, taureau et ours, ville. La boule de neige a été retirée : le sablier la remplace.
- **Objets en volume** (`src/components/volume/`), deux familles depuis le 2026-12-30 :
  - **Rendus dans Blender** (lingot, tirelire, balance, coffre, sablier, maison, boussole, décors, logo) : des calques WebP que des transformations CSS déplacent (`Rendu.jsx`,
    `rendus/`). Ni three.js ni WebGL. Pour en changer un : `scripts/blender/rendre.py` (ou `logo.py`), puis `livrer.py`. Caméra sans perspective exprès : les places calculées
    par Blender (`places.json`) restent exactes. Livrets turquoise et bourse or sur la balance, comme les piles d'à côté.
  - **3D directe** (montagne, globe, planètes, trieuse, médailles, piles) : three.js **0.128.0 exact** (le rendu validé sur maquettes change avec les versions), chargé à la demande et
    importé seulement dans ce dossier. Un seul contexte WebGL, recopié dans des canvas 2D. 30 images par seconde au plus, puis sommeil sans geste (`cadence.js`).
  - Pour les deux : rien ne bouge hors écran ; image fixe avec les animations coupées ; aucun chiffre ne vit seulement dans l'objet. Mode discret : étiquettes floutées, lingot
    « PATRIUM », coffre fermé. Écarté : garder les scènes en mémoire entre deux visites (réouverture déjà entre 24 et 106 ms).
- **Logo** (2026-12-30, choisi par l'utilisateur) : « A vert, deux tons », P en or brossé et émail vert. Le pingouin de l'en-tête vient d'Orbit : il ne se touche pas.
- **« Annuler » s'enregistre** : `usePersistentState` ignore l'état lu au chargement seulement tant que rien ne l'a remplacé. Avant
  un geste qui réécrit des données en masse : `copieAvant(raison)` (`gestesEnMasse.test.jsx`).
- **Alertes appli fermée sans serveur d'envoi** : le service worker est réveillé par le navigateur (`periodicsync`), donc Chrome et
  Edge avec l'appli installée seulement. Un vrai push demanderait de garder les seuils sur un serveur : non fait.
- **Fluidité** (2026-12-23), à ne pas défaire. `<main>` n'a pas de clé par onglet (elle remontait tout et renvoyait les notifications). Écrans et
  fenêtres passent par `differe` + `garder` : affichés du premier coup si leur code est déjà là, « Réessayer » sinon. Écrans longs par tranches (`ParTranches.jsx`),
  tout d'un coup dès que l'on descend. recharts seulement dans `components/graphes/` (`decoupage.test.js`). Dates triées par `ordre`, pas
  `localeCompare` (lent) ; un nom garde `localeCompare`. Réglages sur `<html>` en `useInsertionEffect`. Écarté : `<Activity>` pour garder les onglets en vie, qui rejoue `usePersistentState` (perte de données).
  Depuis l'audit : décor suspendu pendant le défilement (`decorCalme.js`) ; fond de page collant, jamais `background-attachment: fixed` ;
  opérations du compte enrichies au temps mort, l'accueil lit d'abord le résumé local `__resumeCompte` ; fragments groupés (`socle`, `accueil`), et le build
  échoue au-delà de 12 fichiers avant le premier écran ; le style d'un écran différé vit à côté de son composant (`feuilleDeStyle.test.js`).
- **Gestes dans les onglets** (2026-12-27), à ne pas défaire. Le geste s'affiche d'abord, l'écran suit : `useValeurDevancee` (`ui.jsx`) pour les sous-onglets, la période, l'échelle du
  compte et les champs de nombre. Un curseur (`SliderField`) est un champ NON contrôlé : le moindre rendu urgent annule le calcul en cours et fige les résultats. Un graphique sous un
  curseur se redessine quand le doigt marque une pause (`useValeurPosee`) ; décor et 3D se taisent pendant le geste (`decorCalme.js`), sauf « Remonter les années », qui pilote le sablier.
  recharts : jamais un repère par point. Des centaines de repères = un seul élément (`graphes/PastillesSurCourbe.jsx`), dans l'ordre reçu. Un axe de dates long reçoit `ticks={datesProposees(…)}` et la grille
  `sansColonnes` (`lib/axeDeDates.js`) : sinon recharts mesure à l'écran le texte de chaque jour, plusieurs secondes. Longues listes : `AuDefilement.jsx`, un
  lot puis la suite en descendant ou au bouton. Dates et montants répétés : `lib/formats.js`, jamais `toLocaleDateString` dans une boucle. L'œil : une classe sur `<body>` seulement (`montantsMasques.js`).
- **Ouvrir sans attendre le réseau** (2026-12-27), à ne pas défaire :
  - Service worker (v14) : la page gardée d'abord, la nouvelle en arrière-plan, puis le bandeau « Recharger ». Après une mise en ligne, l'ancienne version s'ouvre donc une fois
    (accepté par l'utilisateur). La nouvelle page n'est gardée qu'avec TOUT son code, onglets compris : le build en publie la liste (`/assets/code-….json`, désignée par
    `<meta name="code">`, qui sert de numéro de version). Sinon les onglets cassent hors ligne. En économie de données : seulement ce que l'appareil avait déjà.
  - Session : celle de l'appareil ouvre l'appli (`sessionLocale.js`), son renouvellement suit. « Se déconnecter » la retire ici même sans réseau.
  - Synchro : les dates d'abord, puis les seules valeurs qui diffèrent. On peut donc saisir avant que le cloud ait répondu : un **geste** (clic, frappe) est refait par-dessus la
    version de l'autre appareil ; une écriture automatique, elle, cède devant le cloud (`storage.test.jsx`, `storage.selective.test.jsx`).
- **Accueil en trois parties** (« Aujourd'hui », « Mon patrimoine », « À venir ») : chacune tient en quatre écrans de téléphone, la disposition choisie
  range les blocs à l'intérieur. **En-tête du téléphone : recherche, alertes, œil** ; tout le reste dans « Plus » (`enTete.test.jsx`).
- **Contexte en trois parts** : `useComptes`, `useBourse`, `useReglages` ; `usePatrimoine` reste la façade, mêmes valeurs. Un onglet reçoit ses données par
  `brancher` : un cours qui change ne redessine plus les autres. L'instantané de `contextes.test.jsx` date d'avant la coupe : ne jamais le régénérer.
- **Projections : « Prudent » par défaut** (frais 3 %, dividendes 2 %), « Moyen » et le taux mesuré au choix (`tauxProjection.js`).
- **Image à partager** : `preparerPartage` ne garde que des pourcentages et un indice base 100, `dessinerPartage` ne voit rien d'autre.
- Horizon : 9 jalons livrés, 543 tests, vérifié contre Gemini ; décisions actées au §12 de `HORIZON_SPEC.md`.

## État actuel
- **Nouveau logo et sept objets rendus dans Blender** (2026-12-30), **en ligne**. Icônes du site refaites, logo à la connexion, feuillet daté, drapeau d'objectif atteint, illustrations
  des écrans vides. Processeur ÷4, avant → après (`scripts/banc-objets.mjs`) : arrivée de la maison 556 → 0 ms de blocage ; au repos, coffre et sablier ne demandent plus aucune image ;
  planètes 46 → 0,4 % du processeur. 1,1 Mo d'images en tout, 300 Ko au plus par objet, chargées à la demande. L'ouverture de l'onglet Projet, elle, bloque toujours autour d'une seconde (÷4).
  Relecteur : refusé (porte du coffre affichée entrouverte pendant son chargement en mode discret, planètes éveillées 40 s, mesure de la maison fausse) ; corrigé, sans nouvelle relecture.
- **Trois ajouts à Bourse** (2026-12-28), livrés avec le moteur d'analyse : recherche européenne d'abord ; courbe des positions vendeuses sur la fiche d'une ligne, dans Marché et dans le
  dossier d'analyse (275 titres du fichier réel rejoués, aucun écart avec le total recalculé) ; zones estimées réunies aux zones publiées. Écrans vus à 375 et 1200 px, critiqués une fois puis corrigés.
- **Moteur d'analyse des valeurs** (2026-12-28) : livré par la branche `claude/moteur-analyse`. 736 sociétés sur 739 notées, 92 % des critères évaluables ; sur 24 valeurs
  fixes, 59,8 % avant, 97,5 % après. Écrans dans Bourse → Analyse (notes, dossier par valeur, sensibilités, fonds en double), rappel quand une note bouge. Modèle Groq par défaut remplacé (l'ancien est arrêté).
  Essai sur le passé : seule Dividende départage un peu (lien 0,032, t 3,0). Relecteur : refusé (dollar faux pour les titres en dollars, filtre de conseils troué,
  page de maintenance de l'AMF lue comme « aucun achat », rappel répété, plus de six valeurs hors univers sans dossier…) ; corrigé, un test par point, sans nouvelle relecture.
- **Gestes dans les onglets** (2026-12-27, « Fais les six ») : poussé sur `main`. Du doigt au CONTENU affiché, processeur ÷4, données inventées, avant → après : Performance
  7,3 à 8,3 → 1,6 à 2 s ; « Année » 6 → 0,6 s ; retour aux Opérations 5,1 → 0,9 s ; Journal 4,2 → 0,65 s ; courbe du patrimoine 2,5 à 6 → 0,4 à 0,6 s ; onglet allumé en 0,05 à 0,15 s ; œil dans
  Bourse 0,2 s ; curseurs 2 à 14 → 37 à 58 images par seconde (un passage sur deux à 24 pour « Versement mensuel »). **Cible manquée** : « Par poche » 0,6 à 1,2 s (6 avant) pour 0,5 visée.
  Le test de `accueil/parties.test.jsx` qui échouait le dimanche et le lundi est figé à un mercredi, avec l'accord de l'utilisateur (le « Point du dimanche » garde le doublon).
  Relecteur : refusé (temps mesurés à l'allumage et non au contenu, valeur d'un curseur perdue sur iPhone, lingot lisible 0,2 s) ; corrigé, un test par point, sans nouvelle relecture.
- **Ouverture, synchro et Simulation plus rapides** (2026-12-27) : poussé sur `main`. Mesuré sur build local, données inventées, page servie en 700 ms : ouverture sur PC
  1,25 → 0,8 s, processeur ÷4 4,7 → 3,8 s ; première arrivée sur Simulation ÷4 2,4 → 1,1 s. Écran de démarrage : départ en 250 ms, 450 ms au moins dès la deuxième
  ouverture du jour. Relecteur : refusé (saisie perdue pendant la synchro, onglets cassés hors ligne après une mise en ligne, déconnexion hors ligne) ; corrigé, un test
  par point, et rejoué dans un vrai Chrome. Le test « réseau rapide » de `serviceWorker.test.js` a été réécrit pour le nouveau comportement, avec l'accord de l'utilisateur.
- **Audit PA1 à PA16** (2026-12-25) : **en ligne**. Fluidité du téléphone, accueil en
  trois parties, en-tête sur une rangée, fond à la teinte de l'onglet, fraîcheur des données de marché, réunion des archives de deux appareils
  (`fusions.js`), point du dimanche (`semaine.js`, le dimanche et le lundi), image sans montant, taux prudent, visite de la démo.
- 2026-12-24, **en ligne** : modules Orbit 2.1.0 (l'écran de chargement part dès que la page est prête, 0,8 s au moins), cache `patrium-v11`. Patrium garde `manual` : il décide lui-même du départ.
- **Démo publique `/?demo`** (en ligne le 2026-12-24) : `src/lib/modeDemo.js` remplace le stockage du navigateur par une
  mémoire jetable avant tout le reste, coupe Supabase, les sauvegardes automatiques, les notifications et le dépôt des alertes de cours
  (ce cache est celui de la vraie appli) ; le jeu d'exemple est chargé avant le premier affichage.
  `modeDemo` doit rester le **premier import de `main.jsx`**. Modules Orbit 2.0.0 en même temps.
- **Ouverture et onglets accélérés** (2026-12-23, en ligne), mesurés par `node scripts/banc-fluidite.mjs <build> charge|onglets` : téléphone lent simulé,
  première ouverture 16,4 → 9 à 10 s, réouverture 13,4 → 5 à 6 s ; première visite d'un onglet 0,8 → 0,12 à 0,16 s.
- **Douze objets en volume** (2026-12-22, en ligne), de l'Accueil aux Badges. Tests : `lib/volume.test.js`, `lib/rendus.test.js`, `volume/*.test.*`.
  Dans `serieRelief`, `valeur` et `capital` se lisent, `crete` et `roche` se dessinent : ne pas les mélanger.
- **Performance découpée** (2026-12-22, `src/components/performance/`, en ligne) : 9,9 → 2,8 écrans de téléphone au plus ; `decoupage.test.jsx` retrouve chaque carte.
- **En ligne depuis le 2026-12-22** : résultat net par année, aperçu avant import (`ApercuImport.jsx`), « Anciens ordres à recalculer »
  (`reconstruction.js`), frais et impôt du rééquilibrage (impôt sur un CTO seulement), investissement programmé (`investissementProgramme.js`),
  fil de toutes les lignes (`FilGlobal.jsx`), alertes appli fermée (`alertesFermees.js` + `public/sw.js`).
- **Recalcul de l'historique** : il demande les cours des lignes soldées, saute un jour incomplet (ou une ligne soldée hors euro) et ne touche pas aux jours
  d'avant le dernier `AJUSTEMENT`. `RetablirHistorique.jsx` rend leur valeur d'origine aux relevés, et refuse la sauvegarde d'un autre portefeuille.
- **Sauvegarde hebdomadaire sans geste** (2026-12-22, `sauvegardeAuto.js`) : dossier choisi, sinon téléchargement (ordinateur).
  En plus, 10 copies internes (IndexedDB) : une par semaine, une avant chaque geste qui réécrit en masse.
- **Audit du 2026-12-22 en ligne** : un ordre antidaté qui prendrait les titres d'une vente est refusé, l'import PDF est réservé au compte connecté,
  un avertissement s'affiche si l'enregistrement local est refusé.
- **Résultat net par ligne** (2026-12-22) : réalisé + latent + dividendes, une seule fonction pour Performance, le Bilan et la carte TRI
  (`src/lib/resultatLignes.js`). Le pourcentage se rapporte à tout le capital engagé, titres vendus compris.
- **Fil d'actualité par action** dans Marché (2026-12-17) : mémoire `filActualite` (ajout seulement), alimentée par la fiche et par chaque
  synchro du calendrier ; résumé jamais automatique (`src/lib/useResumePublication.js`, partagé avec le calendrier).
- Sauvegarde : `publicationsResumees`, `calendrierDatesManuelles` et `filActualite` sont désormais exportés et
  effacés par « Réinitialiser ». `clesSauvegarde.test.js` refuse toute clé de `usePersistentState` qui ne serait
  ni dans `STORAGE_KEYS` ni dans `CLES_HORS_SAUVEGARDE` (avec sa raison).

## Tâche en cours
Aucune.

## Prochaines étapes / idées en attente
- À vérifier par l'utilisateur, logo et objets du 2026-12-30 : si les designs lui plaisent ; l'icône installée sur son téléphone ; la fluidité sur son téléphone (iPhone et Safari non essayés).
- Vus en passant, non corrigés : **en mode discret, le total au centre de l'anneau « Allocation d'actifs » reste lisible** (`RepartitionEtCourbe.jsx` : c'est un texte SVG, que
  `.ghost-blur` ne masque pas) ; Simulation affiche « 1.7000000000000002 % » au taux annuel d'un livret.
- À vérifier par l'utilisateur, trois ajouts du 2026-12-28 : la lisibilité du globe et de la courbe sur son téléphone ; l'ordre des résultats sur ses propres recherches.
- Vus en passant, non corrigés : dans la fiche d'une ligne, l'axe de « Un an de cours » écrit des euros sous un cours en dollars (Apple) ; le globe des zones ne montre qu'une étiquette à la fois
  et ne tourne qu'au clic sur une zone, ce que rien n'indique.
- Clé de VusionGroup (« Amériques et Asie-Pacifique », 97 % aux Amériques) : elle vient de la presse. La société ne sépare les deux nulle part (rapports, planches de l'assemblée et foire aux questions
  relus le 2026-12-28). Schneider a publié 2025 dans son nouveau découpage, mais sa page refuse la lecture automatique (403) : ne pas contourner.
- Import de relevés (`api/parse-pdf.js`) : passe encore un `Buffer` à `pdf-parse`. Un PDF de plus de 30 Ko se lit bien (21 sur 21), un tout petit peut échouer. Même remède, une ligne.
- Écarté par l'utilisateur (2026-12-28), ne pas reproposer : un signal quand une société publie un trimestriel plus récent que ses chiffres par zone.
- À vérifier par l'utilisateur, moteur d'analyse : la justesse des dossiers sur ses vraies lignes ; si la présentation lui plaît, sur son téléphone ; la lecture IA avec son compte, une fois en ligne ;
  la première exécution de la tâche GitHub du dimanche. À lui de dire s'il faut retirer les six notes que l'essai n'a pas démontrées (le plan disait « on la retire »).
- Écartés pendant le moteur d'analyse, ne pas réessayer : Google Actualités (flux réservé à un lecteur personnel), GDELT (429), Stooq (anti-robot), filings.xbrl.org (délais).
- À vérifier par l'utilisateur, audit PA1 à PA16 : la fluidité sur son téléphone et ses vraies données ; le fond de chaque onglet ; la découpe et l'ordre de
  l'accueil ; l'en-tête à trois boutons ; l'image à partager envoyée depuis son téléphone ; le point du dimanche, un dimanche ; les taux 3 % et 2 %.
- Étiquette 3D « Europe hors France » (`volume-etiquette`) : dépasse de 21 px à droite sur téléphone, déjà le cas avant le moteur d'analyse.
- PA2 : la réouverture ne lit plus toutes les opérations du compte ; la première ouverture, et la première après une mise à jour, les lisent encore avant d'afficher.
- `Bourse.jsx` passe aux cartes de positions un `evenementsMarche` que rien ne remplit : le brancher sur `rendezVousDeMarche` (`echeances.js`), comme l'accueil.
- Défauts d'écran d'avant l'audit, vus en le relisant, non corrigés : dans « Ce qui a fait bouger le patrimoine », l'axe part de 0 et écrase les variations, et un
  marché en baisse est tracé en vert ; la courbe du patrimoine net passe derrière « Taux d'épargne » ; mois et montants se touchent sur les petits graphiques
  du téléphone ; « Taux d'épargne mensuel » affiche des euros ; la légende de l'objectif dit « Zone colorée » pour une ligne jaune ; dans la
  rétrospective, le choix de l'année touche la croix.
- À vérifier par l'utilisateur, ouverture et synchro du 2026-12-27 : la réouverture sur son téléphone après plus d'une heure ; le départ plus court de l'écran de démarrage ; deux
  appareils qui se rejoignent ; le bandeau « Recharger » à la première mise en ligne.
- À vérifier par l'utilisateur, gestes du 2026-12-27 : le ressenti sur son téléphone et ses vraies données (curseurs, œil, sous-onglets) ; la courbe de Simulation, qui
  attend maintenant une pause du doigt ; la suite des longues listes qui arrive en descendant.
- Fluidité, sans effet mesurable, ne pas refaire : retirer la 3D, le décor ou les flous (`backdrop-blur`), `@property` pour `--tw-*`, optimiser les calculs, espacer les calculs d'un curseur.
  Même défaut d'axe probable, non mesuré : `FicheLigne.jsx` et `MemeArgentEtf.jsx` (un point par jour, sans `datesProposees`).
  Bouton « € constants » de la courbe du patrimoine : pas encore allumé dès l'appui (non demandé).
- Le service worker ne retire pas le code des anciennes versions de son cache, sauf quand son numéro change (déjà le cas avant).
- `public/orbit-header.js` et `orbit-splash.js` se fabriquent dans Orbit (`npm run modules`), corrections de Patrium comprises : ne pas les modifier ici.
- À vérifier par l'utilisateur : la fluidité des objets 3D sur son téléphone, et s'ils lui plaisent sur ses propres chiffres. À lui de dire aussi si
  les planètes doivent avancer seules (« Prélevé au N » change sans geste) et si les proportions visibles en mode discret lui conviennent.
- À vérifier par l'utilisateur : son « Total versé » (Bourse, plafond de versements PEA). Jamais saisi, il est estimé par prix de revient + cash et oublie les gains déjà encaissés avant.
- À vérifier par l'utilisateur : si le découpage de Performance lui convient, sur ses vraies données et son téléphone.
- À vérifier par l'utilisateur : « Rétablir depuis une sauvegarde » (Bourse → Performance → Corriger l'historique) sur son compte. Les relevés recalculés
  postérieurs à sa sauvegarde gardent leur valeur de clôture : l'original n'existe plus.
- À vérifier par l'utilisateur : une alerte de cours appli fermée (Chrome ou Edge, Patrium installé, notifications autorisées) ;
  l'aperçu d'import avec un vrai relevé ; « Anciens ordres à recalculer » sur son compte.
- À vérifier par l'utilisateur : s'il a vendu une action cotée hors euro, comparer sa courbe à une sauvegarde d'avant le 22/12. Un jour
  recalculé ou rattrapé ce jour-là a pu compter cette ligne comme si elle était en euros (corrigé depuis).
- Non vérifié : une valeur simple (nombre, texte) reçue du cloud à l'identique pourrait faire ignorer la modification suivante
  (`skipNextPush`, `storage.js`).
- À vérifier par l'utilisateur : les montants de ses vraies lignes dans « Résultat net par ligne », comparés à ceux de
  son courtier ; un import PDF une fois connecté ; l'appli sur son téléphone.
- Vérifier le fil sur une vraie valeur en production (VusionGroup) : en local, `/api` ne répond pas.
- Idée du fil, non demandée : marque « guidance relevée/abaissée » sur la frise.
- Points ouverts : §11 de `HORIZON_SPEC.md`.
- Branches (2026-12-27) : ménage fait, tout est dans `main`. Restent `claude/performance-decoupee` (ouverte dans ce dossier, au même commit que `main`) et deux
  worktrees de sessions non archivées, déjà fusionnés : `claude/dazzling-lamarr-784464` et `claude/patrium-badges-rarity-d6443c`.
- Mode discret : les paliers des badges et « Cap des … franchi » laissent deviner une fourchette de patrimoine (choix à faire).

## Pièges connus
- `vitest run --changed` ne voit pas les tests qui lisent les fichiers avec `fs` (`feuilleDeStyle.test.js`) : après un nouvel import de style ou de composant, les lancer à la main.
  `EtatVide` part au démarrage par `ui.jsx` : n'y importer ni `Volume.css` ni `volume/images.js`.
- **`VERCEL_URL` ne suffit pas** comme origine autorisée (c'est l'URL du déploiement, pas le domaine) : utiliser
  `VERCEL_PROJECT_PRODUCTION_URL`, sinon les routes POST (import PDF, Horizon) répondent « Origine non autorisée ».
- Les fichiers de test à côté des endpoints sont exclus par `.vercelignore` (sinon déployés comme vraies fonctions publiques).
- Un push n'a une fois déclenché aucun déploiement Vercel (2026-10-21) : vérifier que le déploiement est bien parti.
- La suite de tests a besoin d'un délai Testing Library de 5 s.
- **Vérification de fin de tour** : un `package.json` modifié et non commité relance TOUTE la suite (474 s, pour 420 permises) ; d'où `node scripts/…` sans alias npm pour le moteur d'analyse.
  Suite entière plus vite : deux `vitest run --shard` en parallèle, 215 s.
- **Un petit PDF se lit mal depuis un `Buffer`** (2026-12-28) : `pdf-parse` lit à côté quand Node range le fichier dans sa réserve partagée, au hasard (10 déclarations sur 12 en ligne). Passer par
  `lireTextePdf` (`api/_lib/pdf.js`), qui donne une copie en `Uint8Array`. Ni les lectures simultanées ni Node 26 n'étaient en cause, contrairement à ce que dit le commit fea2c53.
- **Node fixé à 24.x en production** (`engines`) : « >=18 » laissait Vercel changer seul de version. Pour monter, ajouter d'abord la version à la CI (`api/versionNode.test.js`).
- **Yahoo se vide sans prévenir** (2026-12-28) : `TotalRevenue`, `EBITDA` et `DilutedEPS` ne répondaient plus, sans erreur ; la fiche perdait marges et PER passés. `completerExercice`
  les reconstitue ; `OperatingRevenue` seul est faux (ventes avant remises). Cours hebdomadaires : Paris daté du dimanche, New York du lundi (`rendementsHebdo`).
- **Ne pas lancer deux suites de tests en même temps**, ni finir un tour pendant qu'une suite tourne en arrière-plan (la
  vérification de fin de tour en lance une autre ; arrivé deux fois le 2026-12-22) : les
  écrans chargés en `lazy` dépassent leur délai (`App.test.jsx`, `PortefeuilleRepli.test.jsx`, `FicheFinanciere.test.jsx`) sans qu'aucun code
  soit en cause. Relancés seuls, ils passent. Un PC occupé par une autre session suffit (trois échecs le 2026-12-25, puis 693 tests sur 693 au repos).
  Une vérification de 131 fichiers suffit aussi : `App.test.jsx`, « expose Immobilier & Crédit… », dépasse sa limite de 10 s (trois fois sur quatre le 2026-12-27), alors que seul il prend 2,4 s, comme sur `4d58008`.
- Le dossier `Desktop\Projet App\Patrimoine sauvegarde` est une sauvegarde, pas ce projet.
- **Un essai dans un vrai Chrome dépose de fausses sauvegardes dans Téléchargements** (sauvegarde hebdomadaire ; 23 fichiers le 2026-12-23, mis à
  la corbeille). Tout script qui pilote Chrome doit refuser les téléchargements, comme `scripts/banc-fluidite.mjs`.
- **Ajouter ou supprimer un fichier suivi par git sans `npm run structure` casse la CI** (étape « Vérifier que
  structure.txt est à jour ») : arrivé au moins trois fois, la dernière le 2026-12-16. La vérification de fin de tour
  le contrôle désormais, y compris pour les fichiers pas encore suivis (constaté le 2026-12-17) : il faut alors
  régénérer `structure.txt` ET l'indexer (`git add structure.txt`), le contrôle comparant à l'index.
- **En local, `/api` n'est pas servi** : Vite renvoie le SOURCE de `api/market.js` (« Unexpected token '/' … is not
  valid JSON »). La prod refuse les origines étrangères ; relayer la prod sans en-tête Origin a été bloqué par le mode
  auto (2026-12-17). Pour voir une carte de marché en local : données de test dans le `localStorage`.
- **Mémoire synchronisée = dernier écrivain gagne**, sauf pour les clés de `src/lib/fusions.js`, qui réunissent les deux appareils.
  Ne pas écrire `filActualite` avec `setAuto` : il garde un horodatage ancien et perd toujours face au cloud.
- **Mesurer un geste jusqu'au contenu affiché**, pas jusqu'à l'onglet qui s'allume : les transitions séparent les deux (0,3 s annoncé pour 5 s réelles, le 2026-12-27). Guetter par
  `MutationObserver`, sans demander d'image en boucle, qui ralentit la page. PC sur batterie ou Opera chargé : tout est trois fois plus lent, ne comparer que deux versions d'affilée.
- Chrome piloté sans fenêtre : `Input.synthesizeScrollGesture` ne défile qu'avec `gestureSourceType: "mouse"`.
