-- Module RH : effectifs et congés. Aucun quota légal n'est présumé : tout est paramétrable.
create type contract_type as enum ('cdi', 'cdd', 'apprenticeship', 'internship', 'freelance', 'other');
create type leave_status as enum ('pending', 'approved', 'rejected', 'cancelled');

create table employees (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  profile_id uuid references profiles(id) on delete set null,
  full_name text not null check (char_length(full_name) between 2 and 200),
  email text,
  phone text,
  job_title text,
  department text,
  contract_type contract_type not null default 'cdi',
  hire_date date,
  end_date date,
  manager_id uuid references employees(id) on delete set null,
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  check (manager_id is null or manager_id <> id),
  check (end_date is null or hire_date is null or end_date >= hire_date)
);
create unique index employees_profile_uq on employees(profile_id) where profile_id is not null;
create index employees_org_idx on employees(organization_id);

create table leave_types (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  color text not null default '#16a34a' check (color ~ '^#[0-9a-fA-F]{6}$'),
  annual_days numeric(5,1) check (annual_days is null or annual_days >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (organization_id, name)
);

-- Droits annuels propres à un salarié (priment sur le droit par défaut du type).
create table leave_balances (
  employee_id uuid not null references employees(id) on delete cascade,
  leave_type_id uuid not null references leave_types(id) on delete cascade,
  year int not null check (year between 2000 and 2100),
  allowance numeric(5,1) not null check (allowance >= 0),
  organization_id uuid not null references organizations(id) on delete cascade,
  primary key (employee_id, leave_type_id, year)
);

create table leave_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  leave_type_id uuid not null references leave_types(id) on delete restrict,
  start_date date not null,
  end_date date not null,
  days numeric(5,1) not null check (days > 0),
  reason text,
  status leave_status not null default 'pending',
  reviewed_by uuid references profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_comment text,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);
create index leave_requests_org_idx on leave_requests(organization_id, start_date);
create index leave_requests_emp_idx on leave_requests(employee_id);

-- Helpers -------------------------------------------------------------------
create or replace function public.my_employee_id(org uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select e.id from employees e join profiles p on p.id = e.profile_id
  where p.auth_user_id = auth.uid() and p.organization_id = org and e.organization_id = org
$$;

-- Jours ouvrés (lundi-vendredi) ; les jours fériés ne sont pas déduits.
create or replace function public.business_days(d1 date, d2 date) returns numeric
language sql immutable as $$
  select count(*)::numeric from generate_series(d1, d2, interval '1 day') g where extract(isodow from g) < 6
$$;

create or replace function public.can_review_leave(org uuid, emp uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select has_role(org, array['admin']::user_role[])
    or (emp is distinct from my_employee_id(org)
        and exists (select 1 from employees e where e.id = emp and e.manager_id = my_employee_id(org)))
$$;

-- RLS -----------------------------------------------------------------------
alter table employees enable row level security;
alter table leave_types enable row level security;
alter table leave_balances enable row level security;
alter table leave_requests enable row level security;

create policy employees_select on employees for select using (organization_id in (select current_org_ids()));
create policy employees_write on employees for all
  using (has_role(organization_id, array['admin']::user_role[]))
  with check (has_role(organization_id, array['admin']::user_role[]));

create policy leave_types_select on leave_types for select using (organization_id in (select current_org_ids()));
create policy leave_types_write on leave_types for all
  using (has_role(organization_id, array['admin']::user_role[]))
  with check (has_role(organization_id, array['admin']::user_role[]));

create policy leave_balances_select on leave_balances for select
  using (has_role(organization_id, array['admin']::user_role[]) or employee_id = my_employee_id(organization_id));
create policy leave_balances_write on leave_balances for all
  using (has_role(organization_id, array['admin']::user_role[]))
  with check (has_role(organization_id, array['admin']::user_role[]));

-- Lecture seule : les écritures passent par les fonctions ci-dessous.
create policy leave_requests_select on leave_requests for select
  using (employee_id = my_employee_id(organization_id) or can_review_leave(organization_id, employee_id));

-- Une demande ne peut référencer que des objets de la même entreprise.
create or replace function public.leave_request_guard() returns trigger
language plpgsql as $$
begin
  if not exists (select 1 from employees where id = new.employee_id and organization_id = new.organization_id)
     or not exists (select 1 from leave_types where id = new.leave_type_id and organization_id = new.organization_id) then
    raise exception 'invalid reference';
  end if;
  return new;
end $$;
create trigger leave_requests_guard before insert on leave_requests
  for each row execute function leave_request_guard();

create or replace function public.leave_allowance(p_emp uuid, p_type uuid, p_year int) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select allowance from leave_balances where employee_id = p_emp and leave_type_id = p_type and year = p_year),
    (select annual_days from leave_types where id = p_type))
