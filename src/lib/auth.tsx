import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AUTH_STORAGE_KEY, supabase } from './supabase'
import { readJSON, writeJSON } from './offline'
import type { Profile } from './data'

type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; userId: string; email: string; profile: Profile | null }

type AuthContextValue = {
  state: AuthState
  refreshProfile: () => Promise<void>
  /** Merge changes into the signed-in profile (and the copy saved on the phone). */
  setProfile: (p: Partial<Profile>) => void
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

const profileKey = (uid: string) => `wr:${uid}:profile`

/** The session saved on this phone, read directly so an offline launch still knows who you are. */
function storedUser(): { id: string; email: string } | null {
  const raw = readJSON<{ user?: { id?: string; email?: string } } | null>(AUTH_STORAGE_KEY, null)
  const u = raw?.user
  return u?.id ? { id: u.id, email: u.email ?? '' } : null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' })
  // Who we're loading a profile for, so a slow load or a retry can't sign someone back in
  // after they've signed out (or switched accounts).
  const activeUid = useRef<string | null>(null)
  const retryTimer = useRef<number | undefined>(undefined)

  const forget = useCallback(() => {
    activeUid.current = null
    window.clearTimeout(retryTimer.current)
  }, [])

  const loadProfile = useCallback(async (uid: string, email: string) => {
    window.clearTimeout(retryTimer.current)
    activeUid.current = uid
    const cached = readJSON<Profile | null>(profileKey(uid), null)
    setState({ status: 'signedIn', userId: uid, email, profile: cached })
    const { data, error } = await supabase
      .from('profiles')
      .select('*, profile_sports(sport_id), sport_admins(sport_id)')
      .eq('id', uid)
      .maybeSingle()
    if (activeUid.current !== uid) return
    if (!error && data) {
      const { profile_sports, sport_admins, ...rest } = data as typeof data & {
        profile_sports: { sport_id: string }[] | null
        sport_admins: { sport_id: string }[] | null
      }
      const profile: Profile = {
        ...rest,
        sport_ids: (profile_sports ?? []).map((x) => x.sport_id),
        admin_sport_ids: (sport_admins ?? []).map((x) => x.sport_id),
      }
      writeJSON(profileKey(uid), profile)
      setState({ status: 'signedIn', userId: uid, email, profile })
    } else if (!cached) {
      // First launch on this phone with a bad connection: keep trying instead of sitting on a blank screen.
      retryTimer.current = window.setTimeout(() => void loadProfileRef.current?.(uid, email), 4000)
    }
  }, [])
  const loadProfileRef = useRef(loadProfile)

  useEffect(() => {
    let cancelled = false
    supabase.auth.getSession().then(({ data, error }) => {
      if (cancelled) return
      const s = data.session
      if (s?.user) void loadProfile(s.user.id, s.user.email ?? '')
      else {
        // No signal and an expired token (it refreshes once back online): keep the user in,
        // using what's saved on the phone. Weak gym signal often reports "online", so check the error too.
        const networkProblem = !navigator.onLine || error?.name === 'AuthRetryableFetchError'
        const u = networkProblem ? storedUser() : null
        if (u) void loadProfile(u.id, u.email)
        else {
          forget()
          setState({ status: 'signedOut' })
        }
      }
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        setState((prev) =>
          prev.status === 'signedIn' && prev.userId === session.user.id
            ? prev
            : { status: 'signedIn', userId: session.user.id, email: session.user.email ?? '', profile: null },
        )
        void loadProfile(session.user.id, session.user.email ?? '')
      } else if (event === 'SIGNED_OUT') {
        forget()
        setState({ status: 'signedOut' })
      }
    })
    return () => {
      cancelled = true
      forget()
      sub.subscription.unsubscribe()
    }
  }, [loadProfile, forget])

  const refreshProfile = useCallback(async () => {
    if (state.status !== 'signedIn') return
    await loadProfile(state.userId, state.email)
  }, [state, loadProfile])

  const setProfile = useCallback((p: Partial<Profile>) => {
    setState((prev) => {
      if (prev.status !== 'signedIn' || !prev.profile) return prev
      const profile = { ...prev.profile, ...p }
      writeJSON(profileKey(prev.userId), profile)
      return { ...prev, profile }
    })
  }, [])

  const signOut = useCallback(async () => {
    forget()
    await supabase.auth.signOut({ scope: 'local' })
    setState({ status: 'signedOut' })
  }, [forget])

  return (
    <AuthContext.Provider value={{ state, refreshProfile, setProfile, signOut }}>{children}</AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

/** For screens that only render when signed in. */
export function useUser() {
  const { state, ...rest } = useAuth()
  if (state.status !== 'signedIn') throw new Error('useUser requires a signed-in user')
  return { ...state, ...rest }
}
