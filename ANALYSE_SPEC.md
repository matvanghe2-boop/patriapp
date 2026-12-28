# Moteur d'analyse des valeurs

Ce document dit quelles sources nourrissent l'analyse, quelles informations elle reçoit, comment chaque note se calcule, et ce que
l'essai sur le passé en a montré. `shared/analyse/catalogue.test.js` échoue si le code et ce document ne disent plus la même chose.

## Le principe

1. **Le code calcule, l'IA rédige.** Les 32 critères sont des formules fixes : même entrée, même résultat, sans abonnement ni quota. Une IA gratuite
   peut ensuite relier les constats en quelques phrases. Si elle disparaît, l'analyse reste entière.
2. **Un rang, pas un seuil.** Chaque critère situe la société parmi celles de son secteur (12 au moins, sinon tout l'univers), de 0 à 100.
   50 est la médiane, 100 le plus favorable. Une valeur égale à la médiane vaut 50, même partagée par beaucoup. Tendance et Stabilité se comparent à tout l'univers.
3. **Une note par famille, jamais de note globale.** La note est la moyenne simple des rangs, sans poids choisi à la main. Il faut au moins deux critères
   évalués et la moitié de ceux qui s'appliquent.
4. **Une donnée absente n'est ni bonne ni mauvaise.** Elle est « non évaluable » et baisse la couverture affichée.
5. **Un diagnostic, jamais « achète » ni « vends ».**

## Les connecteurs

Essayés le 2026-12-28.

| Source | Ce qu'elle donne | Décision |
|---|---|---|
| Yahoo Finance, comptes | Quatre exercices : bilan, résultat, trésorerie | Retenue. Sans clé. Couverture européenne. Se dégrade sans prévenir, voir plus bas |
| Yahoo Finance, cours | Dix ans de cours quotidiens, dividendes compris | Retenue. Sans clé, et la même source pour Paris, New York, les fonds, les indices et les changes |
| Yahoo Finance, consensus | Bénéfice attendu, révisions sur 90 jours | Retenue. Aucun historique gratuit : ces critères n'ont pas pu être éprouvés |
| info-financiere.gouv.fr | ISIN et nom déposé d'une société, depuis son symbole | Retenue, sociétés cotées à Paris. Sans clé, déjà source du calendrier. Sans l'ISIN, l'AMF confondrait une société et sa holding |
| AMF, base BDIF | Achats et ventes des dirigeants, un PDF par opération | Retenue, sociétés cotées à Paris. Le nom des personnes n'est jamais repris |
| AMF, data.gouv.fr | Positions vendeuses d'au moins 0,5 % du capital | Retenue, sociétés cotées à Paris |
| Yahoo Finance, flux RSS | Titres de presse par valeur | Retenue. Titre, date et lien seulement ; les avis réglementaires sont écartés |
| SEC EDGAR | Comptes américains depuis 2010 | Retenue pour l'essai sur le passé seulement |
| Gemini, sinon Groq, sinon Ollama | Rédaction | Déjà en place dans Patrium, paliers gratuits. Facultatif |
| Google Actualités | Presse | Écartée : le flux est réservé à un lecteur personnel |
| GDELT | Presse mondiale | Écartée : refuse dès le premier appel (HTTP 429) |
| Stooq | Cours historiques | Écartée : barrière anti-robot |
| filings.xbrl.org | Comptes européens au format ESEF | Écartée : délais dépassés |

**Ce que l'algorithme reçoit** : comptes publiés, cours, consensus, déclarations à l'AMF, titres de presse. **Ce qu'il ne reçoit jamais** : montants,
quantités, prix d'achat, poids, notes personnelles. Le relevé hebdomadaire couvre tout l'univers européen, donc rien n'y dit ce qui est détenu. Ouvrir un
dossier envoie le symbole et le nom de la société. Les sensibilités et la moyenne pondérée se calculent sur l'appareil, cours convertis en euros.

## Les critères

↑ : une valeur haute est favorable. ↓ : une valeur basse est favorable.

| Clé | Critère | Famille | Sens | Source | Calcul |
|---|---|---|---|---|---|
| `roicPct` | Rentabilité du capital investi | Qualité | ↑ | comptes | EBIT après impôt ÷ capital investi, dernier exercice. Sans objet : finance. |
| `roePct` | Rentabilité des capitaux propres | Qualité | ↑ | comptes | Résultat net ÷ capitaux propres, dernier exercice. Non évaluable si les capitaux propres sont négatifs. |
| `margeOperationnellePct` | Marge opérationnelle | Qualité | ↑ | comptes | EBIT ÷ chiffre d'affaires, dernier exercice. Sans objet : finance, immobilier. |
| `rentabiliteBrutePct` | Marge brute sur actifs | Qualité | ↑ | comptes | Marge brute ÷ total de l'actif, dernier exercice. Sans objet : finance. |
| `conversionTresorerie` | Bénéfice transformé en trésorerie | Qualité | ↑ | comptes | Flux d'exploitation cumulé ÷ résultat net cumulé, sur trois exercices. Non évaluable si le résultat cumulé est négatif. Sans objet : finance. |
| `instabiliteMargePts` | Variation de la marge nette | Qualité | ↓ | comptes | Écart type de la marge nette sur les exercices publiés, trois au moins. Sans objet : immobilier. |
| `piotroski` | Note de Piotroski | Solidité | ↑ | comptes | Neuf critères d'un exercice à l'autre, ramenés sur 9. Non évaluable sous sept critères renseignés. |
| `detteNetteSurEbitda` | Dette nette / EBITDA | Solidité | ↓ | comptes | (Dette − trésorerie) ÷ EBITDA, dernier exercice. Négatif : plus de trésorerie que de dette. Non évaluable si l'EBITDA est négatif. Sans objet : finance. |
| `couvertureInterets` | Intérêts couverts | Solidité | ↑ | comptes | EBIT ÷ charges d'intérêts, dernier exercice, plafonné à 100. Sans objet : finance. |
| `altman` | Score de défaillance d'Altman | Solidité | ↑ | comptes | Z'' = 6,56 × fonds de roulement/actif + 3,26 × réserves/actif + 6,72 × EBIT/actif + 1,05 × capitaux propres/dettes. Sous 1,1 : zone de danger ; au-dessus de 2,6 : zone sûre. Sans objet : finance, immobilier. |
| `beneish` | Indice de comptes embellis | Solidité | ↓ | comptes | M-score de Beneish à huit variables, entre les deux derniers exercices. Au-dessus de −1,78 : profil proche de comptes manipulés. Sans objet : finance. |
| `croissanceCaPct` | Croissance des ventes | Croissance | ↑ | comptes | Croissance annuelle moyenne du chiffre d'affaires entre le premier et le dernier exercice publiés. |
| `croissanceBpaPct` | Croissance du bénéfice par action | Croissance | ↑ | comptes | Croissance annuelle moyenne du bénéfice par action dilué. Non évaluable si l'un des deux est négatif. |
| `croissanceAttenduePct` | Croissance attendue du bénéfice | Croissance | ↑ | analystes | Bénéfice par action estimé pour l'exercice suivant, rapporté à celui de l'exercice en cours. Deux analystes au moins. |
| `revisionBpaPct` | Révision des prévisions en 90 jours | Croissance | ↑ | analystes | Bénéfice par action estimé aujourd'hui, rapporté à l'estimation d'il y a 90 jours, exercice en cours. Deux analystes au moins. |
| `rendementBeneficePct` | Bénéfice attendu / cours | Prix | ↑ | analystes | 100 ÷ PER estimé. L'inverse du PER, qui reste lisible quand le bénéfice est faible. |
| `rendementFcfPct` | Trésorerie libre / capitalisation | Prix | ↑ | comptes | Flux de trésorerie libre du dernier exercice, converti dans la devise de cotation, ÷ capitalisation. Sans objet : finance. |
| `evEbitda` | Valeur d'entreprise / EBITDA | Prix | ↓ | comptes | (Capitalisation + dette nette) ÷ EBITDA du dernier exercice. Non évaluable si l'EBITDA est négatif. Sans objet : finance. |
| `prixActifNet` | Cours / actif net | Prix | ↓ | comptes | Capitalisation ÷ capitaux propres du dernier exercice, convertis dans la devise de cotation. Non évaluable s'ils sont négatifs. |
| `perVsPassePct` | PER face à son passé | Prix | ↓ | comptes | Cours ÷ dernier bénéfice par action, rapporté à la moyenne des PER de fin d'exercice, trois au moins. |
| `croissanceImplicitePct` | Croissance déjà payée | Prix | ↓ | comptes | Croissance annuelle de la trésorerie libre sur dix ans qui justifie le cours, actualisée à 8,5 % puis 2 % à l'infini. Trésorerie libre moyenne de trois exercices. Sans objet : finance. |
| `rendementPct` | Rendement du dividende | Dividende | ↑ | cours | Dividende annuel ÷ cours. |
| `payoutPct` | Part du bénéfice versée | Dividende | ↓ | comptes | Dividendes versés ÷ résultat net, dernier exercice. Non évaluable si le résultat est négatif. |
| `couvertureDividende` | Dividende couvert par la trésorerie | Dividende | ↑ | comptes | Flux de trésorerie libre ÷ dividendes versés, dernier exercice, plafonné à 20. Sans objet : finance. |
| `croissanceDividendePct` | Croissance du dividende | Dividende | ↑ | comptes | Croissance annuelle moyenne des dividendes versés, par action, entre le premier et le dernier exercice. |
| `variationActionsPct` | Variation du nombre d'actions | Dividende | ↓ | comptes | Variation annuelle moyenne du nombre d'actions en fin d'exercice. Négatif : l'entreprise rachète ses titres. |
| `momentumPct` | Élan sur douze mois | Tendance | ↑ | cours | Performance dividendes compris entre il y a douze mois et il y a un mois. Le dernier mois est écarté : il corrige souvent l'élan. |
| `ecartMoyenne200Pct` | Écart à la moyenne de 200 jours | Tendance | ↑ | cours | Cours ÷ moyenne des 200 dernières clôtures − 1. |
| `positionAnnuellePct` | Position dans l'année | Tendance | ↑ | cours | Place du cours entre la plus basse et la plus haute clôture de 52 semaines. 100 % : au plus haut. |
| `volatilitePct` | Volatilité sur un an | Stabilité | ↓ | cours | Écart type des rendements quotidiens d'un an, ramené à l'année. |
| `perteMaxPct` | Pire chute en trois ans | Stabilité | ↓ | cours | Plus forte baisse entre un sommet et le creux qui le suit, sur trois ans, dividendes compris. |
| `beta` | Sensibilité au marché | Stabilité | ↓ | cours | Bêta : pente des rendements hebdomadaires du titre sur ceux du STOXX Europe 600, sur deux ans. |

**Couverture** sur 24 valeurs fixes de onze pays (`node scripts/couverture-analyse.mjs`) : **59,8 %** des critères évaluables avec les champs demandés à Yahoo avant ce
travail, **97,5 %** après. Sur l'univers entier (736 sociétés relevées sur 739) : 92,0 %.

## L'essai sur le passé

`node scripts/essai-passe.mjs`. À chaque trimestre, les sociétés sont notées avec ce que l'on savait alors, par le même code que l'écran, puis suivies trois mois.
Le **lien** est la corrélation entre le rang de la note et celui du rendement (1 : prédiction parfaite, 0 : aucune). **t** compare ce lien au hasard ; il faut au moins 2.
L'**écart** est la différence annuelle entre le cinquième le mieux noté et le moins bien noté.

| Famille | Échantillon | Lien | t | Écart | Verdict |
|---|---|---|---|---|---|
| **Qualité** | États-Unis, 53 trimestres, 525 sociétés | 0,020 | 1,6 | −4,1 pts | non démontré |
| **Solidité** | États-Unis, 53 trimestres, 441 sociétés | 0,001 | 0,1 | −3,3 pts | non démontré |
| **Croissance** | États-Unis, 53 trimestres, 310 sociétés | 0,006 | 0,5 | −0,8 pts | non démontré |
| **Prix** | États-Unis, 53 trimestres, 340 sociétés | 0,000 | 0,0 | 3,0 pts | non démontré |
| **Dividende** | États-Unis, 53 trimestres, 289 sociétés | 0,032 | 3,0 | 3,3 pts | démontré |
| **Tendance** | Europe, 31 trimestres, 701 sociétés | 0,061 | 2,2 | 10,1 pts | non démontré |
| ↳ contre-essai | États-Unis, 53 trimestres, 661 sociétés | 0,009 | 0,4 | −1,3 pts | non démontré |
| **Stabilité** | Europe, 31 trimestres, 701 sociétés | −0,002 | −0,1 | −6,6 pts | non démontré |
| ↳ contre-essai | États-Unis, 53 trimestres, 661 sociétés | 0,020 | 0,6 | −10,1 pts | non démontré |

Une famille est « démontrée » si t vaut au moins 2, si l'écart va dans le même sens, et si le contre-essai, quand il existe, le confirme. **Tendance** passe en
Europe et échoue aux États-Unis : elle n'est pas retenue comme démontrée.

**Conséquence.** Six familles sur sept n'annoncent pas le cours. Elles restent à l'écran parce qu'elles décrivent la société, chacune avec la mention « n'a rien
prédit ». Elles ne sont jamais fondues dans un score qui laisserait croire le contraire.

**Limites, à garder en tête même pour Dividende :**
- les sociétés disparues manquent, ce qui embellit les résultats ;
- l'univers européen est celui d'aujourd'hui, pas celui de l'époque ;
- la SEC peut servir des comptes corrigés après coup ;
- banques, assurances, foncières et exercices décalés sont exclus du volet américain, faute de données comparables ;
- sept familles essayées à la fois : une réussite par hasard est possible ;
- les foncières gardent des mesures touchées par la réévaluation de leurs immeubles (rentabilité du capital, dette sur EBITDA) ; leurs marges, elles, sont écartées ;
- frais, impôts et écarts de cotation ne sont pas comptés ;
- non éprouvés, faute d'historique gratuit : `croissanceAttenduePct`, `revisionBpaPct`, `rendementBeneficePct`.

## Le relevé hebdomadaire

La tâche GitHub `univers.yml` lance `node scripts/analyser-univers.mjs` chaque dimanche, gratuitement (dépôt public). Elle écrit dans `public/analyse/` :
`instantane.json` (mesures), `precedent.json` (le relevé de comparaison, vieux d'une à cinq semaines), `historique.json` (notes : huit relevés récents, puis un par
mois, trois ans).

Elle **refuse d'écraser** le relevé si moins de 80 % des titres ont répondu, si leur nombre chute de plus de 10 %, ou si la couverture passe sous 75 %. C'est
arrivé pour de vrai : en décembre 2026, Yahoo a vidé trois séries de comptes (ventes, EBITDA, bénéfice dilué par action) sans aucune erreur. `completerExercice` les
reconstitue à partir des autres lignes.

## La rédaction

L'IA reçoit au plus 60 constats déjà rédigés par le code. Chaque phrase qu'elle rend est contrôlée (`shared/analyse/redaction.js`) : elle est retirée si elle porte un nombre
absent des constats (signe compris, ou écrit en lettres), un conseil, ou si elle s'adresse au lecteur. L'écran dit combien de phrases sont tombées. Ce contrôle ne juge pas le raisonnement : une phrase sans chiffre peut rester maladroite. Il reconnaît des tournures, pas des intentions : un conseil assez détourné peut lui échapper.
