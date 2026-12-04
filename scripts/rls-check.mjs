// Applies the migration to an in-memory Postgres (PGlite) and checks RLS behaviour. Run: npm run test:rls
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
const db = new PGlite({ extensions: { pgcrypto } })
await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin;
create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), phone text, email text, email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.uid', true),'')::uuid $$;`)
const migrations = new URL('../supabase/migrations/', import.meta.url)
for (const name of readdirSync(migrations).filter(name => name.endsWith('.sql')).sort()) {
  await db.exec(readFileSync(new URL(name, migrations), 'utf8'))
}
console.log('migration applied')
// behavioural checks
const a = (await db.query(`insert into auth.users(email) values ('a@x.com') returning id`)).rows[0].id
const b = (await db.query(`insert into auth.users(email) values ('b@x.com') returning id`)).rows[0].id
console.log('roles', (await db.query(`select role from user_roles where user_id='${a}'`)).rows)
await db.exec(`create role app_user nologin; grant authenticated to app_user; grant usage on schema public to app_user; grant all on all tables in schema public to app_user; grant usage on schema auth to app_user; grant execute on all functions in schema public to app_user; grant execute on function auth.uid() to app_user;`)
const as = async (u, sql) => { await db.exec(`set role app_user; select set_config('request.jwt.uid','${u}',false)`); try { const r = await db.query(sql); return r.rows } catch (e) { return 'ERR: ' + e.message } finally { await db.exec('reset role') } }
import assert from 'node:assert/strict'
const did = crypto.randomUUID()
const isErr = r => typeof r === 'string' && r.startsWith('ERR')
assert.equal((await as(a, `insert into robot_designs(id,owner_id,name,data) values ('${did}','${a}','d','{}') returning id`))[0].id, did)
assert.deepEqual(await as(b, `select id from robot_designs`), [])
assert.ok(isErr(await as(b, `insert into robot_designs(id,owner_id,name,data) values (gen_random_uuid(),'${a}','x','{}')`)))
const req = await as(a, `insert into design_requests(design_id,owner_id,snapshot,intended_use,quantity,country) values ('${did}','${a}','{}','long enough use text',1,'UAE') returning reference,status`)
assert.match(req[0].reference, /^RQ-\d{4}-[0-9A-F]{6}$/); assert.equal(req[0].status, 'submitted')
assert.ok(isErr(await as(a, `insert into design_requests(design_id,owner_id,snapshot,intended_use,quantity,country,status) values ('${did}','${a}','{}','long enough use text',1,'UAE','approved')`)))
assert.deepEqual(await as(a, `update design_requests set status='approved' where owner_id='${a}' returning id`), [])
assert.deepEqual(await as(b, `select id from design_requests`), [])
assert.equal((await as(a, `select count(*)::int as n from audit_logs`))[0].n, 0)
assert.ok(isErr(await as(a, `insert into user_roles(user_id,role) values ('${a}','admin')`)))
assert.equal((await db.query(`select count(*)::int n from request_events`)).rows[0].n, 1)
console.log('RLS checks passed')

await db.exec(`grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;
  update auth.users set email_confirmed_at = now() where id = '${a}';`)
const inquiryId = crypto.randomUUID()
const submission = (id = inquiryId, consent = true) =>
  `select public.submit_verified_inquiry('${id}', 'contact', 'Test sender', null, 'demo', 'Please show the robotics studio.', ${consent}) as id`
async function asRole(role, user, sql) {
  await db.exec(`set role ${role}; select set_config('request.jwt.uid','${user}',false)`)
  try { return (await db.query(sql)).rows } finally { await db.exec('reset role') }
}
await assert.rejects(() => asRole('anon', '', submission()), {code:'42501'})
await assert.rejects(() => asRole('authenticated', b, submission()), {code:'42501'})
await assert.rejects(() => asRole('authenticated', a, submission(inquiryId, false)), {code:'22023'})
assert.deepEqual(await asRole('authenticated', a, submission()), [{id:inquiryId}])
assert.deepEqual(await asRole('authenticated', a, submission()), [{id:inquiryId}])
assert.deepEqual(await asRole('authenticated', a, 'select id from public.contact_inquiries'), [])
assert.deepEqual((await db.query('select id,email,topic from public.contact_inquiries')).rows, [{id:inquiryId,email:'a@x.com',topic:'demo'}])
for (let i = 0; i < 4; i++) await asRole('authenticated', a, submission(crypto.randomUUID()))
await assert.rejects(() => asRole('authenticated', a, submission(crypto.randomUUID())), {code:'P0429'})
assert.deepEqual(await asRole('authenticated', a, submission()), [{id:inquiryId}])
await db.exec(`insert into public.user_roles (user_id, role) values ('${b}', 'staff');`)
assert.deepEqual(await asRole('authenticated', b, `update public.contact_inquiries set status='in_review' where id='${inquiryId}' returning id`), [{id:inquiryId}])
assert.deepEqual((await db.query("select new_data from public.audit_logs where table_name='contact_inquiries'")).rows,
  [{new_data:{status:'in_review'}}])
const requestId = (await db.query('select id from public.design_requests')).rows[0].id
const quoteId = crypto.randomUUID()
await asRole('authenticated', b, `update public.design_requests set status='under_engineering_review' where id='${requestId}'`)
await asRole('authenticated', b, `insert into public.quotations (id,request_id,amount) values ('${quoteId}','${requestId}',200)`)
assert.deepEqual(await asRole('authenticated', a, 'select id from public.quotations'), [])
await asRole('authenticated', b, `update public.quotations set status='published' where id='${quoteId}'`)
assert.deepEqual(await asRole('authenticated', a, 'select id from public.quotations'), [{id:quoteId}])
await asRole('authenticated', a, `select public.respond_to_quotation('${quoteId}','approved')`)
assert.deepEqual((await db.query('select customer_decision from public.quotations')).rows, [{customer_decision:'approved'}])
await assert.rejects(() => asRole('anon', '', `select public.respond_to_quotation('${quoteId}','declined')`), {code:'42501'})
assert.equal((await db.query(`select has_function_privilege('anon','roqiot_private.handle_new_user()','execute') as allowed`)).rows[0].allowed, false)
assert.equal((await db.query(`select has_function_privilege('authenticated','roqiot_private.handle_new_user()','execute') as allowed`)).rows[0].allowed, false)
assert.equal((await db.query(`select count(*)::int as n from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosecdef`)).rows[0].n, 0)
await db.exec(`insert into public.products (slug,name,category,published) values ('public-robot','Public Robot','desktop',true),('private-robot','Private Robot','desktop',false)`)
assert.deepEqual(await asRole('anon', '', `select slug from public.products order by slug`), [{slug:'public-robot'}])
assert.deepEqual(await asRole('authenticated', a, `select slug from public.products order by slug`), [{slug:'public-robot'}])
assert.deepEqual(await asRole('authenticated', b, `select slug from public.products order by slug`), [{slug:'private-robot'},{slug:'public-robot'}])
console.log('Verified inquiry and quotation checks passed')
await db.close()
