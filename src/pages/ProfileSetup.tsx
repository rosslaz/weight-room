import { useState, type FormEvent } from 'react'
import { useUser } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { activeSports, useSports } from '../lib/sports'
import SportPicker from '../components/SportPicker'

// First run (and once for accounts made before sports existed): name and sports.
export default function ProfileSetup() {
  const { userId, profile, setProfile, signOut } = useUser()
  const sports = activeSports(useSports())
  const needName = !profile?.display_name
  // Coaches can skip this; they see the sports they run either way.
  const coach = !!profile?.is_admin || (profile?.admin_sport_ids?.length ?? 0) > 0
  const [name, setName] = useState(profile?.display_name ?? '')
  const [picked, setPicked] = useState<string[]>(profile?.sport_ids ?? [])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(e: FormEvent) {
    e.preventDefault()
    const n = name.trim()
    if (needName && !n) return setError('Enter your name.')
    if (!coach && sports.length > 0 && picked.length === 0) return setError('Pick at least one sport.')
    setBusy(true)
    setError(null)
    if (needName) {
      const { error } = await supabase.from('profiles').update({ display_name: n }).eq('id', userId)
      if (error) {
        setBusy(false)
        return setError(error.message)
      }
    }
    const have = profile?.sport_ids ?? []
    const add = picked.filter((id) => !have.includes(id))
    if (add.length) {
      const { error } = await supabase.from('profile_sports').insert(add.map((sport_id) => ({ profile_id: userId, sport_id })))
      if (error) {
        setBusy(false)
        return setError(error.message)
      }
    }
    setBusy(false)
    setProfile({ ...(needName ? { display_name: n } : {}), sport_ids: [...new Set([...have, ...picked])] })
  }

  return (
    <div className="signin">
      <div className="signin-board">
        <img className="signin-logo" src="/falcon.png" alt="" width={112} height={112} />
        <h1 className="signin-title">{needName ? "What's your name?" : 'Which sports do you play?'}</h1>
        <p className="signin-lede">
          {needName
            ? 'Your coach sees your name. Your logged weights stay private to you.'
            : 'You’ll see the workouts for the sports you pick. You can change this later in Account.'}
        </p>
        <form onSubmit={save} className="stack">
          {needName && (
            <label className="field">
              <span className="field-label">Name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" autoFocus />
            </label>
          )}
          {sports.length > 0 && (
            <div className="field">
              <span className="field-label">
                {coach ? 'Sports you play (optional)' : needName ? 'Your sports (pick all that apply)' : 'Pick all that apply'}
              </span>
              <SportPicker sports={sports} value={picked} onChange={setPicked} />
            </div>
          )}
          <button className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Saving…' : 'Continue'}
          </button>
          <button type="button" className="btn-link" onClick={() => void signOut()}>
            Sign out
          </button>
        </form>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
