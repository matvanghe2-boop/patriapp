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
- Backend : **trois fonctions serverless Vercel seulement** dans `api/` (le plan Hobby en autorise 12) :
  `api/market.js` (routeur unique : quote, search, history, calendar, profile, fx, screen, fundamentals, rates, health),
  `api/advisor.js` (Horizon, auth obligatoire), `api/parse-pdf.js` (relevés jusqu'à 12 Mo).
- `shared/` : code chargé à la fois par le navigateur et les fonctions (moteur Horizon, anonymiseur, adaptateurs de modèles).
- Données : `localStorage` + miroir Supabase `kv_store` si compte (RLS). Projet Supabase gratuit **`ekvkn…`, partagé avec
  Atlas et Tribus**. Sources : Yahoo Finance, info-financiere.gouv.fr (calendrier), Google Translate (descriptions).
  Horizon : Gemini par défaut, sinon Groq, sinon Ollama. Vercel Web Analytics.
- Production : **https://patriapp.vercel.app**, dépôt `matvanghe2-boop/patriapp` (**public**).
- Commandes : `npm run dev` (port **5175** via le launch.json OneDrive), `npm run verify` (lint + tests + build),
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
- Horizon : 9 jalons livrés, 543 tests, vérifié contre Gemini ; décisions actées au §12 de `HORIZON_SPEC.md`.

## État actuel
- En production ; dernier travail le 2026-10-24 : calendrier des valeurs françaises (communiqués déposés,
  info-financiere.gouv.fr), résumé de publication, dates de dividende, panne Yahoo signalée et jamais mise en cache.

## Tâche en cours

Aucune. Avant de modifier du code, écrire ici l'objectif, des lignes « Fini quand : … » vérifiables et, au fil du travail, les impasses (pistes essayées qui ont échoué).

## Prochaines étapes / idées en attente
- Points ouverts : §11 de `HORIZON_SPEC.md`. Aucune autre demande en cours.

## Pièges connus
- **`VERCEL_URL` ne suffit pas** comme origine autorisée (c'est l'URL du déploiement, pas le domaine) : utiliser
  `VERCEL_PROJECT_PRODUCTION_URL`, sinon les routes POST (import PDF, Horizon) répondent « Origine non autorisée ».
- Les fichiers de test à côté des endpoints sont exclus par `.vercelignore` (sinon déployés comme vraies fonctions publiques).
- Un push n'a une fois déclenché aucun déploiement Vercel (2026-10-21) : vérifier que le déploiement est bien parti.
- La suite de tests a besoin d'un délai Testing Library de 5 s.
- Le dossier `Desktop\Projet App\Patrimoine sauvegarde` est une sauvegarde, pas ce projet.
- **Ajouter ou supprimer un fichier suivi par git sans `npm run structure` casse la CI** (étape « Vérifier que
  structure.txt est à jour ») : arrivé au moins trois fois, la dernière le 2026-12-16. La vérification de fin de tour
  le contrôle désormais, mais seulement pour les fichiers déjà ajoutés à git (le générateur lit `git ls-files`).
