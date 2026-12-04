import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { contactSchema, type ContactInput } from '../lib/validation'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { config } from '../lib/config'

interface Turnstile {
  render: (el: HTMLElement, options: Record<string, unknown>) => string
  reset: (id: string) => void
  remove: (id: string) => void
}
declare global { interface Window { turnstile?: Turnstile } }

const TOPICS: Record<ContactInput['topic'], string> = {
  general: 'General', business: 'Business inquiry', demo: 'Demo request',
  partnership: 'Partnership', support: 'Support', press: 'Press',
}

export default function InquiryForm({ topic = 'general', kind = 'contact', robot }: {
  topic?: ContactInput['topic']; kind?: 'contact' | 'partnership'; robot?: string
}) {
  const { user, ready: authReady } = useAuth()
  const location = useLocation()
  const [form, setForm] = useState({ name: '', email: '', phone: '', topic, message: '', consent: false })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [sending, setSending] = useState(false)
  const [receipt, setReceipt] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [captchaError, setCaptchaError] = useState(false)
  const [token, setToken] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const widget = useRef<string | undefined>(undefined)
  const pendingId = useRef<string | undefined>(undefined)
  const verifiedEmail = user?.email_confirmed_at ? user.email : undefined
  const guest = Boolean(supabase && config.turnstileSiteKey && !verifiedEmail)
  const authLink = '/auth?' + new URLSearchParams({ next: location.pathname + location.search })

  useEffect(() => {
    if (!guest) return
    let active = true
    const mount = () => {
      if (active && box.current && window.turnstile && !widget.current) {
        widget.current = window.turnstile.render(box.current, {
          sitekey: config.turnstileSiteKey,
          callback: (value: string) => { setToken(value); setCaptchaError(false) },
          'expired-callback': () => setToken(''),
          'error-callback': () => { setCaptchaError(true); setToken('') },
        })
      }
    }
    const failure = () => { if (active) setCaptchaError(true) }
    let script = document.querySelector<HTMLScriptElement>('script[data-roqiot-turnstile]')
    if (!script) {
      script = document.createElement('script')
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.dataset.roqiotTurnstile = 'true'
      document.head.appendChild(script)
    }
    script.addEventListener('load', mount)
    script.addEventListener('error', failure)
    mount()
    return () => {
      active = false
      script.removeEventListener('load', mount)
      script.removeEventListener('error', failure)
      if (widget.current) window.turnstile?.remove(widget.current)
      widget.current = undefined
    }
  }, [guest])

  function change<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm(previous => ({ ...previous, [key]: value }))
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (sending || !supabase || !(verifiedEmail || guest)) return
    const result = contactSchema.safeParse({ ...form, email: verifiedEmail || form.email })
    if (!result.success) {
      setErrors(Object.fromEntries(result.error.issues.map(issue => [String(issue.path[0]), issue.message])))
      return
    }
    setErrors({})
    setMessage('')
    if (guest && !token) { setErrors({ captcha: 'Please complete the spam check.' }); return }
    setSending(true)
    const input = result.data
    const body = robot ? `Robot: ${robot}\n\n${input.message}` : input.message
    try {
      if (verifiedEmail) {
        pendingId.current ??= crypto.randomUUID()
        const { data, error } = await supabase.rpc('submit_verified_inquiry', {
          p_id: pendingId.current, p_kind: kind, p_name: input.name, p_phone: input.phone || null,
          p_topic: input.topic, p_message: body, p_consent: input.consent,
        })
        if (error) {
          setMessage(error.code === 'P0429' ? 'You have reached the hourly limit. Please try again later.'
            : error.code === '42501' ? 'Sign in with a verified email address and try again.'
            : 'We could not send your inquiry. Please try again.')
          return
        }
        if (typeof data !== 'string') { setMessage('We could not confirm receipt. Please try again.'); return }
        setReceipt(data)
      } else {
        const { data, error } = await supabase.functions.invoke('submit-inquiry', { body: { ...input, message: body, kind, turnstileToken: token } })
        if (error || !data?.ok) {
          setMessage('The inquiry could not be sent. Please complete the spam check and try again, or sign in.')
          if (widget.current) window.turnstile?.reset(widget.current)
          setToken('')
          return
        }
        setReceipt('')
      }
    } catch {
      setMessage('The connection was interrupted. Please try again.')
    } finally {
      setSending(false)
    }
  }

  if (receipt !== null) return <div className="notice ok" role="status"><p>Your inquiry was received by ROQIOT.</p>{receipt && <p>Reference: <code>{receipt}</code></p>}</div>
  if (!supabase) return <p className="notice warn">Online inquiries are unavailable on this deployment.</p>
  if (!authReady) return <p className="muted" role="status">Checking account…</p>
  if (!verifiedEmail && !guest) return <div className="notice"><p>Sign in with a verified email to send an inquiry and receive a reference.</p><Link className="btn btn-primary" to={authLink}>Sign in to send an inquiry</Link></div>

  const fields = (['name', 'email', 'phone'] as const).map(key => (
    <label className="field" key={key}>
      <span>{{name:'Full name *',email:'Email *',phone:'Phone (optional)'}[key]}</span>
      <input value={key === 'email' && verifiedEmail ? verifiedEmail : form[key]} readOnly={key === 'email' && Boolean(verifiedEmail)}
        type={{name:'text',email:'email',phone:'tel'}[key]} autoComplete={{name:'name',email:'email',phone:'tel'}[key]}
        autoCapitalize={key === 'name' ? 'words' : 'none'} maxLength={{name:120,email:254,phone:32}[key]}
        onChange={event => change(key, event.target.value)} aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `inq-${key}` : undefined} />
      {errors[key] && <em id={`inq-${key}`} className="err">{errors[key]}</em>}
    </label>
  ))

  return (
    <form onSubmit={submit} noValidate className="stack form">
      {robot && <p className="muted">Robot: {robot}</p>}
      <fieldset className="stack" disabled={sending} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
        <div className="grid2">{fields.slice(0, 2)}</div>
        <div className="grid2">{fields[2]}
          <label className="field"><span>Topic</span><select value={form.topic} onChange={event => change('topic', event.target.value as ContactInput['topic'])}>
            {Object.entries(TOPICS).filter(([key]) => kind !== 'partnership' || key === 'partnership').map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
        </div>
        <label className="field"><span>Message *</span><textarea rows={6} maxLength={4000} value={form.message} onChange={event => change('message', event.target.value)} aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? 'inq-message' : undefined} />
          {errors.message && <em id="inq-message" className="err">{errors.message}</em>}
        </label>
        <label className="check"><input type="checkbox" checked={form.consent} onChange={event => change('consent', event.target.checked)} /><span>I agree that NAJAH AI may process this information to respond. <Link to="/legal/privacy">Privacy Policy</Link></span></label>
        {errors.consent && <em className="err" role="alert">{errors.consent}</em>}
      </fieldset>
      {guest && <div ref={box} />}
      {guest && <Link to={authLink}>Use a verified account instead</Link>}
      {captchaError && <p className="notice warn" role="alert">The spam check is unavailable. Please sign in to continue.</p>}
      {errors.captcha && <p className="notice warn" role="alert">{errors.captcha}</p>}
      {message && <p className="notice err" role="alert">{message}</p>}
      <button className="btn btn-primary" disabled={sending || (guest && captchaError)}>{sending ? 'Sending…' : 'Send inquiry'}</button>
    </form>
  )
}
