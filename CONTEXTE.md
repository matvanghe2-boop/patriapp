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
  `api/market.js` (routeur unique : quote, search, history, calendar, profile, fx, screen, fundamentals, rates, health),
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
- `structure.txt` décrit l'arborescence (à régénérer après des ajouts).

## Décisions et ce qui a été écarté exprès
- **Confidentialité d'abord** : aucun montant, solde, quantité, PRU ni revenu n'est jamais envoyé ; `/api/*` ne reçoit que des
  tickers. Horizon reçoit un contexte **anonymisé** (pourcentages, base 100) ; le mode « montants réels » est désactivé par
  défaut, derrière un consentement, avec bandeau permanent et bouton « Voir ce qui est envoyé ».
- La synchro Supabase **n'est pas une sauvegarde** : l'export JSON est la seule copie de secours (rappel après 30 jours).
- Corriger la poche cash crée un **ajustement de solde**, pas un versement (les versements entrent dans la performance).
- Variation du jour mesurée depuis la clôture de la veille de chaque ligne, pas depuis un relevé interne.
- Rééquilibrage par poids cibles ligne par ligne, qui remplace l'ancien simulateur d'ordre ligne à ligne.
- **Le journal d'opérations fait foi et est tenu en euros** ; une position garde PRU, cours et dividende dans sa devise de
  cotation. Toute écriture le fait rejouer en entier (`src/lib/rattrapage.js`) : la plus-value d'une vente vient du PRU à sa
  date, jamais de la position du jour. Les écritures déjà absorbées par la ligne de base ne sont pas réinterprétées.
  Afficher un prix : `prixEnDevise` ; une valeur : `valeurPosition` (convertie). Changer un achat en vente reste bloqué.
- **Taux fiscaux : une seule source, `shared/horizon.js`**, un taux de prélèvements sociaux par enveloppe (18,6 % ou 17,2 %).
  Aucun taux en dur dans un écran (`ratesCatalog.test.js`). CEL et PEL : sources contradictoires, justice.fr suivi.
- **Mode discret** : tout montant personnel, quantité × prix comprise, porte `ghost-blur` (`modeDiscret.test.jsx`).
- **Performance en cinq parties** (demandé le 2026-12-22, après un premier refus) : une question par partie, une seule montée à la
  fois, dans l'adresse (`usePartie`, 3e segment du hash). Le chiffre d'abord, le texte de méthode replié (`Explication.jsx`) ou au clic
  (`ChiffresCles.jsx`) : ne pas remettre de paragraphe sous les cartes. Retiré exprès : le bouton « Avec / Sans dividendes » du
  graphique des indices, qui ne changeait que son propre texte (la courbe compte toujours les dividendes).
- **Écartés par l'utilisateur** (2026-12-22), ne pas reproposer : plusieurs comptes, bilan fiscal annuel, ordres en devise ; en 3D :
  téléscripteur, cloche, arbre, taureau et ours, ville. La boule de neige a été retirée : le sablier la remplace.
