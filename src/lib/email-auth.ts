export type EmailMode = 'signup' | 'recover' | 'otp'
export type EmailIntent = { mode: EmailMode; next: string; remember: boolean; sentAt: number }
const INTENT_KEY = 'roqiot.email-intent'

export function safeAuthNext(path: string): string {
  return /^\/(?!\/)/.test(path) && !/[\\\u0000-\u001f]/.test(path) ? path : '/dashboard'
}

export function siteEmailRedirect(origin: string, base: string): string {
  return new URL(base, origin).href
}

export function readEmailReturn(url: URL, base: string) {
  const root = base.replace(/\/$/, '')
  if (![root, `${root}/`, `${root}/auth`, `${root}/auth/`].includes(url.pathname)) return null
  const hash = new URLSearchParams(url.hash.slice(1))
  const code = url.searchParams.get('code')
  const error = url.searchParams.get('error_code') ?? hash.get('error_code') ?? url.searchParams.get('error') ?? hash.get('error')
  if (!code && !error) return null
  return { code, error, flowId: url.searchParams.get('sb_flow_id') ?? undefined, cleanPath: `${root}/auth` }
}

export function rememberEmailIntent(intent: EmailIntent): void {
  try { localStorage.setItem(INTENT_KEY, JSON.stringify(intent)) } catch { /* Links can still sign in without saved UI state. */ }
}

export function takeEmailIntent(): EmailIntent | null {
  try {
    const raw = localStorage.getItem(INTENT_KEY)
    localStorage.removeItem(INTENT_KEY)
    if (!raw) return null
    const value = JSON.parse(raw) as EmailIntent
    const age = Date.now() - value.sentAt
    if (!['signup', 'recover', 'otp'].includes(value.mode) || typeof value.next !== 'string'
      || typeof value.remember !== 'boolean' || !Number.isFinite(age) || age < 0 || age > 3_600_000) return null
    return { ...value, next: safeAuthNext(value.next) }
  } catch { return null }
}

export function rememberDevice(remember: boolean): void {
  localStorage.setItem('roqiot.remember', remember ? '1' : '0')
  sessionStorage.setItem('roqiot.alive', '1')
}
