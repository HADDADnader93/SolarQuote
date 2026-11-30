-- Service après-vente : tickets, commentaires, interventions techniciens, historique.
create type ticket_kind as enum ('incident', 'maintenance', 'warranty', 'question');
create type ticket_priority as enum ('low', 'normal', 'high', 'urgent');
create type ticket_status as enum ('open', 'assigned', 'in_progress', 'waiting_customer', 'resolved', 'closed');
create type intervention_status as enum ('planned', 'done', 'cancelled');

-- Délais cibles (heures) par priorité, ex. {"urgent": 4}. Aucun délai n'est présumé.
alter table organization_settings add column if not exists sav_sla_hours jsonb not null default '{}'::jsonb;

create table service_tickets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  ticket_number bigint not null,
  customer_id uuid not null references customers(id) on delete restrict,
  project_id uuid references projects(id) on delete set null,
  title text not null check (char_length(title) between 3 and 200),
  description text,
  kind ticket_kind not null default 'incident',
  priority ticket_priority not null default 'normal',
  status ticket_status not null default 'open',
  assigned_to uuid references profiles(id) on delete set null,
  due_at timestamptz,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (organization_id, ticket_number)
);
create index service_tickets_org_idx on service_tickets(organization_id, status);
create index service_tickets_assignee_idx on service_tickets(assigned_to);
create index service_tickets_customer_idx on service_tickets(customer_id);

create table ticket_comments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  ticket_id uuid not null references service_tickets(id) on delete cascade,
  author_id uuid references profiles(id) on delete set null,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index ticket_comments_ticket_idx on ticket_comments(ticket_id, created_at);

create table interventions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  ticket_id uuid not null references service_tickets(id) on delete cascade,
  technician_id uuid references profiles(id) on delete set null,
  scheduled_at timestamptz not null,
  duration_minutes int check (duration_minutes is null or duration_minutes between 1 and 1440),
  status intervention_status not null default 'planned',
  report text,
  created_at timestamptz not null default now()
);
create index interventions_ticket_idx on interventions(ticket_id);
create index interventions_tech_idx on interventions(technician_id, scheduled_at);

create table ticket_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  ticket_id uuid not null references service_tickets(id) on delete cascade,
  actor_id uuid references profiles(id) on delete set null,
  event text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index ticket_events_ticket_idx on ticket_events(ticket_id, created_at);

create or replace function public.my_profile_id(org uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select id from profiles where auth_user_id = auth.uid() and organization_id = org and is_active
$$;

-- Numérotation par entreprise, cohérence des références et dates de résolution.
create or replace function public.service_ticket_before() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext(new.organization_id::text));
    select coalesce(max(ticket_number), 0) + 1 into new.ticket_number from service_tickets where organization_id = new.organization_id;
  else
    new.ticket_number := old.ticket_number;
    new.organization_id := old.organization_id;
    new.updated_at := now();
  end if;
  if not exists (select 1 from customers where id = new.customer_id and organization_id = new.organization_id) then
    raise exception 'invalid customer';
  end if;
  if new.project_id is not null and not exists (select 1 from projects where id = new.project_id and organization_id = new.organization_id and customer_id = new.customer_id) then
    raise exception 'invalid project';
  end if;
  if new.assigned_to is not null and not exists (select 1 from profiles where id = new.assigned_to and organization_id = new.organization_id and is_active) then
    raise exception 'invalid assignee';
  end if;
  if new.status in ('resolved', 'closed') then
    new.resolved_at := coalesce(new.resolved_at, now());
  else
    new.resolved_at := null;
  end if;
  return new;
end $$;
create trigger service_tickets_before before insert or update on service_tickets
  for each row execute function service_ticket_before();

