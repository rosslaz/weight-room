import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUser } from '../lib/auth'
import { getQueue } from '../lib/offline'
import { supabase } from '../lib/supabase'
import { useOnline } from '../lib/hooks'
import { getInstallPrompt, onInstallPromptChange, promptInstall } from '../lib/install'
import { activeSports, sportNames, useSports } from '../lib/sports'
import SportPicker from '../components/SportPicker'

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
    </div>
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
