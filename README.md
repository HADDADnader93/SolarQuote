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

## Phases 3 à 5 — état
- **Devis versionnés** : moteur de calcul (Decimal.js, marges en coefficient ou taux de marque, remises, TVA ventilée par taux), statuts (brouillon → en attente → envoyé → consulté → accepté / refusé / expiré), verrouillage de la version dès l'envoi (toute modification crée la version N+1), duplication, suppression des brouillons, transformation d'un devis accepté en projet « en cours ». Aucun taux de TVA, marge ou coût de raccordement n'est prérempli : tout est saisi ou paramétré.
- **Devise par devis** : euro (EUR) ou dinar tunisien (TND), choisie dans l'éditeur ; elle s'applique à l'écran, au PDF et aux totaux, sans conversion entre devises. Le tableau de bord affiche les montants dans une seule devise à la fois. Les prix du catalogue et les tarifs des paramètres sont des nombres sans devise : saisissez-les dans la devise du devis.
- **PDF** (`@react-pdf/renderer`) : 3 modèles, logo, TVA par taux, signature, conditions ; personnalisation (modèle, couleur, textes) à partir de la formule Pro. Téléchargement : `/api/quotes/[id]/pdf?v=`.
- **E-mail** (Resend) : envoi du PDF au client, le devis passe à « Envoyé » et se verrouille.
- **Paramètres** (administrateur) : entreprise + logo, numérotation et valeurs par défaut des devis, PDF, modèles de coûts BT/MT (Business), équipe.
- **Abonnements Stripe** : Starter 49 € (10 devis/mois), Pro 99 € (50 devis, marges avancées, PDF personnalisé, statistiques), Business 199 € (illimité, multi-utilisateurs, coûts de raccordement avancés). Les quotas et fonctionnalités sont contrôlés côté serveur.
- **Rôles** : administrateur, commercial (écriture), technicien et comptable (lecture ; le comptable voit l'abonnement).

## Modules startup
- **Apparence (Paramètres → Apparence, admin)** : nom affiché, logo, couleur principale et de barre latérale, police, arrondis, slogan, avec aperçu en direct et palettes. Les couleurs trop claires pour du texte blanc sont refusées. Appliqué à toute l'application de l'entreprise.
- **RH & congés (`/hr`)** : annuaire des salariés (admin : création/édition, lien avec un compte utilisateur, responsable), types de congés et droits annuels **entièrement paramétrables** (aucun quota légal n'est présumé), demandes, validation par l'admin ou le responsable, annulation, soldes. Les jours sont comptés en jours ouvrés lundi-vendredi, **jours fériés non déduits**. Un salarié doit être lié à un compte pour poser ses congés.
- **SAV (`/service`)** : tickets (incident, maintenance, garantie, question), priorités, statuts, assignation, interventions de techniciens avec compte rendu, commentaires, historique automatique, indicateurs (ouverts, en retard, urgents, délai moyen, charge par technicien). Les délais cibles par priorité sont configurables (Délais cibles) ; sans valeur, pas d'échéance. Les heures saisies sont lues à l'heure de Paris. Un technicien ne peut changer que le statut des tickets qui lui sont assignés.
- **Portail client (`/portal`)** : depuis la fiche client (admin/commercial), « Inviter sur le portail » envoie un e-mail d'invitation. Le client consulte ses devis (prix de vente uniquement, jamais les coûts ni marges), télécharge le PDF, accepte ou refuse en ligne, suit ses projets et ouvre des demandes d'assistance avec échanges. Les commentaires SAV sont internes par défaut ; la case « Visible par le client » les publie. Un compte client n'a aucun profil d'entreprise : il n'accède aux données que par des fonctions SQL limitées à son client.

## Mise en route Supabase
1. Exécuter dans l'ordre `supabase/migrations/0001_init.sql`, `0002_storage.sql`, `0003_quotes.sql`, `0004_currency.sql`, `0005_branding.sql`, `0006_hr.sql`, `0007_service.sql`, `0008_portal.sql`.
2. Authentification → URL : renseigner l'URL du site. Pour les invitations d'équipe, modifier le modèle d'e-mail « Invite user » : le lien doit être
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/set-password`
   (idem `type=email` pour « Confirm signup »).
3. Variables d'environnement (voir `.env.example`) : clés Supabase dont `SUPABASE_SERVICE_ROLE_KEY` (serveur uniquement), `NEXT_PUBLIC_SITE_URL`, Stripe, Resend.
4. Stripe : créer 3 prix récurrents mensuels (`STRIPE_PRICE_STARTER|PRO|BUSINESS`), un webhook vers `/api/webhooks/stripe` (événements `checkout.session.completed`, `customer.subscription.created|updated|deleted`) → `STRIPE_WEBHOOK_SECRET`, et activer le portail client.
5. Resend : vérifier le domaine d'envoi et renseigner `RESEND_API_KEY` et `EMAIL_FROM`.
6. Sauvegardes : activer les sauvegardes automatiques (PITR) dans Supabase pour la production.

## Données de démonstration
`supabase/seed.sql` (généré par `npm run seed:generate`, déterministe) crée une entreprise fictive : 10 clients, 15 projets, 20 devis dans tous les statuts (dont 2 révisés), 30 produits, 4 fournisseurs, modèles BT/HTA. Les prix sont inventés. Elle est marquée `is_demo` (formule Business active sans Stripe). Compte : `demo@solarquote.example` / `Demo-SolarQuote-2025` — à supprimer en production. À exécuter dans le SQL Editor après les migrations ; rejouable.

## Démarrage
1. Créer un projet Supabase et suivre « Mise en route Supabase » ci-dessus.
2. Copier `.env.example` vers `.env.local` et renseigner les variables.
3. `npm install --legacy-peer-deps && npm run dev` — tests : `npm test`

Dashboard : taux de conversion = acceptés / devis présentés (envoyé, consulté, accepté, refusé, expiré) ; CA potentiel = devis ouverts (brouillon, en attente, envoyé, consulté) ; marge estimée = devis acceptés HT − coût de revient.
