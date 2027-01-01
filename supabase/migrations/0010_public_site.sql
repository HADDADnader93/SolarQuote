-- Site vitrine public par entreprise (/s/<slug>) : estimation indicative + demande de rendez-vous avec un expert.
-- Les hypothèses de l'estimation (rendement, prix, tarif d'électricité, surface par kWc) sont saisies par l'entreprise : rien n'est inventé par l'application.

alter table organization_settings
  add column if not exists site_enabled boolean not null default false,
  add column if not exists site_slug text check (site_slug is null or site_slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  add column if not exists site_headline text check (site_headline is null or char_length(site_headline) <= 120),
  add column if not exists site_about text check (site_about is null or char_length(site_about) <= 2000),
  add column if not exists site_services text check (site_services is null or char_length(site_services) <= 1000),
  add column if not exists site_expert_hours text check (site_expert_hours is null or char_length(site_expert_hours) <= 200),
  add column if not exists est_yield_kwh_kwc numeric(8,2) check (est_yield_kwh_kwc is null or est_yield_kwh_kwc > 0),
  add column if not exists est_price_per_kwc numeric(12,2) check (est_price_per_kwc is null or est_price_per_kwc > 0),
  add column if not exists est_elec_price_kwh numeric(8,4) check (est_elec_price_kwh is null or est_elec_price_kwh > 0),
  add column if not exists est_m2_per_kwc numeric(6,2) check (est_m2_per_kwc is null or est_m2_per_kwc > 0),
  add column if not exists est_currency text not null default 'EUR';

create unique index if not exists organization_settings_site_slug_idx on organization_settings(site_slug) where site_slug is not null;

create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  status text not null default 'new' check (status in ('new', 'contacted', 'scheduled', 'closed')),
  name text not null,
  email text not null,
  phone text,
  city text,
  postal_code text,
  project_type text,
  annual_kwh numeric(12,2),
  monthly_bill numeric(12,2),
  area_m2 numeric(10,2),
  roof_type text,
  orientation text,
  estimate jsonb,
  preferred_date date,
  preferred_slot text,
  message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists leads_org_idx on leads(organization_id, created_at desc);

alter table leads enable row level security;
-- Pas de politique d'insertion : les demandes publiques sont créées côté serveur (clé service) après validation.
create policy leads_select on leads for select using (has_role(organization_id, array['admin','commercial']::user_role[]));
create policy leads_update on leads for update
  using (has_role(organization_id, array['admin','commercial']::user_role[]))
  with check (has_role(organization_id, array['admin','commercial']::user_role[]));
create policy leads_delete on leads for delete using (has_role(organization_id, array['admin']::user_role[]));
