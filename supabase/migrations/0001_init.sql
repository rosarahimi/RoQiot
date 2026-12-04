-- ROQIOT backend schema. Apply with `supabase db push`. All tables have Row Level Security enabled.
create extension if not exists pgcrypto;

create type app_role as enum ('admin', 'staff', 'engineer', 'customer');
create type request_status as enum ('draft','submitted','under_engineering_review','quotation_ready','awaiting_approval','approved','in_production','quality_testing','ready_for_delivery','delivered','declined','cancelled');

create function set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- ───────── identity
create table profiles (id uuid primary key references auth.users on delete cascade, full_name text, phone text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table user_roles (user_id uuid not null references auth.users on delete cascade, role app_role not null, granted_by uuid references auth.users, created_at timestamptz not null default now(), primary key (user_id, role));
create table user_devices (id text primary key, user_id uuid not null references auth.users on delete cascade, label text, last_seen_at timestamptz not null default now());
create index on user_devices (user_id);

create function has_role(r app_role) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from user_roles where user_id = auth.uid() and role = r) $$;
create function is_staff() returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from user_roles where user_id = auth.uid() and role in ('admin','staff','engineer')) $$;

create function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, phone) values (new.id, new.phone);
  insert into user_roles (user_id, role) values (new.id, 'customer');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- ───────── catalogue & engineering data (admin-managed, public read of published)
create table robot_categories (id uuid primary key default gen_random_uuid(), slug text unique not null, name text not null, description text, created_at timestamptz not null default now());
create table products (id uuid primary key default gen_random_uuid(), slug text unique not null, name text not null, category text not null, status text not null default 'concept' check (status in ('available','quotation','prototype','concept','research','third-party')), summary text, specs jsonb not null default '{}', published boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table robot_components (id uuid primary key default gen_random_uuid(), def_id text unique not null, name text not null, category text not null, verified boolean not null default false, spec jsonb not null default '{}', created_at timestamptz not null default now());
create table compatibility_rules (id uuid primary key default gen_random_uuid(), rule_key text unique not null, severity text not null check (severity in ('error','warning','info')), description text, config jsonb not null default '{}', created_at timestamptz not null default now());
create table articles (id uuid primary key default gen_random_uuid(), slug text unique not null, title text not null, category text not null, summary text, body text, published boolean not null default false, published_at timestamptz, created_at timestamptz not null default now());
create table media_items (id uuid primary key default gen_random_uuid(), kind text not null, title text not null, url text not null, published boolean not null default false, created_at timestamptz not null default now());
create table site_settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());

