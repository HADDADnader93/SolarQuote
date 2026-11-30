# SolarQuote

SaaS de devis photovoltaïques (Next.js App Router, Supabase, Tailwind).

## Phase 1 — état
- Authentification et inscription (création d'entreprise + profil administrateur).
- Migration `supabase/migrations/0001_init.sql` : toutes les tables, index, contraintes, RLS multi-tenant et verrouillage des versions de devis.
- Navigation (sidebar, header) et Dashboard alimenté par les devis enregistrés.

Les liens vers les modules non encore développés (clients, projets, catalogue, devis…) seront ajoutés au fur et à mesure.

## Démarrage
1. Créer un projet Supabase et exécuter la migration.
2. Copier `.env.example` vers `.env.local` et renseigner les variables.
3. `npm install && npm run dev`

Dashboard : taux de conversion = acceptés / devis présentés (envoyé, consulté, accepté, refusé, expiré) ; CA potentiel = devis ouverts (brouillon, en attente, envoyé, consulté) ; marge estimée = devis acceptés HT − coût de revient.
