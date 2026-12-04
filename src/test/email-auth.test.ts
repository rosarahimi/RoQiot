import { afterEach, describe, expect, it } from 'vitest'
import { readEmailReturn, rememberEmailIntent, safeAuthNext, siteEmailRedirect, takeEmailIntent } from '../lib/email-auth'

const origin = 'https://rosarahimi.github.io'
const base = '/RoQiot/'
afterEach(() => localStorage.clear())

describe('email authentication', () => {
  it('uses the deployed site base as the allow-listed callback, including the project path', () => {
    expect(siteEmailRedirect(origin, base)).toBe(`${origin}/RoQiot/`)
  })
  it('extracts the PKCE parameters and replaces the return URL with a clean sign-in route', () => {
    const url = new URL(`${origin}${base}?code=example-test-code&sb_flow_id=example-flow`)
    expect(readEmailReturn(url, base)).toEqual({
      code: 'example-test-code', error: null, flowId: 'example-flow', cleanPath: '/RoQiot/auth',
    })
    expect(readEmailReturn(new URL(`${origin}${base}robots?code=example`), base)).toBeNull()
    expect(readEmailReturn(new URL(`${origin}${base}#error_code=otp_expired`), base)?.error).toBe('otp_expired')
  })
  it('remembers the original continuation once and rejects external paths', () => {
    rememberEmailIntent({ sentAt: Date.now(), next: '/contact?topic=demo', mode: 'signup', remember: false })
    expect(takeEmailIntent()).toMatchObject({ mode: 'signup', remember: false, next: '/contact?topic=demo' })
    expect(takeEmailIntent()).toBeNull()
    expect(safeAuthNext('//external.example')).toBe('/dashboard')
    expect(safeAuthNext('/\\external.example')).toBe('/dashboard')
  })
})
