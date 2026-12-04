-- Keep privileged implementation functions out of the exposed public schema.
create schema if not exists roqiot_private;
revoke all on schema roqiot_private from public;
grant usage on schema roqiot_private to authenticated;

alter function public.handle_new_user() set schema roqiot_private;
alter function public.has_role(public.app_role) set schema roqiot_private;
alter function public.is_staff() set schema roqiot_private;
alter function public.t_audit() set schema roqiot_private;
alter function public.t_order_events() set schema roqiot_private;
alter function public.t_request_events() set schema roqiot_private;
alter function public.respond_to_quotation(uuid, text) set schema roqiot_private;

create or replace function roqiot_private.has_role(r public.app_role)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = r
  );
$$;

create or replace function roqiot_private.is_staff()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role in ('admin','staff','engineer')
  );
$$;

create or replace function roqiot_private.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, phone) values (new.id, new.phone);
  insert into public.user_roles (user_id, role) values (new.id, 'customer');
  return new;
end;
$$;

create or replace function roqiot_private.t_request_events()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.request_events (request_id, status, actor_id)
      values (new.id, new.status, auth.uid());
  end if;
  return new;
end;
$$;

create or replace function roqiot_private.t_order_events()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.order_events (order_id, status, actor_id)
      values (new.id, new.status, auth.uid());
  end if;
  return new;
end;
$$;

create or replace function roqiot_private.t_audit()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if roqiot_private.is_staff() then
    insert into public.audit_logs (actor_id, action, table_name, row_id, old_data, new_data)
    values (
      auth.uid(), tg_op, tg_table_name,
      coalesce((to_jsonb(new)->>'id'), (to_jsonb(old)->>'id'), (to_jsonb(new)->>'key')),
      case when tg_op <> 'INSERT' then to_jsonb(old) end,
      case when tg_op <> 'DELETE' then to_jsonb(new) end
    );
  end if;
  return coalesce(new, old);
end;
$$;

create or replace function roqiot_private.respond_to_quotation(q uuid, decision text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if decision not in ('approved','declined') then
    raise exception 'invalid decision';
  end if;
  update public.quotations set customer_decision = decision
   where id = q and status = 'published'
     and request_id in (
       select id from public.design_requests where owner_id = auth.uid()
     );
  if not found then raise exception 'Quotation not found'; end if;
end;
$$;

create function public.respond_to_quotation(q uuid, decision text)
returns void language sql security invoker set search_path = ''
as $$
  select roqiot_private.respond_to_quotation(q, decision);
$$;

revoke all on function roqiot_private.handle_new_user() from public, anon, authenticated;
revoke all on function roqiot_private.has_role(public.app_role) from public, anon, authenticated;
revoke all on function roqiot_private.is_staff() from public, anon, authenticated;
revoke all on function roqiot_private.t_audit() from public, anon, authenticated;
revoke all on function roqiot_private.t_order_events() from public, anon, authenticated;
revoke all on function roqiot_private.t_request_events() from public, anon, authenticated;
revoke all on function roqiot_private.respond_to_quotation(uuid, text) from public, anon, authenticated;
grant execute on function roqiot_private.has_role(public.app_role) to authenticated;
grant execute on function roqiot_private.is_staff() to authenticated;
grant execute on function roqiot_private.respond_to_quotation(uuid, text) to authenticated;
revoke all on function public.respond_to_quotation(uuid, text) from public, anon, authenticated;
grant execute on function public.respond_to_quotation(uuid, text) to authenticated;

-- The inquiry status trigger also depends on the relocated staff helper.
create or replace function roqiot_private.audit_inquiry_status()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status is distinct from old.status and roqiot_private.is_staff() then
    insert into public.audit_logs (actor_id, action, table_name, row_id, old_data, new_data)
      values (
        auth.uid(), 'UPDATE', 'contact_inquiries', new.id::text,
        jsonb_build_object('status', old.status),
        jsonb_build_object('status', new.status)
      );
  end if;
  return new;
end;
$$;
revoke all on function roqiot_private.audit_inquiry_status() from public, anon, authenticated;

-- Lock down search paths for invoker trigger helpers.
alter function public.set_updated_at() set search_path = pg_catalog;
alter function public.t_set_request_ref() set search_path = pg_catalog, public, extensions;
alter function public.t_set_order_ref() set search_path = pg_catalog, public, extensions;
alter function public.t_request_rate_limit() set search_path = pg_catalog, public;

-- Cache auth.uid() once per statement and restrict owner policies to signed-in users.
drop policy profiles_self on public.profiles;
create policy profiles_self on public.profiles for select to authenticated
  using (id = (select auth.uid()) or roqiot_private.is_staff());
drop policy profiles_self_upd on public.profiles;
create policy profiles_self_upd on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy roles_read on public.user_roles;
create policy roles_read on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or roqiot_private.has_role('admin'));
drop policy roles_admin_write on public.user_roles;
create policy roles_admin_write on public.user_roles for all to authenticated
  using (roqiot_private.has_role('admin')) with check (roqiot_private.has_role('admin'));

