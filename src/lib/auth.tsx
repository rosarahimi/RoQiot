import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { emailReturn, supabase } from './supabase'

interface AuthState { ready: boolean; session: Session | null; user: User | null; roles: string[]; isStaff: boolean }
const Ctx = createContext<AuthState>({ ready: false, session: null, user: null, roles: [], isStaff: false })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ ready: !supabase, session: null, user: null, roles: [], isStaff: false })
  useEffect(() => {
    if (!supabase) return
    // "Remember this device" unchecked => session ends when the browser session ends.
    if (!emailReturn?.code && localStorage.getItem('roqiot.remember') === '0' && !sessionStorage.getItem('roqiot.alive')) void supabase.auth.signOut({ scope: 'local' })
    sessionStorage.setItem('roqiot.alive', '1')
    let alive = true
    const load = async (session: Session | null) => {
      let roles: string[] = []
      if (session) {
        // Role is read from DB under RLS (own rows only). UI gating is cosmetic; RLS is the real control.
        const { data } = await supabase!.from('user_roles').select('role').eq('user_id', session.user.id)
        roles = (data ?? []).map(r => r.role as string)
        void touchDevice(session)
      }
      if (alive) setState({ ready: true, session, user: session?.user ?? null, roles, isStaff: roles.some(r => ['admin', 'staff', 'engineer'].includes(r)) })
    }
    supabase.auth.getSession().then(({ data }) => load(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { void load(s) })
    return () => { alive = false; sub.subscription.unsubscribe() }
  }, [])
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>
}
export const useAuth = () => useContext(Ctx)

/** Records this browser in user_devices (own-row RLS) so the dashboard can list connected devices. */
async function touchDevice(session: Session) {
  let id = localStorage.getItem('roqiot.deviceId')
  if (!id) { id = crypto.randomUUID(); localStorage.setItem('roqiot.deviceId', id) }
  await supabase!.from('user_devices').upsert({ id, user_id: session.user.id, label: navigator.userAgent.slice(0, 160), last_seen_at: new Date().toISOString() })
}
