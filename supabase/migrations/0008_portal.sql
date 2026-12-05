-- Portail client : un client se connecte avec son propre compte (sans profil d'entreprise).
-- Il n'a AUCUN accès direct aux tables : tout passe par des fonctions SECURITY DEFINER
-- qui ne renvoient que ses données, sans coûts ni marges.

create table if not exists customer_accounts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (auth_user_id),
  unique (customer_id)
);
create index if not exists customer_accounts_org_idx on customer_accounts(organization_id);

alter table customer_accounts enable row level security;
drop policy if exists customer_accounts_staff_select on customer_accounts;
create policy customer_accounts_staff_select on customer_accounts for select
  using (organization_id in (select current_org_ids()));
drop policy if exists customer_accounts_own_select on customer_accounts;
create policy customer_accounts_own_select on customer_accounts for select
  using (auth_user_id = auth.uid());
drop policy if exists customer_accounts_staff_update on customer_accounts;
create policy customer_accounts_staff_update on customer_accounts for update
  using (has_role(organization_id, array['admin','commercial']::user_role[]))
  with check (has_role(organization_id, array['admin','commercial']::user_role[]));
drop policy if exists customer_accounts_staff_delete on customer_accounts;
create policy customer_accounts_staff_delete on customer_accounts for delete
  using (has_role(organization_id, array['admin','commercial']::user_role[]));

-- Réponse du client à un devis et visibilité des commentaires SAV.
alter table quotes
  add column if not exists customer_response_at timestamptz,
  add column if not exists customer_response_comment text;

alter table ticket_comments
  add column if not exists visible_to_customer boolean not null default false,
  add column if not exists from_customer boolean not null default false;

alter table service_tickets
  add column if not exists opened_by_customer boolean not null default false;

-- Un commentaire du client est toujours visible par lui ; le profil d'auteur est alors vide.
alter table ticket_comments drop constraint if exists ticket_comments_customer_chk;
alter table ticket_comments add constraint ticket_comments_customer_chk
  check (not from_customer or (visible_to_customer and author_id is null));

-- Helpers --------------------------------------------------------------------
create or replace function public.portal_customer() returns uuid
language sql stable security definer set search_path = public as $$
  select customer_id from customer_accounts where auth_user_id = auth.uid() and is_active
$$;

create or replace function public.portal_org() returns uuid
language sql stable security definer set search_path = public as $$
  select organization_id from customer_accounts where auth_user_id = auth.uid() and is_active
$$;

create or replace function public.portal_require() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare c uuid := portal_customer();
begin
  if c is null then raise exception 'forbidden'; end if;
  return c;
end $$;

-- Lecture ---------------------------------------------------------------------
create or replace function public.portal_overview() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'customer_id', c.id, 'customer_name', c.name, 'organization_id', c.organization_id,
    'organization_name', o.name,
    'quotes_to_answer', (select count(*) from quotes q where q.customer_id = c.id and q.status in ('sent', 'viewed') and (q.valid_until is null or q.valid_until >= current_date)),
    'open_tickets', (select count(*) from service_tickets t where t.customer_id = c.id and t.status not in ('resolved', 'closed')),
    'projects', (select count(*) from projects p where p.customer_id = c.id)
  )
  from customers c join organizations o on o.id = c.organization_id
  where c.id = portal_customer()
$$;

create or replace function public.portal_quotes() returns table (
  id uuid, reference text, status quote_status, valid_until date, currency text, total_ht numeric, total_ttc numeric,
  created_at timestamptz, project_name text, customer_response_at timestamptz
) language sql stable security definer set search_path = public as $$
  select q.id, q.reference, q.status, q.valid_until, q.currency, q.total_ht, q.total_ttc, q.created_at, p.name, q.customer_response_at
  from quotes q left join projects p on p.id = q.project_id
  where q.customer_id = portal_customer() and q.status in ('sent', 'viewed', 'accepted', 'rejected', 'expired')
  order by q.created_at desc
$$;

-- Détail d'un devis envoyé : lignes au prix de vente uniquement. Passe « envoyé » à « consulté ».
create or replace function public.portal_quote(p_quote uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare q quotes; v quote_versions; res jsonb;
begin
  perform portal_require();
  select * into q from quotes where id = p_quote and customer_id = portal_customer()
    and status in ('sent', 'viewed', 'accepted', 'rejected', 'expired');
  if not found then return null; end if;
  if q.status = 'sent' then
    update quotes set status = 'viewed', updated_at = now() where id = q.id;
    q.status := 'viewed';
  end if;
  select * into v from quote_versions where quote_id = q.id and version = q.current_version;
  select jsonb_build_object(
    'id', q.id, 'reference', q.reference, 'status', q.status, 'valid_until', q.valid_until, 'currency', q.currency,
    'created_at', q.created_at, 'version', v.version, 'notes', v.notes,
    'customer_response_at', q.customer_response_at, 'customer_response_comment', q.customer_response_comment,
    'project_name', (select name from projects where id = q.project_id),
    'total_ht', (v.totals->>'totalHt')::numeric, 'total_vat', (v.totals->>'totalVat')::numeric,
    'total_ttc', (v.totals->>'totalTtc')::numeric, 'total_discount', (v.totals->>'totalDiscount')::numeric,
    'vat_by_rate', coalesce(v.totals->'vatByRate', '[]'::jsonb),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'label', i.label, 'quantity', i.quantity, 'unit', i.unit, 'unit_sale_ht', i.unit_sale_ht,
        'discount_rate', i.discount_rate, 'vat_rate', i.vat_rate, 'line_total_ht', i.line_total_ht) order by i.position)
      from quote_items i where i.quote_version_id = v.id), '[]'::jsonb)
  ) into res;
  return res;