drop policy devices_own on public.user_devices;
create policy devices_own on public.user_devices for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy designs_own on public.robot_designs;
create policy designs_own on public.robot_designs for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy designs_staff_read on public.robot_designs;
create policy designs_staff_read on public.robot_designs for select to authenticated
  using (roqiot_private.is_staff());

drop policy versions_own on public.design_versions;
create policy versions_own on public.design_versions for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid()) and exists (
      select 1 from public.robot_designs d
      where d.id = design_id and d.owner_id = (select auth.uid())
    )
  );

drop policy req_own_read on public.design_requests;
create policy req_own_read on public.design_requests for select to authenticated
  using (owner_id = (select auth.uid()) or roqiot_private.is_staff());
drop policy req_own_insert on public.design_requests;
create policy req_own_insert on public.design_requests for insert to authenticated
  with check (
    owner_id = (select auth.uid()) and status = 'submitted'
    and exists (
      select 1 from public.robot_designs d
      where d.id = design_id and d.owner_id = (select auth.uid())
    )
  );
drop policy req_staff_update on public.design_requests;
create policy req_staff_update on public.design_requests for update to authenticated
  using (roqiot_private.is_staff()) with check (roqiot_private.is_staff());

drop policy reqev_read on public.request_events;
create policy reqev_read on public.request_events for select to authenticated
  using (roqiot_private.is_staff() or exists (
    select 1 from public.design_requests r
    where r.id = request_id and r.owner_id = (select auth.uid())
  ));

drop policy quote_read on public.quotations;
create policy quote_read on public.quotations for select to authenticated
  using (roqiot_private.is_staff() or (
    status = 'published' and exists (
      select 1 from public.design_requests r
      where r.id = request_id and r.owner_id = (select auth.uid())
    )
  ));
drop policy quote_write on public.quotations;
create policy quote_write on public.quotations for all to authenticated
  using (roqiot_private.is_staff()) with check (roqiot_private.is_staff());

drop policy ord_read on public.orders;
create policy ord_read on public.orders for select to authenticated
  using (owner_id = (select auth.uid()) or roqiot_private.is_staff());
drop policy ord_write on public.orders;
create policy ord_write on public.orders for all to authenticated
  using (roqiot_private.is_staff()) with check (roqiot_private.is_staff());
drop policy ordev_read on public.order_events;
create policy ordev_read on public.order_events for select to authenticated
  using (roqiot_private.is_staff() or exists (
    select 1 from public.orders o
    where o.id = order_id and o.owner_id = (select auth.uid())
  ));

drop policy sup_own_read on public.support_requests;
create policy sup_own_read on public.support_requests for select to authenticated
  using (owner_id = (select auth.uid()) or roqiot_private.is_staff());
drop policy sup_own_insert on public.support_requests;
create policy sup_own_insert on public.support_requests for insert to authenticated
  with check (owner_id = (select auth.uid()));
drop policy sup_staff_update on public.support_requests;
create policy sup_staff_update on public.support_requests for update to authenticated
  using (roqiot_private.is_staff()) with check (roqiot_private.is_staff());

drop policy inq_staff on public.contact_inquiries;
create policy inq_staff on public.contact_inquiries for select to authenticated
  using (roqiot_private.is_staff());
drop policy inq_staff_upd on public.contact_inquiries;
create policy inq_staff_upd on public.contact_inquiries for update to authenticated
  using (roqiot_private.is_staff()) with check (roqiot_private.is_staff());

drop policy del_own_insert on public.deletion_requests;
create policy del_own_insert on public.deletion_requests for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy del_read on public.deletion_requests;
create policy del_read on public.deletion_requests for select to authenticated
  using (user_id = (select auth.uid()) or roqiot_private.has_role('admin'));

drop policy audit_admin on public.audit_logs;
create policy audit_admin on public.audit_logs for select to authenticated
  using (roqiot_private.has_role('admin'));

-- Add indexes for every foreign-key path used by joins, deletes, or RLS checks.
create index if not exists design_requests_design_id_idx on public.design_requests (design_id);
create index if not exists design_versions_owner_id_idx on public.design_versions (owner_id);
create index if not exists order_events_order_id_idx on public.order_events (order_id);
create index if not exists orders_quotation_id_idx on public.orders (quotation_id);
create index if not exists orders_request_id_idx on public.orders (request_id);
create index if not exists quotations_created_by_idx on public.quotations (created_by);
create index if not exists request_events_request_id_idx on public.request_events (request_id);
create index if not exists support_requests_owner_id_idx on public.support_requests (owner_id);
create index if not exists user_roles_granted_by_idx on public.user_roles (granted_by);
