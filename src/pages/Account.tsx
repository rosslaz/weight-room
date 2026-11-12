import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUser } from '../lib/auth'
import { getQueue } from '../lib/offline'
import { APP_NAME, supabase } from '../lib/supabase'
import { useOnline } from '../lib/hooks'
import { getInstallPrompt, onInstallPromptChange, promptInstall } from '../lib/install'
import { activeSports, sportNames, useSports } from '../lib/sports'
import SportPicker from '../components/SportPicker'
import { APP_BUILT, APP_COMMIT, APP_VERSION, checkForUpdate } from '../lib/version'

export default function Account() {
  const { userId, email, profile, setProfile, signOut } = useUser()
  const online = useOnline()
  const navigate = useNavigate()
  const [name, setName] = useState(profile?.display_name ?? '')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [canInstall, setCanInstall] = useState(() => !!getInstallPrompt())

  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent)

  useEffect(() => onInstallPromptChange(() => setCanInstall(!!getInstallPrompt())), [])

  async function update(fields: { display_name?: string; unit?: string }) {
    setSaving(true)
    setMsg(null)
    const { data, error } = await supabase.from('profiles').update(fields).eq('id', userId).select().single()
    setSaving(false)
    if (error) return setMsg(online ? error.message : 'Connect to the internet to change this.')
    setProfile(data)
    setMsg('Saved')
  }

  function saveName(e: FormEvent) {
    e.preventDefault()
    const n = name.trim()
    if (n && n !== profile?.display_name) void update({ display_name: n })
  }

  const pending = getQueue(userId).length

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">Account</h1>
        <p className="muted">{email}</p>
      </header>

      <form onSubmit={saveName} className="stack section">
        <label className="field">
          <span className="field-label">Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} onBlur={saveName} autoComplete="name" />
        </label>
      </form>

      <MySports />

      <fieldset className="section field">
        <legend className="field-label">Weight unit</legend>
        <div className="segmented" role="radiogroup">
          {(['lb', 'kg'] as const).map((u) => (
            <button
              key={u}
              type="button"
              role="radio"
              aria-checked={profile?.unit === u}
              className={profile?.unit === u ? 'seg seg-on' : 'seg'}
              onClick={() => profile?.unit !== u && void update({ unit: u })}
              disabled={saving}
            >
              {u === 'lb' ? 'Pounds (lb)' : 'Kilograms (kg)'}
            </button>
          ))}
        </div>
        <p className="hint">This changes the label only. Numbers you've already logged aren't converted.</p>
      </fieldset>
      {msg && (
        <p className="note" role="status">
          {msg}
        </p>
      )}

      {!standalone && (
        <section className="section">
          <h2 className="section-title">Put it on your home screen</h2>
          {canInstall ? (
            <button className="btn btn-primary" onClick={() => void promptInstall()}>
              Install app
            </button>
          ) : isIOS ? (
            <p className="muted">In Safari, tap the Share button, then Add to Home Screen.</p>
          ) : (
            <p className="muted">Open your browser menu and choose Install app or Add to Home screen.</p>
          )}
          <p className="hint">Installed, it opens full screen and works with no signal.</p>
        </section>
      )}

      {profile?.is_admin && <AdminSignInCodes />}

      <section className="section">
        {pending > 0 && (
          <p className="hint">
            {pending} {pending === 1 ? 'set hasn’t' : 'sets haven’t'} uploaded yet. If you sign out now,{' '}
            {pending === 1 ? 'it uploads' : 'they upload'} the next time you sign in on this phone.
          </p>
        )}
        <button
          className="btn"
          onClick={async () => {
            navigate('/', { replace: true })
            await signOut()
          }}
        >
          Sign out
        </button>
      </section>

      <AppVersion />
    </div>
  )
}