-- ───────── designs (private by default: owner only)
create table robot_designs (id uuid primary key, owner_id uuid not null references auth.users on delete cascade, name text not null, family text not null default 'modular', data jsonb not null, rev integer not null default 1, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index on robot_designs (owner_id, updated_at desc);
create trigger t_designs_upd before update on robot_designs for each row execute function set_updated_at();
create table design_versions (id uuid primary key default gen_random_uuid(), design_id uuid not null references robot_designs on delete cascade, owner_id uuid not null references auth.users on delete cascade, version integer not null, data jsonb not null, created_at timestamptz not null default now());
create index on design_versions (design_id, version desc);

-- ───────── commercial workflow
create table design_requests (id uuid primary key default gen_random_uuid(), reference text unique not null default '', design_id uuid not null references robot_designs on delete restrict, owner_id uuid not null references auth.users on delete cascade, snapshot jsonb not null, intended_use text not null check (char_length(intended_use) between 10 and 2000), requirements text check (char_length(requirements) <= 4000), quantity integer not null check (quantity between 1 and 10000), country text not null, status request_status not null default 'submitted', created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index on design_requests (owner_id, created_at desc); create index on design_requests (status, created_at desc);
create trigger t_req_upd before update on design_requests for each row execute function set_updated_at();
create table request_events (id uuid primary key default gen_random_uuid(), request_id uuid not null references design_requests on delete cascade, status request_status not null, note text, actor_id uuid, created_at timestamptz not null default now());
create table quotations (id uuid primary key default gen_random_uuid(), request_id uuid not null references design_requests on delete cascade, amount numeric(12,2) not null check (amount >= 0), currency text not null default 'AED', valid_until date, status text not null default 'draft' check (status in ('draft','published','withdrawn')), customer_decision text check (customer_decision in ('approved','declined')), notes text, created_by uuid references auth.users, created_at timestamptz not null default now());
create index on quotations (request_id);
create table orders (id uuid primary key default gen_random_uuid(), reference text unique not null default '', owner_id uuid not null references auth.users on delete restrict, request_id uuid references design_requests, quotation_id uuid references quotations, status request_status not null default 'approved', created_at timestamptz not null default now());
create index on orders (owner_id, created_at desc);
create table order_events (id uuid primary key default gen_random_uuid(), order_id uuid not null references orders on delete cascade, status request_status not null, note text, actor_id uuid, created_at timestamptz not null default now());
create table support_requests (id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users on delete cascade, subject text not null check (char_length(subject) between 4 and 140), body text not null check (char_length(body) between 10 and 4000), status text not null default 'open' check (status in ('open','in_progress','resolved','closed')), created_at timestamptz not null default now());
create table contact_inquiries (id uuid primary key default gen_random_uuid(), kind text not null default 'contact', name text not null, email text not null, phone text, topic text not null, message text not null, status text not null default 'new', ip_hash text, created_at timestamptz not null default now());
create index on contact_inquiries (ip_hash, created_at desc);
create table deletion_requests (id uuid primary key default gen_random_uuid(), user_id uuid not null, status text not null default 'pending', created_at timestamptz not null default now());
create table audit_logs (id bigint generated always as identity primary key, actor_id uuid, action text not null, table_name text not null, row_id text, old_data jsonb, new_data jsonb, created_at timestamptz not null default now());
create index on audit_logs (created_at desc);

-- ───────── triggers: references, events, rate limit, audit
create function gen_reference(prefix text) returns text language sql as $$ select prefix || '-' || to_char(now(), 'YYYY') || '-' || upper(substr(encode(gen_random_bytes(5), 'hex'), 1, 6)) $$;
create function t_set_request_ref() returns trigger language plpgsql as $$ begin if new.reference = '' then new.reference := gen_reference('RQ'); end if; return new; end $$;
create trigger t_req_ref before insert on design_requests for each row execute function t_set_request_ref();
create function t_set_order_ref() returns trigger language plpgsql as $$ begin if new.reference = '' then new.reference := gen_reference('RO'); end if; return new; end $$;
create trigger t_ord_ref before insert on orders for each row execute function t_set_order_ref();

create function t_request_events() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then insert into request_events (request_id, status, actor_id) values (new.id, new.status, auth.uid()); end if;
  return new;
end $$;
create trigger t_req_events after insert or update on design_requests for each row execute function t_request_events();
create function t_order_events() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then insert into order_events (order_id, status, actor_id) values (new.id, new.status, auth.uid()); end if;
  return new;
end $$;
create trigger t_ord_events after insert or update on orders for each row execute function t_order_events();

create function t_request_rate_limit() returns trigger language plpgsql as $$
begin
  if (select count(*) from design_requests where owner_id = new.owner_id and created_at > now() - interval '1 hour') >= 10 then raise exception 'Too many requests. Please try again later.'; end if;
  return new;
end $$;
create trigger t_req_rate before insert on design_requests for each row execute function t_request_rate_limit();

create function t_audit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if is_staff() then
    insert into audit_logs (actor_id, action, table_name, row_id, old_data, new_data)
    values (auth.uid(), tg_op, tg_table_name, coalesce((to_jsonb(new)->>'id'), (to_jsonb(old)->>'id'), (to_jsonb(new)->>'key')), case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end);
  end if;
  return coalesce(new, old);
end $$;
do $$ declare t text; begin
  foreach t in array array['products','robot_categories','robot_components','compatibility_rules','articles','media_items','site_settings','design_requests','quotations','orders','user_roles','support_requests'] loop
    execute format('create trigger t_audit_%1$s after insert or update or delete on %1$I for each row execute function t_audit()', t);
  end loop; end $$;

-- Customers answer a published quotation only through this function (they cannot edit amounts).
create function respond_to_quotation(q uuid, decision text) returns void language plpgsql security definer set search_path = public as $$
begin
  if decision not in ('approved','declined') then raise exception 'invalid decision'; end if;
  update quotations set customer_decision = decision
   where id = q and status = 'published' and request_id in (select id from design_requests where owner_id = auth.uid());
  if not found then raise exception 'Quotation not found'; end if;
end $$;

-- ───────── Row Level Security
do $$ declare t text; begin
  foreach t in array array['profiles','user_roles','user_devices','robot_categories','products','robot_components','compatibility_rules','articles','media_items','site_settings','robot_designs','design_versions','design_requests','request_events','quotations','orders','order_events','support_requests','contact_inquiries','deletion_requests','audit_logs'] loop
    execute format('alter table %I enable row level security', t); end loop; end $$;

create policy profiles_self on profiles for select using (id = auth.uid() or is_staff());
create policy profiles_self_upd on profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy roles_read on user_roles for select using (user_id = auth.uid() or has_role('admin'));
create policy roles_admin_write on user_roles for all using (has_role('admin')) with check (has_role('admin'));
create policy devices_own on user_devices for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy cat_read on robot_categories for select using (true);   create policy cat_write on robot_categories for all using (is_staff()) with check (is_staff());
create policy prod_read on products for select using (published or is_staff()); create policy prod_write on products for all using (is_staff()) with check (is_staff());
create policy comp_read on robot_components for select using (true);   create policy comp_write on robot_components for all using (is_staff()) with check (is_staff());
create policy rule_read on compatibility_rules for select using (true); create policy rule_write on compatibility_rules for all using (is_staff()) with check (is_staff());
create policy art_read on articles for select using (published or is_staff()); create policy art_write on articles for all using (is_staff()) with check (is_staff());
create policy media_read on media_items for select using (published or is_staff()); create policy media_write on media_items for all using (is_staff()) with check (is_staff());
create policy set_read on site_settings for select using (true);       create policy set_write on site_settings for all using (has_role('admin')) with check (has_role('admin'));

create policy designs_own on robot_designs for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy designs_staff_read on robot_designs for select using (is_staff() and exists (select 1 from design_requests r where r.design_id = robot_designs.id));
create policy versions_own on design_versions for all using (owner_id = auth.uid()) with check (owner_id = auth.uid() and exists (select 1 from robot_designs d where d.id = design_id and d.owner_id = auth.uid()));

create policy req_own_read on design_requests for select using (owner_id = auth.uid() or is_staff());
create policy req_own_insert on design_requests for insert with check (owner_id = auth.uid() and status = 'submitted' and exists (select 1 from robot_designs d where d.id = design_id and d.owner_id = auth.uid()));
create policy req_staff_update on design_requests for update using (is_staff()) with check (is_staff());
create policy reqev_read on request_events for select using (is_staff() or exists (select 1 from design_requests r where r.id = request_id and r.owner_id = auth.uid()));
create policy quote_read on quotations for select using (is_staff() or (status = 'published' and exists (select 1 from design_requests r where r.id = request_id and r.owner_id = auth.uid())));
create policy quote_write on quotations for all using (is_staff()) with check (is_staff());
create policy ord_read on orders for select using (owner_id = auth.uid() or is_staff()); create policy ord_write on orders for all using (is_staff()) with check (is_staff());
create policy ordev_read on order_events for select using (is_staff() or exists (select 1 from orders o where o.id = order_id and o.owner_id = auth.uid()));
create policy sup_own_read on support_requests for select using (owner_id = auth.uid() or is_staff());
create policy sup_own_insert on support_requests for insert with check (owner_id = auth.uid());
create policy sup_staff_update on support_requests for update using (is_staff()) with check (is_staff());
create policy inq_staff on contact_inquiries for select using (is_staff());   -- inserts happen only via the Edge Function (service role)
create policy inq_staff_upd on contact_inquiries for update using (is_staff()) with check (is_staff());
create policy del_own_insert on deletion_requests for insert with check (user_id = auth.uid());
create policy del_read on deletion_requests for select using (user_id = auth.uid() or has_role('admin'));
create policy audit_admin on audit_logs for select using (has_role('admin'));
-- No insert/update/delete policies on audit_logs: rows are written only by the SECURITY DEFINER trigger.

-- Bootstrap the first administrator manually, from the SQL editor (never from the client):
--   insert into user_roles (user_id, role) values ('<auth user uuid>', 'admin');
