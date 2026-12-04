-- Public catalogue reads and staff writes use operation-specific policies so
-- SELECT does not evaluate a second permissive FOR ALL policy.

drop policy cat_read on public.robot_categories;
drop policy cat_write on public.robot_categories;
create policy cat_read on public.robot_categories for select to anon, authenticated using (true);
create policy cat_insert on public.robot_categories for insert to authenticated with check (roqiot_private.is_staff());
create policy cat_update on public.robot_categories for update to authenticated using (roqiot_private.is_staff()) with check (roqiot_private.is_staff());
create policy cat_delete on public.robot_categories for delete to authenticated using (roqiot_private.is_staff());

drop policy prod_read on public.products;
drop policy prod_write on public.products;
create policy prod_public_read on public.products for select to anon using (published);
create policy prod_auth_read on public.products for select to authenticated using (published or roqiot_private.is_staff());
create policy prod_insert on public.products for insert to authenticated with check (roqiot_private.is_staff());
create policy prod_update on public.products for update to authenticated using (roqiot_private.is_staff()) with check (roqiot_private.is_staff());
create policy prod_delete on public.products for delete to authenticated using (roqiot_private.is_staff());

drop policy comp_read on public.robot_components;
drop policy comp_write on public.robot_components;
create policy comp_read on public.robot_components for select to anon, authenticated using (true);
create policy comp_insert on public.robot_components for insert to authenticated with check (roqiot_private.is_staff());
create policy comp_update on public.robot_components for update to authenticated using (roqiot_private.is_staff()) with check (roqiot_private.is_staff());
create policy comp_delete on public.robot_components for delete to authenticated using (roqiot_private.is_staff());

drop policy rule_read on public.compatibility_rules;
drop policy rule_write on public.compatibility_rules;
create policy rule_read on public.compatibility_rules for select to anon, authenticated using (true);
create policy rule_insert on public.compatibility_rules for insert to authenticated with check (roqiot_private.is_staff());
create policy rule_update on public.compatibility_rules for update to authenticated using (roqiot_private.is_staff()) with check (roqiot_private.is_staff());
create policy rule_delete on public.compatibility_rules for delete to authenticated using (roqiot_private.is_staff());

drop policy art_read on public.articles;
drop policy art_write on public.articles;
create policy art_public_read on public.articles for select to anon using (published);
create policy art_auth_read on public.articles for select to authenticated using (published or roqiot_private.is_staff());
create policy art_insert on public.articles for insert to authenticated with check (roqiot_private.is_staff());
create policy art_update on public.articles for update to authenticated using (roqiot_private.is_staff()) with check (roqiot_private.is_staff());
create policy art_delete on public.articles for delete to authenticated using (roqiot_private.is_staff());

drop policy media_read on public.media_items;
drop policy media_write on public.media_items;
create policy media_public_read on public.media_items for select to anon using (published);
create policy media_auth_read on public.media_items for select to authenticated using (published or roqiot_private.is_staff());
create policy media_insert on public.media_items for insert to authenticated with check (roqiot_private.is_staff());
create policy media_update on public.media_items for update to authenticated using (roqiot_private.is_staff()) with check (roqiot_private.is_staff());
create policy media_delete on public.media_items for delete to authenticated using (roqiot_private.is_staff());

drop policy set_read on public.site_settings;
drop policy set_write on public.site_settings;
create policy set_read on public.site_settings for select to anon, authenticated using (true);
create policy set_insert on public.site_settings for insert to authenticated with check (roqiot_private.has_role('admin'));
create policy set_update on public.site_settings for update to authenticated using (roqiot_private.has_role('admin')) with check (roqiot_private.has_role('admin'));
create policy set_delete on public.site_settings for delete to authenticated using (roqiot_private.has_role('admin'));

drop policy roles_admin_write on public.user_roles;
create policy roles_admin_insert on public.user_roles for insert to authenticated with check (roqiot_private.has_role('admin'));
create policy roles_admin_update on public.user_roles for update to authenticated using (roqiot_private.has_role('admin')) with check (roqiot_private.has_role('admin'));
create policy roles_admin_delete on public.user_roles for delete to authenticated using (roqiot_private.has_role('admin'));

drop policy designs_own on public.robot_designs;
drop policy designs_staff_read on public.robot_designs;
create policy designs_read on public.robot_designs for select to authenticated
  using (owner_id = (select auth.uid()) or roqiot_private.is_staff());
create policy designs_insert on public.robot_designs for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy designs_update on public.robot_designs for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy designs_delete on public.robot_designs for delete to authenticated
  using (owner_id = (select auth.uid()));

drop policy quote_write on public.quotations;
create policy quote_insert on public.quotations for insert to authenticated with check (roqiot_private.is_staff());
create policy quote_update on public.quotations for update to authenticated using (roqiot_private.is_staff()) with check (roqiot_private.is_staff());
create policy quote_delete on public.quotations for delete to authenticated using (roqiot_private.is_staff());

drop policy ord_write on public.orders;
create policy ord_insert on public.orders for insert to authenticated with check (roqiot_private.is_staff());
create policy ord_update on public.orders for update to authenticated using (roqiot_private.is_staff()) with check (roqiot_private.is_staff());
create policy ord_delete on public.orders for delete to authenticated using (roqiot_private.is_staff());
