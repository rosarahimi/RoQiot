// Supabase Edge Function (Deno). Verifies Cloudflare Turnstile, rate-limits per IP, validates, then inserts with the service role.
// Secrets (set with `supabase secrets set`): TURNSTILE_SECRET_KEY, and the built-in SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') ?? 'https://rosarahimi.github.io,https://roqiot.najahai.com').split(',')
const cors = (o: string | null) => ({ 'Access-Control-Allow-Origin': o && ALLOWED_ORIGINS.includes(o) ? o : ALLOWED_ORIGINS[0], 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Vary': 'Origin' })
const json = (b: unknown, s: number, o: string | null) => new Response(JSON.stringify(b), { status: s, headers: { ...cors(o), 'Content-Type': 'application/json' } })
const TOPICS = ['general', 'business', 'demo', 'partnership', 'support', 'press']
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

Deno.serve(async req => {
  const origin = req.headers.get('origin')
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(origin) })
  if (req.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405, origin)
  let b: Record<string, unknown>
  try { b = await req.json() } catch { return json({ ok: false, error: 'Invalid request' }, 400, origin) }

  const name = String(b.name ?? '').trim(), email = String(b.email ?? '').trim().toLowerCase(), phone = String(b.phone ?? '').trim(), topic = String(b.topic ?? ''), message = String(b.message ?? '').trim()
  const kind = b.kind === 'partnership' ? 'partnership' : 'contact'
  if (name.length < 2 || name.length > 120 || !EMAIL.test(email) || email.length > 254 || phone.length > 32 || !TOPICS.includes(topic) || message.length < 10 || message.length > 4200 || b.consent !== true)
    return json({ ok: false, error: 'Please check the form fields.' }, 422, origin)

  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown'
  const verify = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: new URLSearchParams({ secret: Deno.env.get('TURNSTILE_SECRET_KEY') ?? '', response: String(b.turnstileToken ?? ''), remoteip: ip }) })
  const vr = await verify.json().catch(() => ({ success: false }))
  if (!vr.success) return json({ ok: false, error: 'Spam check failed. Please retry.' }, 400, origin)

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const ipHash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip + (Deno.env.get('IP_SALT') ?? ''))))).map(x => x.toString(16).padStart(2, '0')).join('')
  const { count } = await db.from('contact_inquiries').select('id', { count: 'exact', head: true }).eq('ip_hash', ipHash).gte('created_at', new Date(Date.now() - 3600_000).toISOString())
  if ((count ?? 0) >= 5) return json({ ok: false, error: 'Too many submissions. Please try again later.' }, 429, origin)

  const { error } = await db.from('contact_inquiries').insert({ kind, name, email, phone: phone || null, topic, message, ip_hash: ipHash })
  if (error) return json({ ok: false, error: 'Could not save your message.' }, 500, origin)
  return json({ ok: true }, 200, origin)
})
