-- Phases 3 à 5 : devis versionnés, audit, paramètres PDF, statut des projets.

-- Paramètres supplémentaires -------------------------------------------------
alter table organization_settings
  add column if not exists rental_rate_daily numeric(12,2),
  add column if not exists delay_text text,
  add column if not exists pdf_template text not null default 'classic' check (pdf_template in ('classic', 'modern', 'minimal')),
  add column if not exists pdf_accent_color text not null default '#16a34a' check (pdf_accent_color ~ '^#[0-9a-fA-F]{6}$'),
  add column if not exists pdf_intro_text text,
  add column if not exists pdf_footer_text text;

alter table projects
  add column if not exists status text not null default 'study' check (status in ('study', 'in_progress')),
  add column if not exists accepted_quote_id uuid references quotes(id) on delete set null;

alter table quote_items
  add column if not exists unit_sale_ht numeric(14,4) not null default 0,
  add column if not exists line_total_ht numeric(14,2) not null default 0;

alter table quote_versions
  add column if not exists notes text;

-- Bucket des logos (privé, dossier = id de l'entreprise) ---------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', false, 2097152, array['image/png', 'image/jpeg'])
on conflict (id) do nothing;

create policy logos_select on storage.objects for select
  using (bucket_id = 'logos' and (storage.foldername(name))[1] in (select o::text from public.current_org_ids() o));

create policy logos_write on storage.objects for all
  using (bucket_id = 'logos' and public.has_role(((storage.foldername(name))[1])::uuid, array['admin']::public.user_role[]))
  with check (bucket_id = 'logos' and public.has_role(((storage.foldername(name))[1])::uuid, array['admin']::public.user_role[]));

-- Politiques : un devis ne se supprime qu'à l'état de brouillon ---------------
drop policy quotes_write on quotes;
create policy quotes_insert on quotes for insert
  with check (has_role(organization_id, array['admin','commercial']::user_role[]));
create policy quotes_update on quotes for update
  using (has_role(organization_id, array['admin','commercial']::user_role[]))
  with check (has_role(organization_id, array['admin','commercial']::user_role[]));
create policy quotes_delete on quotes for delete
  using (status = 'draft' and has_role(organization_id, array['admin','commercial']::user_role[]));

-- Journal d'audit : les membres lisent l'historique des devis, les admins tout.
drop policy audit_select on audit_logs;
create policy audit_select on audit_logs for select
  using (has_role(organization_id, array['admin']::user_role[])
         or (entity_type = 'quote' and organization_id in (select current_org_ids())));

create or replace function public.log_audit(p_org uuid, p_action text, p_entity_type text, p_entity_id uuid, p_metadata jsonb default '{}')
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_org not in (select current_org_ids()) then raise exception 'forbidden'; end if;
  insert into audit_logs(organization_id, actor_profile_id, action, entity_type, entity_id, metadata)
  values (p_org, (select id from profiles where auth_user_id = auth.uid() and organization_id = p_org), p_action, p_entity_type, p_entity_id, coalesce(p_metadata, '{}'));
end $$;
revoke all on function public.log_audit(uuid, text, text, uuid, jsonb) from public, anon;
grant execute on function public.log_audit(uuid, text, text, uuid, jsonb) to authenticated;

-- Immutabilité des versions verrouillées -----------------------------------
create or replace function public.prevent_locked_version_change() returns trigger
language plpgsql as $$
begin
  if old.is_locked and (new.snapshot is distinct from old.snapshot or new.totals is distinct from old.totals or new.is_locked = false) then
    raise exception 'quote version % is locked', old.version;
  end if;
  return new;
end $$;

create or replace function public.prevent_locked_items_change() returns trigger
language plpgsql as $$
declare vid uuid := coalesce(new.quote_version_id, old.quote_version_id);
begin
  if exists (select 1 from quote_versions where id = vid and is_locked) then
    raise exception 'quote version is locked';
  end if;
  return coalesce(new, old);
end $$;
create trigger quote_items_lock before insert or update or delete on quote_items
  for each row execute function prevent_locked_items_change();
create trigger connection_costs_lock before insert or update or delete on connection_costs
  for each row execute function prevent_locked_items_change();

-- Numérotation atomique ------------------------------------------------------
create or replace function public.next_quote_reference(org uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_prefix text; v_n integer;
begin
  if not has_role(org, array['admin','commercial']::user_role[]) then raise exception 'forbidden'; end if;
  update organization_settings set next_quote_number = next_quote_number + 1
    where organization_id = org
    returning quote_prefix, next_quote_number - 1 into v_prefix, v_n;
  if not found then raise exception 'settings not found'; end if;
  return v_prefix || '-' || to_char(now(), 'YYYY') || '-' || lpad(v_n::text, 4, '0');
end $$;
revoke all on function public.next_quote_reference(uuid) from public, anon;
grant execute on function public.next_quote_reference(uuid) to authenticated;

-- Enregistrement atomique d'un devis (création, modification, nouvelle version).
-- SECURITY INVOKER : la RLS s'applique à toutes les écritures.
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
    insert into quotes(organization_id, project_id, customer_id, reference, installation_type, valid_until, created_by)
    values (v_project.organization_id, v_project.id, v_project.customer_id,
            next_quote_reference(v_project.organization_id), v_project.installation_type,
            nullif(p->>'valid_until', '')::date, v_profile)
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
    total_ht = (p->'totals'->>'total_ht')::numeric,
    total_ttc = (p->'totals'->>'total_ttc')::numeric,
    total_cost = (p->'totals'->>'total_cost')::numeric,
    updated_at = now()
  where id = v_quote.id;

  return jsonb_build_object('quote_id', v_quote.id, 'version', v_version, 'reference', v_quote.reference);
end $$;
grant execute on function public.save_quote(jsonb) to authenticated;

-- Changement de statut : verrouille la version courante dès l'envoi ----------
create or replace function public.set_quote_status(p_quote uuid, p_status quote_status) returns void
language plpgsql set search_path = public as $$
declare v_quote quotes;
begin
  select * into v_quote from quotes where id = p_quote for update;
  if not found then raise exception 'quote not found'; end if;
  if p_status in ('sent', 'viewed', 'accepted', 'rejected', 'expired') then
    update quote_versions set is_locked = true where quote_id = p_quote and version = v_quote.current_version;
  end if;
  update quotes set status = p_status, updated_at = now() where id = p_quote;
end $$;
grant execute on function public.set_quote_status(uuid, quote_status) to authenticated;

create or replace function public.expire_overdue_quotes() returns void
language plpgsql set search_path = public as $$
begin
  update quote_versions v set is_locked = true
    from quotes q
    where v.quote_id = q.id and v.version = q.current_version
      and q.status in ('pending', 'sent', 'viewed') and q.valid_until < current_date;
  update quotes set status = 'expired', updated_at = now()
    where status in ('pending', 'sent', 'viewed') and valid_until < current_date;
end $$;
grant execute on function public.expire_overdue_quotes() to authenticated;