- **Objets 3D** (`src/components/volume/`) : three.js **0.128.0 exact** (le rendu validé sur maquettes change avec les versions), chargé à la
  demande et importé seulement dans ce dossier. Un seul contexte WebGL, recopié dans des canvas 2D : les navigateurs en limitent le nombre.
  Rien ne se dessine hors écran ; image fixe avec les animations coupées. Sans WebGL, `<Volume>` rend son `secours`
  (l'ancien visuel) et aucun chiffre ne vit seulement dans l'objet. Mode discret : étiquettes floutées, lingot gravé « PATRIUM », coffre fermé.
- **« Annuler » s'enregistre** : `usePersistentState` ignore l'état lu au chargement seulement tant que rien ne l'a remplacé. Avant
  un geste qui réécrit des données en masse : `copieAvant(raison)` (`gestesEnMasse.test.jsx`).
- **Alertes appli fermée sans serveur d'envoi** : le service worker est réveillé par le navigateur (`periodicsync`), donc Chrome et
  Edge avec l'appli installée seulement. Un vrai push demanderait de garder les seuils sur un serveur : non fait.
- **Fluidité** (2026-12-23), à ne pas défaire. `<main>` n'a pas de clé par onglet (elle remontait tout et renvoyait les notifications). Écrans et
  fenêtres passent par `differe` + `garder` : affichés du premier coup si leur code est déjà là, « Réessayer » sinon. Écrans longs par tranches (`ParTranches.jsx`),
  tout d'un coup dès que l'on descend. recharts seulement dans `components/graphes/` (`decoupage.test.js`). Dates triées par `ordre`, pas
  `localeCompare` (lent) ; un nom garde `localeCompare`. Réglages sur `<html>` en `useInsertionEffect`. Service worker (v11) : `/assets/` depuis
  le cache, 2,5 s d'attente réseau au plus, et une page n'est gardée qu'avec ses fragments (`serviceWorker.test.js`). Écarté : `<Activity>` pour garder les onglets en vie, qui rejoue `usePersistentState` (perte de données).
  Depuis l'audit : décor suspendu pendant le défilement (`decorCalme.js`) ; fond de page collant, jamais `background-attachment: fixed` ;
  opérations du compte enrichies au temps mort, l'accueil lit d'abord le résumé local `__resumeCompte` ; fragments groupés (`socle`, `accueil`), et le build
  échoue au-delà de 12 fichiers avant le premier écran ; le style d'un écran différé vit à côté de son composant (`feuilleDeStyle.test.js`).
- **Accueil en trois parties** (« Aujourd'hui », « Mon patrimoine », « À venir ») : chacune tient en quatre écrans de téléphone, la disposition choisie
  range les blocs à l'intérieur. **En-tête du téléphone : recherche, alertes, œil** ; tout le reste dans « Plus » (`enTete.test.jsx`).
- **Contexte en trois parts** : `useComptes`, `useBourse`, `useReglages` ; `usePatrimoine` reste la façade, mêmes valeurs. Un onglet reçoit ses données par
  `brancher` : un cours qui change ne redessine plus les autres. L'instantané de `contextes.test.jsx` date d'avant la coupe : ne jamais le régénérer.
- **Projections : « Prudent » par défaut** (frais 3 %, dividendes 2 %), « Moyen » et le taux mesuré au choix (`tauxProjection.js`).
- **Image à partager** : `preparerPartage` ne garde que des pourcentages et un indice base 100, `dessinerPartage` ne voit rien d'autre.
- Horizon : 9 jalons livrés, 543 tests, vérifié contre Gemini ; décisions actées au §12 de `HORIZON_SPEC.md`.

## État actuel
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
- **Douze objets 3D** (2026-12-22, en ligne), de l'Accueil aux Badges. Tests : `lib/volume.test.js`, `volume/ecrans.test.jsx`.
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
- À vérifier par l'utilisateur, audit PA1 à PA16 : la fluidité sur son téléphone et ses vraies données ; le fond de chaque onglet ; la découpe et l'ordre de
  l'accueil ; l'en-tête à trois boutons ; l'image à partager envoyée depuis son téléphone ; le point du dimanche, un dimanche ; les taux 3 % et 2 %.
- À vérifier par l'utilisateur : l'écran de démarrage écourté.
- PA2 : la réouverture ne lit plus toutes les opérations du compte ; la première ouverture, et la première après une mise à jour, les lisent encore avant d'afficher.
- `Bourse.jsx` passe aux cartes de positions un `evenementsMarche` que rien ne remplit : le brancher sur `rendezVousDeMarche` (`echeances.js`), comme l'accueil.
- Défauts d'écran d'avant l'audit, vus en le relisant, non corrigés : dans « Ce qui a fait bouger le patrimoine », l'axe part de 0 et écrase les variations, et un
  marché en baisse est tracé en vert ; la courbe du patrimoine net passe derrière « Taux d'épargne » ; mois et montants se touchent sur les petits graphiques
  du téléphone ; « Taux d'épargne mensuel » affiche des euros ; la légende de l'objectif dit « Zone colorée » pour une ligne jaune ; dans la
  rétrospective, le choix de l'année touche la croix.
- Fluidité, cibles manquées : 6 s à la première ouverture et 3 s à la réouverture. Il reste surtout le calcul du premier rendu (`enrichir`,
  mise en page) et la sortie animée de l'écran de démarrage (0,7 s).
- `public/orbit-header.js` et `orbit-splash.js` se fabriquent dans Orbit (`npm run modules`), corrections de Patrium comprises : ne pas les modifier ici.
- À vérifier par l'utilisateur : la fluidité des objets 3D sur son téléphone, et s'ils lui plaisent sur ses propres chiffres. À lui de dire aussi si
  les planètes doivent avancer seules (« Prélevé au N » change sans geste) et si les proportions visibles en mode discret lui conviennent.
- La CI était rouge depuis le 2026-12-22 (`es-toolkit`, tiré par recharts) : corrigé dans `package-lock.json`, à confirmer au prochain push.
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
- Reste de l'audit du 2026-12-22 : ménage des anciens worktrees et branches locales ; `main` local a un commit jamais
  poussé (6fb5d85), à garder ou jeter.
- Mode discret : les paliers des badges et « Cap des … franchi » laissent deviner une fourchette de patrimoine (choix à faire).

## Pièges connus
- **`VERCEL_URL` ne suffit pas** comme origine autorisée (c'est l'URL du déploiement, pas le domaine) : utiliser
  `VERCEL_PROJECT_PRODUCTION_URL`, sinon les routes POST (import PDF, Horizon) répondent « Origine non autorisée ».
- Les fichiers de test à côté des endpoints sont exclus par `.vercelignore` (sinon déployés comme vraies fonctions publiques).
- Un push n'a une fois déclenché aucun déploiement Vercel (2026-10-21) : vérifier que le déploiement est bien parti.
- La suite de tests a besoin d'un délai Testing Library de 5 s.
- **Ne pas lancer deux suites de tests en même temps**, ni finir un tour pendant qu'une suite tourne en arrière-plan (la
  vérification de fin de tour en lance une autre ; arrivé deux fois le 2026-12-22) : les
  écrans chargés en `lazy` dépassent leur délai (`App.test.jsx`, `PortefeuilleRepli.test.jsx`, `FicheFinanciere.test.jsx`) sans qu'aucun code
  soit en cause. Relancés seuls, ils passent. Un PC occupé par une autre session suffit (trois échecs le 2026-12-25, puis 693 tests sur 693 au repos).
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
- Chrome piloté sans fenêtre : `Input.synthesizeScrollGesture` ne défile qu'avec `gestureSourceType: "mouse"`.