$$;

create or replace function public.request_leave(p_employee uuid, p_type uuid, p_start date, p_end date, p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare org uuid; d numeric; allow numeric; used numeric; new_id uuid;
begin
  select organization_id into org from employees where id = p_employee and is_active;
  if org is null or org not in (select current_org_ids()) then raise exception 'forbidden'; end if;
  if p_employee is distinct from my_employee_id(org) and not has_role(org, array['admin']::user_role[]) then
    raise exception 'forbidden';
  end if;
  if not exists (select 1 from leave_types where id = p_type and organization_id = org and is_active) then
    raise exception 'invalid leave type';
  end if;
  if p_end < p_start then raise exception 'invalid dates'; end if;
  if extract(year from p_start) <> extract(year from p_end) then raise exception 'split across years'; end if;
  d := business_days(p_start, p_end);
  if d <= 0 then raise exception 'no working day'; end if;
  if exists (select 1 from leave_requests where employee_id = p_employee and status in ('pending','approved')
             and start_date <= p_end and end_date >= p_start) then
    raise exception 'overlap';
  end if;
  allow := leave_allowance(p_employee, p_type, extract(year from p_start)::int);
  if allow is not null then
    select coalesce(sum(days), 0) into used from leave_requests
      where employee_id = p_employee and leave_type_id = p_type and status in ('pending','approved')
        and extract(year from start_date) = extract(year from p_start);
    if used + d > allow then raise exception 'insufficient balance'; end if;
  end if;
  insert into leave_requests(organization_id, employee_id, leave_type_id, start_date, end_date, days, reason)
  values (org, p_employee, p_type, p_start, p_end, d, nullif(trim(p_reason), '')) returning id into new_id;
  return new_id;
end $$;

create or replace function public.review_leave(p_request uuid, p_approve boolean, p_comment text)
returns void language plpgsql security definer set search_path = public as $$
declare r leave_requests;
begin
  select * into r from leave_requests where id = p_request for update;
  if not found or not can_review_leave(r.organization_id, r.employee_id) then raise exception 'forbidden'; end if;
  if r.status <> 'pending' then raise exception 'not pending'; end if;
  update leave_requests set status = case when p_approve then 'approved'::leave_status else 'rejected'::leave_status end,
    reviewed_by = (select id from profiles where auth_user_id = auth.uid() and organization_id = r.organization_id),
    reviewed_at = now(), review_comment = nullif(trim(p_comment), '')
  where id = p_request;
end $$;

create or replace function public.cancel_leave(p_request uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r leave_requests;
begin
  select * into r from leave_requests where id = p_request for update;
  if not found then raise exception 'forbidden'; end if;
  if not (coalesce(r.employee_id = my_employee_id(r.organization_id), false) or has_role(r.organization_id, array['admin']::user_role[])) then
    raise exception 'forbidden';
  end if;
  if r.status in ('rejected','cancelled') then raise exception 'cannot cancel'; end if;
  if r.status = 'pending' or (r.status = 'approved' and r.start_date > current_date) or has_role(r.organization_id, array['admin']::user_role[]) then
    update leave_requests set status = 'cancelled' where id = p_request;
  else
    raise exception 'cannot cancel';
  end if;
end $$;

revoke all on function public.request_leave(uuid, uuid, date, date, text), public.review_leave(uuid, boolean, text), public.cancel_leave(uuid) from public, anon;
grant execute on function public.request_leave(uuid, uuid, date, date, text), public.review_leave(uuid, boolean, text), public.cancel_leave(uuid) to authenticated;
