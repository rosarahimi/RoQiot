-- Supabase projects without default Data API grants require explicit privileges.
-- Existing row-level policies continue to control which rows each user can access.
grant select on robot_categories, products, robot_components, compatibility_rules,
  articles, media_items, site_settings to anon;

grant select, insert, update, delete on user_roles, user_devices, robot_categories,
  products, robot_components, compatibility_rules, articles, media_items,
  site_settings, robot_designs, design_versions, quotations, orders to authenticated;
grant select, update on profiles, contact_inquiries to authenticated;
grant select, insert, update on design_requests, support_requests to authenticated;
grant select, insert on deletion_requests to authenticated;
grant select on request_events, order_events, audit_logs to authenticated;
grant select, insert on contact_inquiries to service_role;

revoke execute on function respond_to_quotation(uuid, text) from public, anon;
grant execute on function respond_to_quotation(uuid, text) to authenticated;

alter function gen_reference(text) set search_path = public, extensions;
