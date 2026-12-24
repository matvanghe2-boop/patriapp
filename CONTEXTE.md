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
  (1929 tests). La suite complète tourne dans la CI GitHub (`ci.yml`) à chaque push sur `main` et chaque PR.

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
  `localeCompare` (lent) ; un nom garde `localeCompare`. Réglages sur `<html>` en `useInsertionEffect`. Service worker (v10) : `/assets/` depuis
  le cache, 2,5 s d'attente réseau au plus, et une page n'est gardée qu'avec ses fragments (`serviceWorker.test.js`). Écarté : `<Activity>` pour garder les onglets en vie, qui rejoue `usePersistentState` (perte de données).
- Horizon : 9 jalons livrés, 543 tests, vérifié contre Gemini ; décisions actées au §12 de `HORIZON_SPEC.md`.

## État actuel
- 2026-12-24, **en ligne** : modules Orbit 2.1.0 (l'écran de chargement part dès que la page est prête, 0,8 s au moins), cache `patrium-v11`. Patrium garde `manual` : il décide lui-même du départ.
- **Démo publique `/?demo`** (en ligne le 2026-12-24) : `src/lib/modeDemo.js` remplace le stockage du navigateur par une
  mémoire jetable avant tout le reste, coupe Supabase, les sauvegardes automatiques, les notifications et le dépôt des alertes de cours
  (ce cache est celui de la vraie appli) ; le jeu d'exemple est chargé avant le premier affichage.
  `modeDemo` doit rester le **premier import de `main.jsx`**. Modules Orbit 2.0.0 en même temps.
- **Ouverture et onglets accélérés** (2026-12-23, en ligne). `node scripts/banc-fluidite.mjs <build> charge|onglets`, données
  inventées. Téléphone lent simulé : première ouverture 16,4 → 9 à 10 s, réouverture 13,4 → 5 à 6 s. Onglets sur ce PC : première visite
  0,8 → 0,12 à 0,16 s. L'écran de démarrage part dès que la page est prête, au lieu de 3 s fixes.
- **Douze objets 3D dans l'appli** (2026-12-22, en ligne) : balance, lingot, tirelire (Accueil), trieuse (Compte courant › Analyse),
  coffre (Livrets), montagne (« Courbe | Relief » de Performance), globe (« Exposition par zone »), sablier (Projection), maison
  (Immobilier), boussole (Stratégie), planètes (Abonnements), médailles (Badges et célébration). Tests : `lib/volume.test.js`, `volume/ecrans.test.jsx`.
  Relus une fois : cinq défauts corrigés. Dans `serieRelief`, `valeur` et `capital` se lisent, `crete` et `roche` se dessinent : ne pas les mélanger.
- **Performance découpée et allégée** (2026-12-22, `src/components/performance/`, en ligne) : de 9,9 écrans de téléphone à 2,8 au plus par
  partie, mêmes données. Toutes les cartes d'avant sont là ; `decoupage.test.jsx` le vérifie, avec le mode discret partie par partie.
- **Sept améliorations en ligne** (2026-12-22) : « Résultat net par ligne » par année, après impôt, en version courte ; aperçu à
  valider avant l'import d'un relevé (`ApercuImport.jsx`) ; « Anciens ordres à recalculer » (`reconstruction.js`) ; frais et impôt
  du rééquilibrage (impôt sur un CTO seulement : l'annoncer dans un PEA était faux) ; investissement programmé, avec pauses
  (`investissementProgramme.js`) ; fil de toutes les lignes dans Marché (`FilGlobal.jsx`) ; alertes appli fermée
  (`alertesFermees.js` + `public/sw.js`). Relues une fois : dix défauts corrigés, chacun avec son test.
- **Recalcul de l'historique corrigé** (2026-12-22) : il oubliait les lignes soldées depuis et défaisait une correction de cash
  sur tout le passé. Il demande maintenant leurs cours, saute un jour incomplet (ou une ligne soldée hors euro) et ne touche pas aux jours d'avant le dernier
  `AJUSTEMENT`. `RetablirHistorique.jsx` rend leur valeur d'origine aux relevés qui diffèrent d'une sauvegarde, et refuse celle
  d'un autre portefeuille. L'export hebdomadaire est coupé en développement : un fichier d'essai avait été restauré.
- **Sauvegarde hebdomadaire sans geste** (2026-12-22, `sauvegardeAuto.js`) : dossier choisi, sinon téléchargement (ordinateur).
  En plus, 10 copies internes (IndexedDB) : une par semaine, une avant chaque geste qui réécrit en masse.
- **Audit du 2026-12-22 corrigé et mis en ligne** : journal rejoué en entier (plus-values, suppression, ordres antidatés
  refusés s'ils prennent les titres d'une vente), taux 2026, devises étrangères, en-tête mobile (loupe sous 1280 px),
  import PDF réservé au compte connecté, mode discret complété, avertissement si l'enregistrement local est refusé.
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
- À vérifier par l'utilisateur : la fluidité sur son téléphone et ses vraies données ; l'écran de démarrage écourté.
- Fluidité, cibles manquées : 6 s à la première ouverture et 3 s à la réouverture. Il reste surtout le calcul du premier rendu (`enrichir`,
  mise en page) et la sortie animée de l'écran de démarrage (0,7 s).
- `public/orbit-header.js` et `orbit-splash.js` se fabriquent dans Orbit (`npm run modules`), corrections de Patrium comprises : ne pas les modifier ici.
- À vérifier par l'utilisateur : la fluidité des objets 3D sur son téléphone, et s'ils lui plaisent sur ses propres chiffres. À lui de dire aussi si
  les planètes doivent avancer seules (« Prélevé au N » change sans geste) et si les proportions visibles en mode discret lui conviennent.
- **CI rouge depuis le 2026-12-22 sans rapport avec le code** (2115 tests passent) : `npm audit` signale `es-toolkit` 1.51, tiré par
  recharts. La fonction visée (`template`) n'est utilisée ni par l'appli ni par recharts. Correctif : passer à 1.53.1 ou plus.
- Idée notée en découpant Performance : « Le vrai coût de tes frais » et la projection des dividendes prolongent le rythme **mesuré**,
  énorme après une bonne année. Le taux est maintenant écrit dans la phrase ; un taux prudent par défaut reste à décider.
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
  écrans chargés en `lazy` dépassent leur délai (`App.test.jsx`, `PortefeuilleRepli.test.jsx`) sans qu'aucun code
  soit en cause. Relancés seuls, ils passent.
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
- **Mémoire synchronisée = dernier écrivain gagne.** `filActualite` s'accumule par appareil ; deux appareils ne
  fusionnent pas leurs archives, celui qui écrit en dernier l'emporte. Ne pas l'écrire avec `setAuto` : il garde un
  horodatage ancien et perd toujours face au cloud, l'archive n'y grandirait jamais.
