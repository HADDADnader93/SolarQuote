# SolarQuote

SaaS de devis photovoltaïques (Next.js App Router, Supabase, Tailwind).

## Phase 1 — état
- Authentification et inscription (création d'entreprise + profil administrateur).
- Migration `supabase/migrations/0001_init.sql` : toutes les tables, index, contraintes, RLS multi-tenant et verrouillage des versions de devis.
- Navigation (sidebar, header) et Dashboard alimenté par les devis enregistrés.

## Phase 2 — état
- Clients : création, modification, suppression, recherche, historique des projets et devis.
- Projets : configurateur en 4 étapes (général, type d'installation, raccordement BT/MT-HTA, dimensionnement) avec calcul automatique des kWc et contrôles de cohérence (les seuils onduleur/champ PV sont indicatifs).
- Catalogue : produits (14 catégories, TVA saisie par produit, fiche technique PDF privée), fournisseurs. Exécuter aussi `0002_storage.sql`.
- Écriture réservée aux rôles administrateur et commercial (serveur + RLS) ; les autres rôles sont en lecture seule.

Les modules suivants (devis, abonnements…) seront ajoutés au fur et à mesure.

## Démarrage
1. Créer un projet Supabase et exécuter la migration.
2. Copier `.env.example` vers `.env.local` et renseigner les variables.
3. `npm install && npm run dev` — tests : `npm test`

Dashboard : taux de conversion = acceptés / devis présentés (envoyé, consulté, accepté, refusé, expiré) ; CA potentiel = devis ouverts (brouillon, en attente, envoyé, consulté) ; marge estimée = devis acceptés HT − coût de revient.
