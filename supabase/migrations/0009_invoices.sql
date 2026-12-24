-- Factures : générées à partir d'un devis accepté (une facture par devis).
-- Les lignes et les totaux sont figés dans la facture : modifier le catalogue ou le devis ensuite ne la change pas.

alter table organization_settings
  add column if not exists invoice_prefix text not null default 'FAC',
  add column if not exists next_invoice_number integer not null default 1;

create table if not exists invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  quote_id uuid not null references quotes(id),
  quote_version integer not null,
  project_id uuid references projects(id) on delete set null,
  customer_id uuid not null references customers(id),
  reference text not null,
  status text not null default 'draft' check (status in ('draft', 'issued', 'paid', 'cancelled')),
  issue_date date not null default current_date,
  currency text not null default 'EUR',
  snapshot jsonb not null default '{}'::jsonb,
  total_ht numeric(14,2) not null default 0,
  total_vat numeric(14,2) not null default 0,
  total_ttc numeric(14,2) not null default 0,
  stamp_duty numeric(14,2) not null default 0 check (stamp_duty >= 0),
  advance_rate numeric(5,2) not null default 0 check (advance_rate between 0 and 100),
  financing_label text,
  financing_amount numeric(14,2) not null default 0 check (financing_amount >= 0),
  bank_for text,
  delivery_text text,
  validity_text text,
  conditions_text text,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  paid_at timestamptz,
  unique (organization_id, reference),
  unique (quote_id)
);
create index if not exists invoices_org_idx on invoices(organization_id, created_at desc);
create index if not exists invoices_customer_idx on invoices(customer_id);

alter table invoices enable row level security;
create policy invoices_select on invoices for select using (organization_id in (select current_org_ids()));
create policy invoices_insert on invoices for insert
  with check (has_role(organization_id, array['admin','commercial','accountant']::user_role[]));
create policy invoices_update on invoices for update
  using (has_role(organization_id, array['admin','commercial','accountant']::user_role[]))
  with check (has_role(organization_id, array['admin','commercial','accountant']::user_role[]));
-- Pas de suppression : une facture s'annule (statut « cancelled ») pour garder la numérotation continue.

create or replace function public.next_invoice_reference(org uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_prefix text; v_n integer;
begin
  if not has_role(org, array['admin','commercial','accountant']::user_role[]) then raise exception 'forbidden'; end if;
  update organization_settings set next_invoice_number = next_invoice_number + 1
    where organization_id = org
    returning invoice_prefix, next_invoice_number - 1 into v_prefix, v_n;
  if not found then raise exception 'settings not found'; end if;
  return v_prefix || '-' || to_char(now(), 'YYYY') || '-' || lpad(v_n::text, 4, '0');
end $$;
revoke all on function public.next_invoice_reference(uuid) from public, anon;
grant execute on function public.next_invoice_reference(uuid) to authenticated;

-- Les membres lisent aussi l'historique des factures.
drop policy audit_select on audit_logs;
create policy audit_select on audit_logs for select
  using (has_role(organization_id, array['admin']::user_role[])
         or (entity_type in ('quote', 'invoice') and organization_id in (select current_org_ids())));