end $$;

create or replace function public.portal_projects() returns table (
  id uuid, name text, site_address text, project_date date, installation_type text, status text, total_kwc text
) language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.site_address, p.project_date, p.installation_type, p.status, p.sizing->>'total_kwc'
  from projects p where p.customer_id = portal_customer() order by p.created_at desc
$$;

create or replace function public.portal_tickets() returns table (
  id uuid, ticket_number bigint, title text, kind ticket_kind, status ticket_status, created_at timestamptz, updated_at timestamptz, project_name text
) language sql stable security definer set search_path = public as $$
  select t.id, t.ticket_number, t.title, t.kind, t.status, t.created_at, t.updated_at, p.name
  from service_tickets t left join projects p on p.id = t.project_id
  where t.customer_id = portal_customer() order by t.created_at desc
$$;

create or replace function public.portal_ticket(p_ticket uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare t service_tickets;
begin
  perform portal_require();
  select * into t from service_tickets where id = p_ticket and customer_id = portal_customer();
  if not found then return null; end if;
  return jsonb_build_object(
    'id', t.id, 'ticket_number', t.ticket_number, 'title', t.title, 'description', t.description, 'kind', t.kind,
    'status', t.status, 'created_at', t.created_at, 'resolved_at', t.resolved_at,
    'project_name', (select name from projects where id = t.project_id),
    'comments', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'body', c.body, 'created_at', c.created_at, 'from_customer', c.from_customer) order by c.created_at)
      from ticket_comments c where c.ticket_id = t.id and c.visible_to_customer), '[]'::jsonb),
    'interventions', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'scheduled_at', i.scheduled_at, 'status', i.status) order by i.scheduled_at)
      from interventions i where i.ticket_id = t.id), '[]'::jsonb)
  );
end $$;

-- Écriture --------------------------------------------------------------------
create or replace function public.portal_respond_quote(p_quote uuid, p_accept boolean, p_comment text default null)
returns void language plpgsql security definer set search_path = public as $$
declare q quotes; v_status quote_status := case when p_accept then 'accepted' else 'rejected' end;
begin
  perform portal_require();
  select * into q from quotes where id = p_quote and customer_id = portal_customer() for update;
  if not found then raise exception 'forbidden'; end if;
  if q.status not in ('sent', 'viewed') then raise exception 'quote not answerable'; end if;
  if q.valid_until is not null and q.valid_until < current_date then raise exception 'quote expired'; end if;
  if p_comment is not null and char_length(p_comment) > 2000 then raise exception 'comment too long'; end if;
  update quote_versions set is_locked = true where quote_id = q.id and version = q.current_version;
  update quotes set status = v_status, customer_response_at = now(),
    customer_response_comment = nullif(btrim(p_comment), ''), updated_at = now() where id = q.id;
  insert into audit_logs(organization_id, actor_profile_id, action, entity_type, entity_id, metadata)
  values (q.organization_id, null, 'quote.customer_' || v_status, 'quote', q.id, jsonb_build_object('by', 'customer'));
end $$;

create or replace function public.portal_create_ticket(p_title text, p_description text, p_kind ticket_kind, p_project uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare c uuid := portal_require(); org uuid := portal_org(); new_id uuid;
begin
  if char_length(btrim(coalesce(p_title, ''))) < 3 or char_length(p_title) > 200 then raise exception 'invalid title'; end if;
  if p_description is not null and char_length(p_description) > 4000 then raise exception 'description too long'; end if;
  if p_project is not null and not exists (select 1 from projects where id = p_project and customer_id = c) then raise exception 'invalid project'; end if;
  insert into service_tickets(organization_id, customer_id, project_id, title, description, kind, opened_by_customer)
  values (org, c, p_project, btrim(p_title), nullif(btrim(p_description), ''), p_kind, true)
  returning id into new_id;
  return new_id;
end $$;

create or replace function public.portal_add_comment(p_ticket uuid, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare t service_tickets;
begin
  perform portal_require();
  select * into t from service_tickets where id = p_ticket and customer_id = portal_customer();
  if not found then raise exception 'forbidden'; end if;
  if t.status = 'closed' then raise exception 'ticket closed'; end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 4000 then raise exception 'invalid body'; end if;
  insert into ticket_comments(organization_id, ticket_id, author_id, body, visible_to_customer, from_customer)
  values (t.organization_id, t.id, null, btrim(p_body), true, true);
  -- Un message du client sur un ticket « en attente du client » relance le traitement.
  if t.status = 'waiting_customer' then update service_tickets set status = 'in_progress' where id = t.id; end if;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'portal_customer()', 'portal_org()', 'portal_require()', 'portal_overview()', 'portal_quotes()', 'portal_quote(uuid)',
    'portal_projects()', 'portal_tickets()', 'portal_ticket(uuid)', 'portal_respond_quote(uuid, boolean, text)',
    'portal_create_ticket(text, text, ticket_kind, uuid)', 'portal_add_comment(uuid, text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
