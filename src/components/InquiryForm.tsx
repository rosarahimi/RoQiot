import { useEffect, useRef, useState } from 'react'
import { contactSchema } from '../lib/validation'
import { supabase } from '../lib/supabase'
import { config } from '../lib/config'

declare global { interface Window { turnstile?: { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id?: string) => void } } }

export default function InquiryForm({ topic = 'general', kind = 'contact' }: { topic?: string; kind?: 'contact' | 'partnership' }) {
  const [f, setF] = useState({ name: '', email: '', phone: '', topic, message: '', consent: false })
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle'); const [msg, setMsg] = useState('')
  const [token, setToken] = useState(''); const box = useRef<HTMLDivElement>(null); const wid = useRef<string | undefined>(undefined)
  const ready = Boolean(supabase && config.turnstileSiteKey)

  useEffect(() => {
    if (!config.turnstileSiteKey) return
    const mount = () => { if (box.current && window.turnstile && !wid.current) wid.current = window.turnstile.render(box.current, { sitekey: config.turnstileSiteKey, callback: setToken, 'expired-callback': () => setToken('') }) }
    if (window.turnstile) mount(); else { const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true; s.onload = mount; document.head.appendChild(s) }
  }, [])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const p = contactSchema.safeParse(f)
    if (!p.success) { setErrs(Object.fromEntries(p.error.issues.map(i => [String(i.path[0]), i.message]))); return }
    setErrs({})
    if (!ready || !supabase) return
    if (!token) { setErrs({ captcha: 'Please complete the spam check.' }); return }
    setState('sending')
    const { data, error } = await supabase.functions.invoke('submit-inquiry', { body: { ...p.data, kind, turnstileToken: token } })
    if (error || !data?.ok) { setState('error'); setMsg(data?.error ?? error?.message ?? 'Submission failed.'); window.turnstile?.reset(wid.current); setToken(''); return }
    setState('sent')
  }
  if (state === 'sent') return <p className="notice ok" role="status">Thank you. Your message has been received and a ROQIOT team member will review it.</p>
  const F = (k: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="field"><span>{label}</span><input value={f[k] as string} onChange={e => setF({ ...f, [k]: e.target.value })} aria-invalid={!!errs[k]} aria-describedby={errs[k] ? `e-${k}` : undefined} {...props} />{errs[k] && <em id={`e-${k}`} className="err">{errs[k]}</em>}</label>)
  return (
    <form onSubmit={submit} noValidate className="stack form">
      {!ready && <p className="notice warn">The inquiry service is not connected in this deployment (backend and spam protection must be configured), so this form cannot send messages yet.</p>}
      <div className="grid2">{F('name', 'Full name *', { autoComplete: 'name' })}{F('email', 'Email *', { type: 'email', autoComplete: 'email' })}</div>
      <div className="grid2">{F('phone', 'Phone (optional, international format)', { type: 'tel', autoComplete: 'tel' })}
        <label className="field"><span>Topic</span><select value={f.topic} onChange={e => setF({ ...f, topic: e.target.value })}><option value="general">General</option><option value="business">Business inquiry</option><option value="partnership">Partnership</option><option value="support">Support</option><option value="press">Press</option></select></label></div>
      <label className="field"><span>Message *</span><textarea rows={6} value={f.message} onChange={e => setF({ ...f, message: e.target.value })} aria-invalid={!!errs.message} />{errs.message && <em className="err">{errs.message}</em>}</label>
      <label className="check"><input type="checkbox" checked={f.consent} onChange={e => setF({ ...f, consent: e.target.checked })} /><span>I agree that NAJAH AI may process this information to respond to my inquiry. See the <a href={`${import.meta.env.BASE_URL}legal/privacy`}>Privacy Policy</a>.</span></label>
      {errs.consent && <em className="err">{errs.consent}</em>}
      <div ref={box} />{errs.captcha && <em className="err">{errs.captcha}</em>}
      {state === 'error' && <p className="notice err" role="alert">{msg}</p>}
      <button className="btn btn-primary" disabled={!ready || state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Send message'}</button>
    </form>)
}
