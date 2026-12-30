# Ada – MVP

**Apprends à ton rythme. Avance avec les autres.**

Ada propose un onboarding d’apprentissage, des leçons et exercices avec correction, ainsi qu’un tuteur IA socratique.

## Parcours d’apprentissage

- L’onboarding enregistre le niveau, les matières et l’objectif dans PostgreSQL via Prisma.
- Le tableau de bord liste les leçons des matières choisies et calcule la progression à partir des exercices réussis.
- Chaque réponse est conservée avec son résultat et la correction associée.
- Une leçon est terminée quand chaque exercice a reçu au moins une réponse correcte. Une nouvelle tentative incorrecte ne supprime pas une réussite précédente.
- Des exemples de leçons en français sont fournis pour les huit matières disponibles; ils peuvent être initialisés avec `npm run db:seed`.

Les routes d’apprentissage exigent une session Supabase valide. Les fonctions de messagerie/entraide décrites dans le schéma ne font pas partie du parcours implémenté ici.

## Stack

| Couche | Technologie |
|---|---|
| Interface | Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS |
| Données | PostgreSQL et Prisma |
| Authentification | Supabase Auth |
| Tuteur IA | OpenAI, si `OPENAI_API_KEY` est configurée |
| Paiement | Stripe, pour les pages existantes |

## Démarrage local

Prérequis : Node.js 22 ou plus récent, npm et une base PostgreSQL accessible.

```bash
npm ci
cp .env.example .env.local
```

Renseigne `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY` dans `.env.local`. Les clés OpenAI et Stripe ne sont nécessaires que pour leurs fonctionnalités. Ne partage pas `.env.local`.

Initialise le schéma et les leçons d’exemple, puis démarre l’application :

```bash
npx prisma db push
npm run db:seed
npm run dev
```

L’application est alors disponible à `http://localhost:3000`.

## Tests et contrôles

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

`npm test` lance les tests des calculs et un test du parcours complet contre PostgreSQL. Le test de persistance est ignoré si `DATABASE_URL` n’est pas définie; il s’exécute dans la CI avec une base PostgreSQL temporaire. Le workflow `.github/workflows/ci.yml` ne déploie pas l’application.

`npm run lint` utilise ESLint 9 avec la configuration plate `eslint.config.mjs` (Next.js 16 ne fournit plus la commande `next lint`).

## Données et configuration

Le modèle `Exercise` relie chaque exercice à une leçon. `ExerciseAttempt` conserve la réponse, le résultat et la correction; `Progress` conserve l’état et le score par utilisateur et leçon. La progression générale est calculée sur les leçons disponibles dans les matières choisies.

Les variables attendues sont listées dans `.env.example`. Les modifications du schéma local s’appliquent avec `npx prisma db push`; cette commande ne remplace pas une procédure de migration et de sauvegarde pour une base de production.