function AppVersion() {
  const [status, setStatus] = useState<string | null>(null)
  const built = new Date(APP_BUILT)
  return (
    <footer className="app-version">
      <p>
        {APP_NAME} <strong>version {APP_VERSION}</strong>
        <br />
        Built {built.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
        {APP_COMMIT && ` · ${APP_COMMIT}`}
      </p>
      <button
        className="btn-link"
        onClick={async () => {
          setStatus('Checking…')
          const r = await checkForUpdate()
          setStatus(
            r === 'updating'
              ? 'A new version is downloading. The app reloads itself when it’s ready.'
              : r === 'current'
                ? 'You’re on the latest version.'
                : navigator.onLine
                  ? 'Couldn’t check from this browser. Close the app fully and reopen it to update.'
                  : 'You’re offline. Connect to check for updates.',
          )
        }}
      >
        Check for updates
      </button>
      {status && (
        <p className="hint" role="status">
          {status}
        </p>
      )}
    </footer>
  )
}

function MySports() {
  const { userId, profile, setProfile } = useUser()
  const allSports = useSports()
  const sports = activeSports(allSports)
  const online = useOnline()
  const mine = profile?.sport_ids ?? []
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  async function change(next: string[]) {
    const coach = !!profile?.is_admin || (profile?.admin_sport_ids?.length ?? 0) > 0
    if (next.length === 0 && !coach) return setMsg('Keep at least one sport.')
    setBusy(true)
    setMsg(null)
    const add = next.filter((id) => !mine.includes(id))
    const remove = mine.filter((id) => !next.includes(id))
    const ins = add.length
      ? await supabase.from('profile_sports').insert(add.map((sport_id) => ({ profile_id: userId, sport_id })))
      : { error: null }
    const del = remove.length
      ? await supabase.from('profile_sports').delete().eq('profile_id', userId).in('sport_id', remove)
      : { error: null }
    setBusy(false)
    if (ins.error || del.error) return setMsg(online ? (ins.error || del.error)!.message : 'Connect to the internet to change this.')
    setProfile({ sport_ids: next })
    setMsg(
      next.length === 0 && profile?.is_admin
        ? 'Saved. With no sports picked, you see every workout.'
        : 'Saved. Your workouts now follow these sports.',
    )
  }

  if (!sports.length) return null
  const runs = sportNames(allSports, profile?.admin_sport_ids ?? [])
  return (
    <section className="section field">
      <span className="field-label">Your sports</span>
      <SportPicker sports={sports} value={mine} onChange={(ids) => void (!busy && change(ids))} />
      {msg && (
        <p className="note" role="status">
          {msg}
        </p>
      )}
      {(profile?.is_admin || runs.length > 0) && (
        <p className="hint">
          {profile?.is_admin
            ? 'You’re a super user: you manage every sport. Pick none here to see every workout on your Today screen.'
            : `You’re an admin for ${runs.join(' and ')}, so those workouts show on your Today screen too.`}
        </p>
      )}
    </section>
  )
}

// Super users only: turn on emailed sign-in codes for admins, after proving the code email arrives.
function AdminSignInCodes() {
  const { email } = useUser()
  const online = useOnline()
  const [on, setOn] = useState<boolean | null>(null)
  const [step, setStep] = useState<'idle' | 'sent'>('idle')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void supabase.rpc('admin_sign_in_code_status').then(({ data, error }) => {
      if (!error) setOn(!!data)
    })
  }, [])

  async function sendTest() {
    setBusy(true)
    setError(null)
    setMsg(null)
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } })
    setBusy(false)
    if (error) {
      const c = (error as { code?: string }).code
      return setError(
        c === 'email_address_not_authorized'
          ? 'Supabase’s built-in email won’t send to this address. Set up custom SMTP (step 2), then try again.'
          : c === 'over_email_send_rate_limit'
            ? 'Supabase’s email limit for this hour is used up. Try again later, or set up custom SMTP (step 2).'
            : error.message,
      )
    }
    setStep('sent')
    setCode('')
  }

  async function turnOn(e: FormEvent) {
    e.preventDefault()
    const token = code.replace(/\D/g, '')
    if (token.length < 6) return setError('Enter the code from the email.')
    setBusy(true)
    setError(null)
    const verified = await supabase.auth.verifyOtp({ email, token, type: 'email' })
    if (verified.error) {
      setBusy(false)
      return setError('That code didn’t work. If the email had a link but no code, do step 1 first.')
    }
    const { error } = await supabase.rpc('set_admin_sign_in_code', { p_on: true })
    setBusy(false)
    if (error) return setError(error.message)
    setOn(true)
    setStep('idle')
    setMsg('On. Admins on other phones and computers are signed out and sign back in with a code. You stay signed in here.')
  }

  async function turnOff() {
    setBusy(true)
    setError(null)
    setMsg(null)
    const { error } = await supabase.rpc('set_admin_sign_in_code', { p_on: false })
    setBusy(false)
    if (error) return setError(error.message)
    setOn(false)
  }

  if (on === null) return null
  return (
    <section className="section stack admin-codes">
      <h2 className="section-title">Admin sign-in codes</h2>
      {on ? (
        <>
          <p>
            <strong>On.</strong> Super users and sport admins get a code by email when they sign in on a new phone.
            Players still sign in with just their email.
          </p>
          <button className="btn" onClick={() => void turnOff()} disabled={busy || !online}>
            Turn off
          </button>
        </>
      ) : (
        <>
          <p>
            <strong>Off.</strong> Anyone who types an admin’s email is signed in as that admin.
          </p>
          <ol className="steps">
            <li>
              In Supabase, open Authentication → Emails → <strong>Magic Link</strong> and add{' '}
              <code>{'{{ .Token }}'}</code> to the message (for example “Your Weight Room code is {'{{ .Token }}'}”).
            </li>
            <li>
              For codes to reach coaches other than you, set up custom SMTP under Authentication → Emails → SMTP
              Settings. Supabase’s built-in email only sends to your Supabase team, about 2 emails an hour.
            </li>
            <li>Send yourself a test code and enter it here. That turns codes on.</li>
          </ol>
          {step === 'idle' ? (
            <button className="btn btn-primary" onClick={() => void sendTest()} disabled={busy || !online}>
              {busy ? 'Sending…' : 'Email me a test code'}
            </button>
          ) : (
            <form className="stack" onSubmit={turnOn}>
              <p className="hint">Sent to {email}. It can take a minute, so check spam too.</p>
              <label className="field">
                <span className="field-label">Code</span>
                <input
                  className="code-input"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={10}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))}
                />
              </label>
              <div className="row-tight">
                <button className="btn btn-primary" disabled={busy}>
                  {busy ? 'Checking…' : 'Check code and turn on'}
                </button>
                <button type="button" className="btn-link" onClick={() => setStep('idle')}>
                  Cancel
                </button>
              </div>
            </form>
          )}
        </>
      )}
      {msg && (
        <p className="note" role="status">
          {msg}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
