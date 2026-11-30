-- SolarQuote — schéma initial multi-tenant avec RLS.
create extension if not exists "pgcrypto";

create type user_role as enum ('admin', 'commercial', 'technician', 'accountant');
create type customer_type as enum ('individual', 'company', 'public_body');
create type quote_status as enum ('draft', 'pending', 'sent', 'viewed', 'accepted', 'rejected', 'expired');
create type connection_type as enum ('BT', 'MT_HTA');
create type plan_code as enum ('starter', 'pro', 'business');

create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 200),
  siret text,
  vat_number text,
  email text,
  phone text,
  address text,
  postal_code text,
  city text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  organization_id uuid not null references organizations(id) on delete cascade,
  full_name text not null default '',
  role user_role not null default 'commercial',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (auth_user_id, organization_id)
);
create index profiles_auth_user_idx on profiles(auth_user_id);
create index profiles_org_idx on profiles(organization_id);

create table organization_settings (
  organization_id uuid primary key references organizations(id) on delete cascade,
  logo_path text,
  quote_prefix text not null default 'DEV',
  next_quote_number integer not null default 1 check (next_quote_number > 0),
  default_margin_mode text not null default 'markup' check (default_margin_mode in ('markup', 'margin')),
  default_margin_rate numeric(6,4),
  labor_hourly_rate numeric(12,2),
  travel_cost numeric(12,2),
  bank_details text,
  terms_and_conditions text,
  payment_terms text,
  quote_validity_days integer not null default 30 check (quote_validity_days > 0),
  updated_at timestamptz not null default now()
);

create table customers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  type customer_type not null default 'individual',
  name text not null,
  address text,
  postal_code text,
  city text,
  email text,
  phone text,
  siret text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index customers_org_idx on customers(organization_id);

create table suppliers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  notes text,
  created_at timestamptz not null default now()
);
create index suppliers_org_idx on suppliers(organization_id);

create table products (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  supplier_id uuid references suppliers(id) on delete set null,
  category text not null,
  name text not null,
  brand text,
  reference text,
  purchase_price_ht numeric(14,4) not null check (purchase_price_ht >= 0),
  sale_price_ht numeric(14,4) check (sale_price_ht >= 0),
  vat_rate numeric(5,2) not null check (vat_rate >= 0 and vat_rate <= 100),
  unit text not null default 'unité',
  description text,
  datasheet_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_org_idx on products(organization_id, category);

create table projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete restrict,
  owner_profile_id uuid references profiles(id) on delete set null,
  name text not null,
  site_address text,
  project_date date,
  installation_type text not null,
  connection_type connection_type not null,
  description text,
  sizing jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_org_idx on projects(organization_id);
create index projects_customer_idx on projects(customer_id);

create table quotes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  project_id uuid not null references projects(id) on delete restrict,
  customer_id uuid not null references customers(id) on delete restrict,
  reference text not null,
  status quote_status not null default 'draft',
  installation_type text,
  current_version integer not null default 1,
  valid_until date,
  total_ht numeric(14,2) not null default 0,
  total_ttc numeric(14,2) not null default 0,
  total_cost numeric(14,2) not null default 0,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, reference)
);
create index quotes_org_status_idx on quotes(organization_id, status);
create index quotes_project_idx on quotes(project_id);

create table quote_versions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  quote_id uuid not null references quotes(id) on delete cascade,
  version integer not null check (version > 0),
  snapshot jsonb not null default '{}'::jsonb,
  totals jsonb not null default '{}'::jsonb,
  is_locked boolean not null default false,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (quote_id, version)
);
create index quote_versions_org_idx on quote_versions(organization_id);

create table quote_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  quote_version_id uuid not null references quote_versions(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  cost_category text not null,
  label text not null,
  quantity numeric(14,3) not null check (quantity >= 0),
  unit text not null default 'unité',
  unit_cost_ht numeric(14,4) not null check (unit_cost_ht >= 0),
  margin_rate numeric(6,4),
  discount_rate numeric(6,4) not null default 0,
  vat_rate numeric(5,2) not null,
  product_snapshot jsonb not null default '{}'::jsonb,
  position integer not null default 0
);
create index quote_items_version_idx on quote_items(quote_version_id);

