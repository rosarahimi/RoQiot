import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { emailExchange, emailReturn, supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { parseIdentifier, passwordSchema } from '../lib/validation'
import { useSeo } from '../lib/seo'
import { rememberDevice, rememberEmailIntent, safeAuthNext, siteEmailRedirect, takeEmailIntent } from '../lib/email-auth'

type Mode = 'signin' | 'signup' | 'recover' | 'otp'
type Step = 'identify' | 'code' | 'password' | 'callback'
let emailReturnHandled = false
const COUNTRY = [['+971', 'UAE +971'], ['+966', 'Saudi +966'], ['+974', 'Qatar +974'], ['+965', 'Kuwait +965'], ['+973', 'Bahrain +973'], ['+968', 'Oman +968'], ['+98', 'Iran +98'], ['+44', 'UK +44'], ['+1', 'US/CA +1'], ['', 'Other / email']]

export default function Auth() {
  useSeo('Sign in')
  const nav = useNavigate(); const [sp] = useSearchParams(); const { user } = useAuth()
  const requestedPath = sp.get('next') ?? ''
  const next = safeAuthNext(requestedPath)
  const [mode, setMode] = useState<Mode>('signin')
  const [step, setStep] = useState<Step>(emailReturn && !emailReturnHandled ? 'callback' : 'identify')
  const [returnTo, setReturnTo] = useState(next)
  const [cc, setCc] = useState('+971'); const [id, setId] = useState(''); const [code, setCode] = useState(''); const [pw, setPw] = useState('')
  const [remember, setRemember] = useState(true); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [info, setInfo] = useState(''); const [cooldown, setCooldown] = useState(0)
  useEffect(() => {
    if (user && step === 'identify' && !busy && !err) nav(next, { replace: true })
  }, [user, step, busy, err, nav, next])
  useEffect(() => {
    if (step !== 'callback') return
    let active = true
    void (async () => {
      const result = await emailExchange?.catch(() => null)
      if (!active) return
      emailReturnHandled = true
      const intent = takeEmailIntent()
      if (!result || result.error || !result.data.session) {
        setMode(intent?.mode === 'signup' ? 'signup' : 'signin')
        setErr('This email link could not be verified. Request a fresh email and open it in the same browser.')
        setStep('identify')
        return
      }
      rememberDevice(intent?.remember ?? true)
      if (intent?.mode === 'signup' || intent?.mode === 'recover') {
        setMode(intent.mode)
        setReturnTo(intent.next)
        setInfo('Email verified. Now choose a password.')
        setStep('password')
        return
      }
      nav(intent?.next ?? '/dashboard', { replace: true })
    })()
    return () => { active = false }
  }, [step, nav])
  useEffect(() => { if (!cooldown) return; const t = setTimeout(() => setCooldown(cooldown - 1), 1000); return () => clearTimeout(t) }, [cooldown])

  if (!supabase) return (<div className="container section narrow"><h1>Sign in</h1><p className="notice warn">Accounts are unavailable: the ROQIOT backend is not configured in this deployment. Robot Studio still works and saves designs on this device.</p><Link className="btn" to="/studio">Open Robot Studio</Link></div>)

  const full = () => (/^\d/.test(id.trim()) && cc ? cc + id.trim().replace(/^0+/, '') : id.trim())
  const ident = () => parseIdentifier(full())
  const sb = supabase
  const setRem = () => rememberDevice(remember)

  async function sendCode(m: Exclude<Mode, 'signin'>) {
    const p = ident(); if ('error' in p) return setErr(p.error)
    setBusy(true); setErr(''); setInfo('')
    if (p.kind === 'email') rememberEmailIntent({ mode: m, next, remember, sentAt: Date.now() })
    const { error } = await sb.auth.signInWithOtp(p.kind === 'email' ? {
      email: p.value, options: { shouldCreateUser: m === 'signup', emailRedirectTo: siteEmailRedirect(window.location.origin, import.meta.env.BASE_URL) },
    } : { phone: p.value, options: { shouldCreateUser: m === 'signup', channel: 'sms' } })
    setBusy(false)
    if (error) return setErr(error.message)
    setMode(m); setStep('code'); setCooldown(60)
    setInfo(p.kind === 'email' ? 'Check your email. Open the verification link in this browser, or enter the code if the email includes one.' : `We sent a verification code to ${p.value}.`)
  }
  async function verify(e: React.FormEvent) {
    e.preventDefault(); const p = ident(); if ('error' in p) return setErr(p.error)
    setBusy(true); setErr('')
    const { error } = await sb.auth.verifyOtp(p.kind === 'email' ? { email: p.value, token: code.trim(), type: 'email' } : { phone: p.value, token: code.trim(), type: 'sms' })
    setBusy(false)
    if (error) return setErr(error.message)
    if (p.kind === 'email') takeEmailIntent()
    setRem()
    if (mode === 'otp') return nav(next, { replace: true })
    setStep('password'); setInfo('Verified. Now choose a password.')
  }
  async function setPassword(e: React.FormEvent) {
    e.preventDefault(); const r = passwordSchema.safeParse(pw); if (!r.success) return setErr(r.error.issues[0].message)
    setBusy(true); setErr(''); const { error } = await sb.auth.updateUser({ password: pw }); setBusy(false)
    if (error) return setErr(error.message)
    nav(returnTo, { replace: true })
  }
  async function signIn(e: React.FormEvent) {
    e.preventDefault(); const p = ident(); if ('error' in p) return setErr(p.error)
    setBusy(true); setErr('')
    const { error } = await sb.auth.signInWithPassword(p.kind === 'email' ? { email: p.value, password: pw } : { phone: p.value, password: pw })
    setBusy(false); if (error) return setErr('Sign-in failed. Check your details or use a one-time code.')
    setRem(); nav(next, { replace: true })
  }

  const idField = (<div className="field"><span>Email or mobile number</span><div className="row nowrap">
    <select aria-label="Country code" value={cc} onChange={e => setCc(e.target.value)}>{COUNTRY.map(([v, l]) => <option key={l} value={v}>{l}</option>)}</select>
    <input aria-label="Email or mobile number" autoComplete="username" inputMode="email" value={id} onChange={e => setId(e.target.value)} placeholder="you@example.com or 50 123 4567" /></div></div>)

  return (
    <div className="container section narrow auth">
      <h1>{mode === 'signup' ? 'Create your account' : mode === 'recover' ? 'Reset password' : 'Sign in'}</h1>
      {step === 'callback' && <p className="notice" role="status">Verifying your email link…</p>}
      {step === 'identify' && (<>
        <div className="tabs" role="tablist"><button role="tab" aria-selected={mode === 'signin'} className={mode === 'signin' ? 'on' : ''} onClick={() => setMode('signin')}>Sign in</button><button role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} onClick={() => setMode('signup')}>Create account</button></div>
        {mode === 'signin' ? (<form onSubmit={signIn} className="stack">{idField}
          <label className="field"><span>Password</span><input type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} /></label>
          <label className="check"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} /><span>Remember this device</span></label>
          <button className="btn btn-primary" disabled={busy}>Sign in</button>
          <div className="row"><button type="button" className="link" disabled={busy} onClick={() => void sendCode('otp')}>Send a sign-in link or code</button><button type="button" className="link" disabled={busy} onClick={() => void sendCode('recover')}>Forgot password?</button></div>
          <button type="button" className="btn" disabled title="Passkeys require backend passkey support that is not enabled yet">Use a passkey (not available yet)</button></form>)
          : (<div className="stack">{idField}<label className="check"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} /><span>Remember this device</span></label>
            <button className="btn btn-primary" disabled={busy} onClick={() => void sendCode('signup')}>Send verification link or code</button>
            <p className="small muted">We verify that you own the email or number, then you choose a password. Your current robot design is kept and moved into your account.</p></div>)}
      </>)}
      {step === 'code' && (<form onSubmit={verify} className="stack"><label className="field"><span>Verification code</span><input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value)} /></label>
        <button className="btn btn-primary" disabled={busy || code.trim().length < 4}>Verify</button>
        <button type="button" className="link" disabled={busy || cooldown > 0} onClick={() => void sendCode(mode === 'signin' ? 'otp' : mode)}>{cooldown ? `Resend in ${cooldown}s` : 'Resend link or code'}</button>
        <button type="button" className="link" onClick={() => { setStep('identify'); setCode('') }}>Use a different email or number</button></form>)}
      {step === 'password' && (<form onSubmit={setPassword} className="stack"><label className="field"><span>New password</span><input type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} /></label><p className="small muted">At least 10 characters with upper-case, lower-case and a number.</p><button className="btn btn-primary" disabled={busy}>Save password and continue</button></form>)}
      {info && <p className="notice ok" role="status">{info}</p>}{err && <p className="notice err" role="alert">{err}</p>}
    </div>)
}
