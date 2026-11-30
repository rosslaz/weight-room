import { useEffect } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { flush, setOnFlushed } from './lib/offline'
import { applyToCachedDays, prefetchUpcoming, pruneOldCaches } from './lib/data'
import { todayISO } from './lib/dates'
import { APP_NAME } from './lib/supabase'
import SignIn from './pages/SignIn'
import ProfileSetup from './pages/ProfileSetup'
import { activeSports, useSports, viewSportIds } from './lib/sports'
import WorkoutDay from './pages/WorkoutDay'
import History from './pages/History'
import ExerciseHistory from './pages/ExerciseHistory'
import Account from './pages/Account'
import AdminLayout from './pages/admin/AdminLayout'
import Schedule from './pages/admin/Schedule'
import WorkoutEditor from './pages/admin/WorkoutEditor'
import Exercises from './pages/admin/Exercises'
import People from './pages/admin/People'
import AdminAnnouncements from './pages/admin/Announcements'
import SyncStatus from './components/SyncStatus'
import { IconAccount, IconBoard, IconHistory, IconWrench } from './components/Icons'

setOnFlushed(applyToCachedDays)

export default function App() {
  const { state } = useAuth()
  const sports = useSports()

  if (state.status === 'loading') {
    return <div className="splash" aria-busy="true" aria-label="Loading" />
  }
  if (state.status === 'signedOut') return <SignIn />
  const p = state.profile
  const canAdmin = !!p?.is_admin || (p?.admin_sport_ids?.length ?? 0) > 0
  // Players must pick a sport; coaches already have theirs. sport_ids is undefined only for a
  // profile saved by an older version, so wait for the fresh copy.
  const needsSports =
    !!p && !canAdmin && p.sport_ids !== undefined && p.sport_ids.length === 0 && activeSports(sports).length > 0
  if ((!p?.display_name || needsSports) && navigator.onLine) {
    // Profile still loading from the server: wait rather than flash the setup form.
    if (!p)
      return (
        <div className="splash splash-wait" aria-busy="true">
          <p className="muted">Connecting…</p>
        </div>
      )
    return <ProfileSetup />
  }
  return <SignedInApp uid={state.userId} isAdmin={canAdmin} sportKey={viewSportIds(p).join(',')} />
}

function SignedInApp({ uid, isAdmin, sportKey }: { uid: string; isAdmin: boolean; sportKey: string }) {
  const location = useLocation()
  useEffect(() => {
    // Upload anything logged offline, then save the coming week on the phone.
    const sportIds = sportKey ? sportKey.split(',') : []
    pruneOldCaches(uid, todayISO())
    void flush(uid).then(() => prefetchUpcoming(uid, todayISO(), sportIds))
    const onOnline = () => void flush(uid)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void flush(uid)
    }
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onVisible)
    const timer = window.setInterval(() => void flush(uid), 30_000)
    return () => {
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onVisible)
      window.clearInterval(timer)
    }
  }, [uid, sportKey])

  return (
    <div className="shell">
      <header className="topbar">
        <span className="wordmark">
          <img src="/falcon.png" alt="" width={34} height={34} />
          {APP_NAME}
        </span>
        <SyncStatus uid={uid} />
      </header>
      <main className="main">
        <Routes>
          <Route path="/" element={<WorkoutDay />} />
          <Route path="/day/:date" element={<WorkoutDay />} />
          <Route path="/history" element={<History />} />
          <Route path="/history/:exerciseId" element={<ExerciseHistory />} />
          <Route path="/account" element={<Account />} />
          {isAdmin && (
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Schedule />} />
              <Route path="workout/:id" element={<WorkoutEditor />} />
              <Route path="exercises" element={<Exercises />} />
              <Route path="people" element={<People />} />
              <Route path="announcements" element={<AdminAnnouncements />} />
            </Route>
          )}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <nav className="tabbar" aria-label="Main">
        <NavLink to="/" end className={({ isActive }) => tabClass(isActive || location.pathname.startsWith('/day/'))}>
          <IconBoard />
          <span>Workout</span>
        </NavLink>
        <NavLink to="/history" className={({ isActive }) => tabClass(isActive)}>
          <IconHistory />
          <span>History</span>
        </NavLink>
        {isAdmin && (
          <NavLink to="/admin" className={({ isActive }) => tabClass(isActive)}>
            <IconWrench />
            <span>Admin</span>
          </NavLink>
        )}
        <NavLink to="/account" className={({ isActive }) => tabClass(isActive)}>
          <IconAccount />
          <span>Account</span>
        </NavLink>
      </nav>
    </div>
  )
}

const tabClass = (active: boolean) => (active ? 'tab tab-active' : 'tab')