create table cost_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  connection_type connection_type not null,
  name text not null,
  lines jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index cost_templates_org_idx on cost_templates(organization_id);

create table connection_costs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  quote_version_id uuid references quote_versions(id) on delete cascade,
  connection_type connection_type not null,
  item_key text not null,
  label text not null,
  amount_ht numeric(14,2) not null check (amount_ht >= 0),
  vat_rate numeric(5,2) not null,
  source text not null default 'manual' check (source in ('manual', 'study', 'supplier', 'grid_operator')),
  notes text
);
create index connection_costs_org_idx on connection_costs(organization_id);

create table subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references organizations(id) on delete cascade,
  plan plan_code not null default 'starter',
  status text not null default 'incomplete',
  stripe_customer_id text,
  stripe_subscription_id text,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  actor_profile_id uuid references profiles(id) on delete set null,
  action text not null,
  entity_type text,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_org_idx on audit_logs(organization_id, created_at desc);

-- Helpers RLS -------------------------------------------------------------
create or replace function public.current_org_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select organization_id from profiles where auth_user_id = auth.uid() and is_active
$$;

create or replace function public.has_role(org uuid, roles user_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles
    where auth_user_id = auth.uid() and organization_id = org and is_active and role = any(roles)
  )
$$;

-- Inscription : crée l'entreprise, le profil administrateur, les paramètres et l'abonnement.
create or replace function public.create_organization(org_name text, member_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare new_org uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  insert into organizations(name) values (org_name) returning id into new_org;
  insert into profiles(auth_user_id, organization_id, full_name, role)
    values (auth.uid(), new_org, member_name, 'admin');
  insert into organization_settings(organization_id) values (new_org);
  insert into subscriptions(organization_id) values (new_org);
  return new_org;
end $$;
revoke all on function public.create_organization(text, text) from public, anon;
grant execute on function public.create_organization(text, text) to authenticated;

-- RLS ---------------------------------------------------------------------
alter table organizations enable row level security;
alter table profiles enable row level security;
alter table organization_settings enable row level security;
alter table subscriptions enable row level security;
alter table audit_logs enable row level security;

create policy org_select on organizations for select using (id in (select current_org_ids()));
create policy org_update on organizations for update
  using (has_role(id, array['admin']::user_role[])) with check (has_role(id, array['admin']::user_role[]));

create policy profiles_select on profiles for select using (organization_id in (select current_org_ids()));
create policy profiles_admin_write on profiles for all
  using (has_role(organization_id, array['admin']::user_role[]))
  with check (has_role(organization_id, array['admin']::user_role[]));

create policy settings_select on organization_settings for select using (organization_id in (select current_org_ids()));
create policy settings_admin_write on organization_settings for update
  using (has_role(organization_id, array['admin']::user_role[]))
  with check (has_role(organization_id, array['admin']::user_role[]));

-- Les abonnements ne sont modifiés que par le webhook Stripe (clé de service).
create policy subscriptions_select on subscriptions for select
  using (has_role(organization_id, array['admin','accountant']::user_role[]));

-- Les journaux sont écrits côté serveur ; lecture réservée aux administrateurs.
create policy audit_select on audit_logs for select using (has_role(organization_id, array['admin']::user_role[]));

do $$
declare t text;
begin
  foreach t in array array['customers','suppliers','products','projects','quotes','quote_versions','quote_items','cost_templates','connection_costs'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy %I on %I for select using (organization_id in (select current_org_ids()))', t || '_select', t);
    execute format($p$create policy %I on %I for all
      using (has_role(organization_id, array['admin','commercial']::user_role[]))
      with check (has_role(organization_id, array['admin','commercial']::user_role[]))$p$, t || '_write', t);
  end loop;
end $$;

-- Une version verrouillée (envoyée/acceptée) ne peut plus être modifiée.
create or replace function public.prevent_locked_version_change() returns trigger
language plpgsql as $$
begin
  if old.is_locked and (new.snapshot is distinct from old.snapshot or new.totals is distinct from old.totals) then
    raise exception 'quote version % is locked', old.version;
  end if;
  return new;
end $$;
create trigger quote_versions_lock before update on quote_versions
  for each row execute function prevent_locked_version_change();
