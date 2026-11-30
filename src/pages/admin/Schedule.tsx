import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useUser } from '../../lib/auth'
import { addDays, formatShort, todayISO } from '../../lib/dates'
import { readJSON, writeJSON } from '../../lib/offline'
import { activeSports, canManageWorkout, sportNames, useSports, type Sport } from '../../lib/sports'
import { Chip } from '../../components/ExerciseFilters'
import SportPicker from '../../components/SportPicker'

type Row = {
  id: string
  scheduled_date: string
  title: string
  workout_exercises: { count: number }[]
  workout_sports: { sport_id: string }[] | null
}
type Item = Row & { sport_ids: string[] }

const LAST_SPORTS = 'wr:new-workout-sports'

export default function Schedule() {
  const navigate = useNavigate()
  const { profile } = useUser()
  const allSports = useSports()
  const isSuper = !!profile?.is_admin
  const pickable = useMemo(
    () => activeSports(allSports).filter((s) => isSuper || (profile?.admin_sport_ids ?? []).includes(s.id)),
    [allSports, isSuper, profile?.admin_sport_ids],
  )
  const today = todayISO()
  const [weeksBack, setWeeksBack] = useState(4)
  const [rows, setRows] = useState<Item[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [show, setShow] = useState<string>('all') // 'all' | 'everyone' | sport id
  const [date, setDate] = useState(today)
  const [title, setTitle] = useState('')
  const [forSports, setForSports] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)

  // New workouts default to the last sports you picked (or your only sport).
  useEffect(() => {
    if (forSports !== null || !allSports) return
    const allowed = new Set(pickable.map((s) => s.id))
    const last = readJSON<string[]>(LAST_SPORTS, []).filter((id) => allowed.has(id))
    setForSports(last.length || isSuper ? last : pickable.length === 1 ? [pickable[0].id] : [])
  }, [allSports, pickable, isSuper, forSports])

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('workouts')
      .select('id, scheduled_date, title, workout_exercises(count), workout_sports(sport_id)')
      .gte('scheduled_date', addDays(today, -7 * weeksBack))
      .order('scheduled_date')
      .order('created_at')
    if (error) return setError(error.message)
    setRows((data as unknown as Row[]).map((r) => ({ ...r, sport_ids: (r.workout_sports ?? []).map((x) => x.sport_id) })))
    setError(null)
  }, [today, weeksBack])

  useEffect(() => {
    void load()
  }, [load])

  async function create(e: FormEvent) {
    e.preventDefault()
    const sportIds = forSports ?? []
    if (!isSuper && sportIds.length === 0) return setError('Pick which sport this workout is for.')
    setBusy(true)
    const { data, error } = await supabase.rpc('create_workout', {
      p_date: date,
      p_title: title.trim() || 'Workout',
      p_notes: null,
      p_sport_ids: sportIds,
    })
    setBusy(false)
    if (error || !data) return setError(error?.message ?? 'Could not create the workout.')
    writeJSON(LAST_SPORTS, sportIds)
    navigate(`/admin/workout/${data}`)
  }

  // Sport admins only see workouts they can edit.
  const mine = (rows ?? []).filter((r) => canManageWorkout(r.sport_ids, profile))
  const shown = mine.filter((r) =>
    show === 'all' ? true : show === 'everyone' ? r.sport_ids.length === 0 : r.sport_ids.includes(show),
  )
  const upcoming = shown.filter((r) => r.scheduled_date >= today)
  const past = shown.filter((r) => r.scheduled_date < today).reverse()
  const filterOptions = [
    { key: 'all', label: isSuper ? 'All' : 'All mine' },
    ...(isSuper ? [{ key: 'everyone', label: 'Everyone' }] : []),
    ...pickable.map((s) => ({ key: s.id, label: s.name })),
  ]

  return (
    <>
      <form className="panel stack" onSubmit={create}>
        <h2 className="section-title">New workout</h2>
        <div className="grid-date-name">
          <label className="field">
            <span className="field-label">Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <label className="field">
            <span className="field-label">Name</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Lower body A" />
          </label>
        </div>
        {pickable.length > 0 && (
          <div className="field">
            <span className="field-label">For</span>
            <SportPicker sports={pickable} value={forSports ?? []} onChange={setForSports} allowEveryone={isSuper} />
          </div>
        )}
        <button className="btn btn-primary" disabled={busy || !date}>
          {busy ? 'Creating…' : 'Create and add exercises'}
        </button>
      </form>

      {error && <p className="error">{error}</p>}
      {rows === null && !error && <div className="loading-lines" aria-busy="true" />}

      {rows && (
        <>
          {filterOptions.length > 2 && (
            <div className="chip-row schedule-filter" role="group" aria-label="Show workouts for">
              {filterOptions.map((o) => (
                <Chip key={o.key} on={show === o.key} onClick={() => setShow(o.key)}>
                  {o.label}
                </Chip>
              ))}
            </div>
          )}
          <h2 className="section-title">Upcoming</h2>
          {upcoming.length === 0 ? (
            <p className="muted">Nothing scheduled from today on. Create a workout above.</p>
          ) : (
            <WorkoutList rows={upcoming} today={today} sports={allSports} />
          )}

          <h2 className="section-title">Past</h2>
          {past.length === 0 ? (
            <p className="muted">No workouts in the last {weeksBack} weeks.</p>
          ) : (
            <WorkoutList rows={past} today={today} sports={allSports} />
          )}
          <button className="btn-link" onClick={() => setWeeksBack((w) => w + 8)}>
            Show older workouts
          </button>
        </>
      )}
    </>
  )
}

function WorkoutList({ rows, today, sports }: { rows: Item[]; today: string; sports: Sport[] | null }) {
  return (
    <ul className="list">
      {rows.map((r) => {
        const count = r.workout_exercises?.[0]?.count ?? 0
        const names = sportNames(sports, r.sport_ids)
        return (
          <li key={r.id}>
            <Link to={`/admin/workout/${r.id}`} className="list-row">
              <span className="list-main">
                <span className="list-title">{r.title}</span>
                <span className="list-sub">{r.scheduled_date === today ? 'Today' : formatShort(r.scheduled_date)}</span>
                <span className="tags">
                  {names.length ? (
                    names.map((n) => (
                      <span key={n} className="tag-s tag-sport">
                        {n}
                      </span>
                    ))
                  ) : (
                    <span className="tag-s tag-quiet">Everyone</span>
                  )}
                </span>
              </span>
              <span className={count ? 'list-meta' : 'list-meta warn'}>
                {count === 0 ? 'No exercises' : count === 1 ? '1 exercise' : `${count} exercises`}
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
