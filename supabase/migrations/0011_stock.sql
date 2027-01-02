-- Gestion de stock : suivi optionnel par produit, décrément à l'acceptation d'un devis.
-- Rien n'est bloquant : le stock peut devenir négatif, l'application affiche un avertissement.

alter table products
  add column if not exists track_stock boolean not null default false,
  add column if not exists stock_qty numeric(14,3) not null default 0,
  add column if not exists stock_alert_qty numeric(14,3) not null default 0 check (stock_alert_qty >= 0);

create table if not exists stock_movements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  quote_id uuid references quotes(id) on delete set null,
  delta numeric(14,3) not null,
  reason text not null check (reason in ('quote_accepted', 'manual', 'initial')),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists stock_movements_product_idx on stock_movements(product_id, created_at desc);
create unique index if not exists stock_movements_quote_once on stock_movements(quote_id, product_id) where reason = 'quote_accepted';

alter table stock_movements enable row level security;
create policy stock_movements_select on stock_movements for select
  using (organization_id in (select current_org_ids()));

-- Décrément automatique quand un devis passe à « accepté » (acceptation interne ou via le portail client).
create or replace function public.apply_quote_stock() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'accepted' and old.status is distinct from 'accepted' then
    with need as (
      select qi.product_id, sum(qi.quantity) as q
      from quote_items qi
      join quote_versions qv on qv.id = qi.quote_version_id
      where qv.quote_id = new.id and qv.version = new.current_version and qi.product_id is not null
      group by qi.product_id
    ), upd as (
      update products p set stock_qty = p.stock_qty - need.q, updated_at = now()
      from need
      where p.id = need.product_id and p.track_stock and p.organization_id = new.organization_id
      returning p.id as product_id, need.q as q
    )
    insert into stock_movements(organization_id, product_id, quote_id, delta, reason)
    select new.organization_id, product_id, new.id, -q, 'quote_accepted' from upd
    on conflict do nothing;
  end if;
  return new;
end $$;

drop trigger if exists quotes_apply_stock on quotes;
create trigger quotes_apply_stock after update of status on quotes
  for each row execute function public.apply_quote_stock();

-- Ajustement manuel (réception, inventaire, casse…), tracé dans l'historique.
create or replace function public.adjust_stock(p_product uuid, p_delta numeric, p_note text default null, p_reason text default 'manual')
returns numeric language plpgsql security definer set search_path = public as $$
declare p products; v_qty numeric;
begin
  select * into p from products where id = p_product for update;
  if not found or not has_role(p.organization_id, array['admin','commercial']::user_role[]) then raise exception 'forbidden'; end if;
  if p_reason not in ('manual', 'initial') then raise exception 'invalid reason'; end if;
  update products set stock_qty = stock_qty + p_delta, updated_at = now() where id = p_product returning stock_qty into v_qty;
  insert into stock_movements(organization_id, product_id, delta, reason, note)
  values (p.organization_id, p_product, p_delta, p_reason, nullif(btrim(p_note), ''));
  return v_qty;
end $$;
grant execute on function public.adjust_stock(uuid, numeric, text, text) to authenticated;