create or replace function public.service_ticket_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare actor uuid := my_profile_id(new.organization_id);
begin
  if tg_op = 'INSERT' then
    insert into ticket_events(organization_id, ticket_id, actor_id, event, detail)
    values (new.organization_id, new.id, actor, 'created', jsonb_build_object('priority', new.priority));
  else
    if new.status is distinct from old.status then
      insert into ticket_events(organization_id, ticket_id, actor_id, event, detail)
      values (new.organization_id, new.id, actor, 'status', jsonb_build_object('from', old.status, 'to', new.status));
    end if;
    if new.assigned_to is distinct from old.assigned_to then
      insert into ticket_events(organization_id, ticket_id, actor_id, event, detail)
      values (new.organization_id, new.id, actor, 'assigned', jsonb_build_object('to', new.assigned_to));
    end if;
    if new.priority is distinct from old.priority then
      insert into ticket_events(organization_id, ticket_id, actor_id, event, detail)
      values (new.organization_id, new.id, actor, 'priority', jsonb_build_object('from', old.priority, 'to', new.priority));
    end if;
  end if;
  return null;
end $$;
create trigger service_tickets_after after insert or update on service_tickets
  for each row execute function service_ticket_after();

-- Les commentaires et interventions doivent appartenir à l'entreprise du ticket.
create or replace function public.ticket_child_guard() returns trigger
language plpgsql as $$
begin
  if not exists (select 1 from service_tickets where id = new.ticket_id and organization_id = new.organization_id) then
    raise exception 'invalid ticket';
  end if;
  return new;
end $$;
create trigger ticket_comments_guard before insert on ticket_comments for each row execute function ticket_child_guard();
create trigger interventions_guard before insert on interventions for each row execute function ticket_child_guard();

-- RLS -----------------------------------------------------------------------
alter table service_tickets enable row level security;
alter table ticket_comments enable row level security;
alter table interventions enable row level security;
alter table ticket_events enable row level security;

create policy tickets_select on service_tickets for select using (organization_id in (select current_org_ids()));
create policy tickets_insert on service_tickets for insert
  with check (has_role(organization_id, array['admin','commercial','technician']::user_role[]));
create policy tickets_update on service_tickets for update
  using (has_role(organization_id, array['admin','commercial']::user_role[]))
  with check (has_role(organization_id, array['admin','commercial']::user_role[]));
create policy tickets_delete on service_tickets for delete
  using (has_role(organization_id, array['admin']::user_role[]));

create policy comments_select on ticket_comments for select using (organization_id in (select current_org_ids()));
create policy comments_insert on ticket_comments for insert
  with check (has_role(organization_id, array['admin','commercial','technician']::user_role[]) and author_id = my_profile_id(organization_id));

create policy interventions_select on interventions for select using (organization_id in (select current_org_ids()));
create policy interventions_insert on interventions for insert
  with check (has_role(organization_id, array['admin','commercial']::user_role[])
    or (has_role(organization_id, array['technician']::user_role[]) and technician_id = my_profile_id(organization_id)));
create policy interventions_update on interventions for update
  using (has_role(organization_id, array['admin','commercial']::user_role[])
    or (has_role(organization_id, array['technician']::user_role[]) and technician_id = my_profile_id(organization_id)))
  with check (has_role(organization_id, array['admin','commercial']::user_role[])
    or (has_role(organization_id, array['technician']::user_role[]) and technician_id = my_profile_id(organization_id)));
create policy interventions_delete on interventions for delete
  using (has_role(organization_id, array['admin','commercial']::user_role[]));

create policy events_select on ticket_events for select using (organization_id in (select current_org_ids()));

-- Un technicien ne peut agir que sur les tickets qui lui sont assignés.
create or replace function public.set_ticket_status(p_ticket uuid, p_status ticket_status)
returns void language plpgsql security definer set search_path = public as $$
declare t service_tickets;
begin
  select * into t from service_tickets where id = p_ticket for update;
  if not found or t.organization_id not in (select current_org_ids()) then raise exception 'forbidden'; end if;
  if not (has_role(t.organization_id, array['admin','commercial']::user_role[])
          or (has_role(t.organization_id, array['technician']::user_role[]) and t.assigned_to is not distinct from my_profile_id(t.organization_id) and t.assigned_to is not null)) then
    raise exception 'forbidden';
  end if;
  update service_tickets set status = p_status where id = p_ticket;
end $$;
revoke all on function public.set_ticket_status(uuid, ticket_status) from public, anon;
grant execute on function public.set_ticket_status(uuid, ticket_status) to authenticated;
