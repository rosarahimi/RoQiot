// Applies the migration to an in-memory Postgres (PGlite) and checks RLS behaviour. Run: npm run test:rls
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
const db = new PGlite({ extensions: { pgcrypto } })
await db.exec(`create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), phone text, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.uid', true),'')::uuid $$;`)
await db.exec(readFileSync(new URL('../supabase/migrations/0001_init.sql', import.meta.url),'utf8'))
console.log('migration applied')
// behavioural checks
const a = (await db.query(`insert into auth.users(email) values ('a@x.com') returning id`)).rows[0].id
const b = (await db.query(`insert into auth.users(email) values ('b@x.com') returning id`)).rows[0].id
console.log('roles', (await db.query(`select role from user_roles where user_id='${a}'`)).rows)
await db.exec(`create role app_user nologin; grant usage on schema public to app_user; grant all on all tables in schema public to app_user; grant usage on schema auth to app_user; grant execute on all functions in schema public to app_user; grant execute on function auth.uid() to app_user;`)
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
