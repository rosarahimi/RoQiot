import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useI18n, type Locale } from '../lib/i18n'
import { useAuth } from '../lib/auth'
import { config } from '../lib/config'
import { supabase } from '../lib/supabase'

const base = import.meta.env.BASE_URL
export const Logo = ({ dark = false, height = 34 }: { dark?: boolean; height?: number }) =>
  <img src={`${base}brand/roqiot-logo${dark ? '-dark' : ''}.png`} alt="ROQIOT" height={height} width={Math.round(height * 1.41)} style={{ height, width: 'auto' }} />

const NAV = [['/robots', 'nav.robots'], ['/studio', 'nav.studio'], ['/research', 'nav.research'], ['/projects', 'nav.projects'], ['/media', 'nav.media'], ['/partners', 'nav.partners'], ['/support', 'nav.support'], ['/about', 'nav.about'], ['/contact', 'nav.contact']] as const

export default function Layout() {
  const { t, locale, setLocale } = useI18n(); const { user } = useAuth(); const loc = useLocation()
  const [open, setOpen] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (localStorage.getItem('roqiot.theme') as 'light' | 'dark') || 'light')
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('roqiot.theme', theme) }, [theme])
  useEffect(() => { setOpen(false); window.scrollTo(0, 0) }, [loc.pathname])
  const social = Object.entries(config.social).filter(([, v]) => v)
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="container nav">
          <Link to="/" aria-label="ROQIOT home"><Logo dark={theme === 'dark'} /></Link>
          <button className="btn btn-ghost menu-btn" aria-expanded={open} aria-controls="primary-nav" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
          <nav id="primary-nav" className={open ? 'open' : ''} aria-label="Primary">
            {NAV.map(([to, k]) => <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'active' : '')}>{t(k)}</NavLink>)}
            <span className="nav-tools">
              <select aria-label="Language" value={locale} onChange={e => setLocale(e.target.value as Locale)}><option value="en">EN</option><option value="ar">العربية</option><option value="fa">فارسی</option></select>
              <button className="btn btn-ghost" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} appearance`}>{theme === 'light' ? '☾' : '☀'}</button>
              {user ? <Link className="btn" to="/dashboard">{t('nav.dashboard')}</Link> : <Link className="btn" to="/auth">{t('nav.signin')}</Link>}
            </span>
          </nav>
        </div>
      </header>
      <main id="main" tabIndex={-1}><Outlet /></main>
      <footer className="site-footer">
        <div className="container foot">
          <div><Logo dark height={30} /><p>ROQIOT is the robotics brand of NAJAH AI.</p>{social.length > 0 && <p className="social">{social.map(([k, v]) => <a key={k} href={v} rel="noopener noreferrer" target="_blank">{k}</a>)}</p>}</div>
          <nav aria-label="Footer"><h4>Explore</h4>{NAV.slice(0, 5).map(([to, k]) => <Link key={to} to={to}>{t(k)}</Link>)}</nav>
          <nav aria-label="Legal"><h4>Legal</h4><Link to="/legal/privacy">Privacy Policy</Link><Link to="/legal/terms">Terms of Service</Link><Link to="/legal/sales">Sales Terms</Link><Link to="/legal/warranty">Warranty & Returns</Link><Link to="/legal/shipping">Shipping & Delivery</Link><Link to="/legal/custom-manufacturing">Custom Manufacturing</Link></nav>
          <div><h4>Account</h4>{user ? <><Link to="/dashboard">Dashboard</Link><button className="link" onClick={() => supabase?.auth.signOut()}>Sign out</button></> : <Link to="/auth">Sign in / Register</Link>}</div>
        </div>
        <div className="container fine">© {new Date().getFullYear()} NAJAH AI. ROQIOT is a robotics brand of NAJAH AI. Robot designs are visual configurations subject to engineering review.</div>
      </footer>
    </>
  )
}
