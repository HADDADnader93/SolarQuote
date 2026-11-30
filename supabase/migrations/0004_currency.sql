-- Devise par devis (EUR ou TND). Les anciens devis restent en EUR.
alter table quotes add column if not exists currency text not null default 'EUR';
alter table quotes drop constraint if exists quotes_currency_check;
alter table quotes add constraint quotes_currency_check check (currency in ('EUR', 'TND'));

create or replace function public.save_quote(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare
  v_quote quotes;
  v_project projects;
  v_version integer;
  v_vid uuid;
  v_locked boolean;
  v_new boolean := coalesce((p->>'new_version')::boolean, false);
  v_profile uuid;
begin
  if exists (
    select 1 from jsonb_array_elements(coalesce(p->'items', '[]')) i
    where nullif(i->>'product_id', '') is not null
      and not exists (select 1 from products where id = (i->>'product_id')::uuid)
  ) then raise exception 'unknown product'; end if;

  if nullif(p->>'quote_id', '') is null then
    select * into v_project from projects where id = (p->>'project_id')::uuid;
    if not found then raise exception 'project not found'; end if;
    select id into v_profile from profiles where auth_user_id = auth.uid() and organization_id = v_project.organization_id;
    insert into quotes(organization_id, project_id, customer_id, reference, installation_type, valid_until, currency, created_by)
    values (v_project.organization_id, v_project.id, v_project.customer_id,
            next_quote_reference(v_project.organization_id), v_project.installation_type,
            nullif(p->>'valid_until', '')::date, coalesce(nullif(p->>'currency', ''), 'EUR'), v_profile)
    returning * into v_quote;
    v_version := 1;
    insert into quote_versions(organization_id, quote_id, version, snapshot, totals, created_by, notes)
    values (v_quote.organization_id, v_quote.id, 1, p->'snapshot', p->'totals', v_profile, p->>'notes')
    returning id into v_vid;
  else
    select * into v_quote from quotes where id = (p->>'quote_id')::uuid for update;
    if not found then raise exception 'quote not found'; end if;
    if v_quote.status = 'accepted' then raise exception 'accepted quote cannot be modified'; end if;
    select id, is_locked into v_vid, v_locked from quote_versions
      where quote_id = v_quote.id and version = v_quote.current_version;
    select id into v_profile from profiles where auth_user_id = auth.uid() and organization_id = v_quote.organization_id;

    if v_new or v_locked then
      v_version := v_quote.current_version + 1;
      insert into quote_versions(organization_id, quote_id, version, snapshot, totals, created_by, notes)
      values (v_quote.organization_id, v_quote.id, v_version, p->'snapshot', p->'totals', v_profile, p->>'notes')
      returning id into v_vid;
    else
      v_version := v_quote.current_version;
      update quote_versions set snapshot = p->'snapshot', totals = p->'totals', notes = p->>'notes' where id = v_vid;
      delete from quote_items where quote_version_id = v_vid;
      delete from connection_costs where quote_version_id = v_vid;
    end if;
  end if;

  insert into quote_items(organization_id, quote_version_id, product_id, cost_category, label, quantity, unit,
                          unit_cost_ht, margin_rate, discount_rate, vat_rate, product_snapshot, position,
                          unit_sale_ht, line_total_ht)
  select v_quote.organization_id, v_vid, nullif(i->>'product_id', '')::uuid, i->>'cost_category', i->>'label',
         (i->>'quantity')::numeric, coalesce(i->>'unit', 'unité'), (i->>'unit_cost_ht')::numeric,
         nullif(i->>'margin_rate', '')::numeric, coalesce((i->>'discount_rate')::numeric, 0), (i->>'vat_rate')::numeric,
         coalesce(i->'product_snapshot', '{}'), (ord - 1)::integer,
         (i->>'unit_sale_ht')::numeric, (i->>'line_total_ht')::numeric
  from jsonb_array_elements(coalesce(p->'items', '[]')) with ordinality as t(i, ord);

  insert into connection_costs(organization_id, quote_version_id, connection_type, item_key, label, amount_ht, vat_rate, source, notes)
  select v_quote.organization_id, v_vid, (c->>'connection_type')::connection_type, c->>'item_key', c->>'label',
         (c->>'amount_ht')::numeric, (c->>'vat_rate')::numeric, coalesce(c->>'source', 'manual'), c->>'notes'
  from jsonb_array_elements(coalesce(p->'connection_costs', '[]')) c;

  update quotes set
    current_version = v_version,
    status = case when v_new or v_locked then 'draft' else v_quote.status end,
    valid_until = nullif(p->>'valid_until', '')::date,
    currency = coalesce(nullif(p->>'currency', ''), v_quote.currency),
    total_ht = (p->'totals'->>'total_ht')::numeric,
    total_ttc = (p->'totals'->>'total_ttc')::numeric,
    total_cost = (p->'totals'->>'total_cost')::numeric,
    updated_at = now()
  where id = v_quote.id;

  return jsonb_build_object('quote_id', v_quote.id, 'version', v_version, 'reference', v_quote.reference);
end $$;
grant execute on function public.save_quote(jsonb) to authenticated;
