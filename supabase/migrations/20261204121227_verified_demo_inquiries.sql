create schema if not exists roqiot_private;
revoke all on schema roqiot_private from public;
grant usage on schema roqiot_private to authenticated;

alter table public.contact_inquiries
  add column submitted_by uuid references auth.users(id) on delete set null;
create index contact_inquiries_submitter_time_idx
  on public.contact_inquiries (submitted_by, created_at desc) where submitted_by is not null;

create function roqiot_private.submit_verified_inquiry(
  p_id uuid, p_kind text, p_name text, p_phone text, p_topic text, p_message text, p_consent boolean
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  verified_email text;
begin
  select email into verified_email from auth.users
    where id = actor and email_confirmed_at is not null and email is not null;
  if verified_email is null then
    raise exception 'Verified email required' using errcode = '42501';
  end if;
  if p_id is null or p_kind is null or p_kind not in ('contact','partnership')
    or p_topic is null or p_topic not in ('general','business','demo','partnership','support','press')
    or (p_kind = 'partnership' and p_topic <> 'partnership')
    or p_name is null or length(btrim(p_name)) not between 2 and 120
    or length(coalesce(p_phone,'')) > 32
    or p_message is null or length(btrim(p_message)) not between 10 and 4200
    or p_consent is not true then
    raise exception 'Invalid inquiry' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text, 302));
  if exists (select 1 from public.contact_inquiries where id = p_id and submitted_by = actor) then
    return p_id;
  end if;
  if (select count(*) from public.contact_inquiries
      where submitted_by = actor and created_at >= statement_timestamp() - interval '1 hour') >= 5 then
    raise exception 'Inquiry limit reached' using errcode = 'P0429';
  end if;

  insert into public.contact_inquiries (id, kind, name, email, phone, topic, message, submitted_by)
    values (p_id, p_kind, btrim(p_name), lower(verified_email), nullif(btrim(p_phone),''), p_topic, btrim(p_message), actor);
  return p_id;
end;
$$;
revoke all on function roqiot_private.submit_verified_inquiry(uuid,text,text,text,text,text,boolean) from public, anon, authenticated;
grant execute on function roqiot_private.submit_verified_inquiry(uuid,text,text,text,text,text,boolean) to authenticated;

create function public.submit_verified_inquiry(
  p_id uuid, p_kind text, p_name text, p_phone text, p_topic text, p_message text, p_consent boolean
) returns uuid
language sql security invoker set search_path = ''
as $$
  select roqiot_private.submit_verified_inquiry(p_id, p_kind, p_name, p_phone, p_topic, p_message, p_consent);
$$;
revoke all on function public.submit_verified_inquiry(uuid,text,text,text,text,text,boolean) from public, anon, authenticated;
grant execute on function public.submit_verified_inquiry(uuid,text,text,text,text,text,boolean) to authenticated;

-- Status history omits requester contact details and message text.
create function roqiot_private.audit_inquiry_status() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.status is distinct from old.status and public.is_staff() then
    insert into public.audit_logs (actor_id, action, table_name, row_id, old_data, new_data)
      values (auth.uid(), 'UPDATE', 'contact_inquiries', new.id::text,
        jsonb_build_object('status', old.status), jsonb_build_object('status', new.status));
  end if;
  return new;
end;
$$;
revoke all on function roqiot_private.audit_inquiry_status() from public, anon, authenticated;
create trigger t_audit_inquiry_status after update of status on public.contact_inquiries
  for each row execute function roqiot_private.audit_inquiry_status();
