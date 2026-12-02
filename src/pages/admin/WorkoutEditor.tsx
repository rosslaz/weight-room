import { Fragment, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { WORKOUT_SELECT, normalizeWorkouts, type Exercise, type RawWorkout, type Workout, type WorkoutItem } from '../../lib/data'
import { useUser } from '../../lib/auth'
import { activeSports, canManageWorkout, sportNames, useSports } from '../../lib/sports'
import SportPicker from '../../components/SportPicker'
import { addDays, formatShort, todayISO } from '../../lib/dates'
import { EMPTY_FILTER, EMPTY_TAGS, balance, cleanTags, matchesFilter, type ExerciseTags } from '../../lib/exerciseTags'
import { IconChevronLeft, IconDown, IconLink, IconUp, IconX } from '../../components/Icons'
import {
  groupKind,
  itemLabel,
  joinWithNext,
  layoutFor,
  moveBlock,
  moveWithinBlock,
  splitBlock,
  takeOut,
  toBlocks,
} from '../../lib/groups'
import ExerciseFilters from '../../components/ExerciseFilters'
import ExerciseTagFields from '../../components/ExerciseTagFields'
import TagList from '../../components/TagList'

export default function WorkoutEditor() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { profile } = useUser()
  const allSports = useSports()
  const [workout, setWorkout] = useState<Workout | null>(null)
  const [library, setLibrary] = useState<Exercise[]>([])
  const [error, setError] = useState<string | null>(null)
  const [notFound, setNotFound] = useState(false)

  const load = useCallback(async () => {
    const [w, ex] = await Promise.all([
      supabase.from('workouts').select(WORKOUT_SELECT).eq('id', id).maybeSingle(),
      supabase.from('exercises').select('*').eq('archived', false).order('name'),
    ])
    if (w.error) return setError(w.error.message)
    if (!w.data) return setNotFound(true)
    setWorkout(normalizeWorkouts([w.data as unknown as RawWorkout])[0])
    setLibrary(ex.data ?? [])
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  if (notFound)
    return (
      <div className="empty">
        <p className="empty-title">That workout no longer exists.</p>
        <Link to="/admin" className="btn">
          Back to schedule
        </Link>
      </div>
    )
  if (!workout) return error ? <p className="error">{error}</p> : <div className="loading-lines" aria-busy="true" />
  if (!canManageWorkout(workout.sport_ids, profile)) {
    const names = sportNames(allSports, workout.sport_ids)
    return (
      <div className="empty">
        <p className="empty-title">You can’t edit this workout.</p>
        <p className="muted">
          It’s for {names.length ? names.join(' and ') : 'everyone'}. Only a super user
          {names.length ? ` or an admin for ${names.join(' and ')}` : ''} can change it.
        </p>
        <Link to="/admin" className="btn">
          Back to schedule
        </Link>
      </div>
    )
  }

  return (
    <div className="editor" key={workout.id}>
      <Link to="/admin" className="btn-link back">
        <IconChevronLeft /> Schedule
      </Link>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <Details workout={workout} onSaved={load} onError={setError} />
      <Items workout={workout} library={library} onChanged={load} onError={setError} />
      <CopyAndDelete workout={workout} onError={setError} navigate={navigate} />
    </div>
  )
}

function Details({ workout, onSaved, onError }: { workout: Workout; onSaved: () => void; onError: (e: string) => void }) {
  const { profile } = useUser()
  const allSports = useSports()
  const isSuper = !!profile?.is_admin
  // Pickable: sports you run, plus any already on the workout (so they show as selected).
  const pickable = activeSports(allSports).filter(
    (s) => isSuper || (profile?.admin_sport_ids ?? []).includes(s.id) || workout.sport_ids.includes(s.id),
  )
  const [date, setDate] = useState(workout.scheduled_date)
  const [title, setTitle] = useState(workout.title)
  const [notes, setNotes] = useState(workout.notes ?? '')
  const [sportIds, setSportIds] = useState<string[]>(workout.sport_ids)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const sameSports =
    sportIds.length === workout.sport_ids.length && sportIds.every((x) => workout.sport_ids.includes(x))
  const dirty =
    date !== workout.scheduled_date || title !== workout.title || notes !== (workout.notes ?? '') || !sameSports

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!isSuper && sportIds.length === 0) return onError('Pick at least one sport for this workout.')
    setBusy(true)
    const { error } = await supabase
      .from('workouts')
      .update({ scheduled_date: date, title: title.trim() || 'Workout', notes: notes.trim() || null })
      .eq('id', workout.id)
    if (!error && !sameSports) {
      const res = await supabase.rpc('set_workout_sports', { p_workout_id: workout.id, p_sport_ids: sportIds })
      if (res.error) {
        setBusy(false)
        return onError(res.error.message)
      }
    }
    setBusy(false)
    if (error) return onError(error.message)
    setSaved(true)
    onSaved()
  }

  return (
    <form className="panel stack" onSubmit={save} onChange={() => setSaved(false)}>
      <div className="grid-date-name">
        <label className="field">
          <span className="field-label">Date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label className="field">
          <span className="field-label">Name</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
      </div>
      {pickable.length > 0 && (
        <div className="field">
          <span className="field-label">For</span>
          <SportPicker
            sports={pickable}
            value={sportIds}
            onChange={(ids) => {
              setSportIds(ids)
              setSaved(false)
            }}
            allowEveryone={isSuper}
          />
        </div>
      )}
      <label className="field">
        <span className="field-label">Notes for everyone</span>
        <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Warm up 10 min first" />
      </label>
      <div className="row">
        <button className="btn btn-primary" disabled={!dirty || busy}>
          {busy ? 'Saving…' : 'Save details'}
        </button>
        {saved && !dirty && <span className="note">Saved</span>}
      </div>
    </form>
  )
}

function Items({
  workout,
  library,
  onChanged,
  onError,
}: {
  workout: Workout
  library: Exercise[]
  onChanged: () => void
  onError: (e: string) => void
}) {
  const items = workout.items
  const blocks = toBlocks(items)
  const layout = blocks.map((b) => b.items)
  const bal = balance(items.map((i) => i.exercise))
  const [busy, setBusy] = useState(false)

  // Save a new arrangement: only rows whose position or group changed are written, in one request.
  async function applyLayout(next: WorkoutItem[][]) {
    const target = layoutFor(next.filter((b) => b.length > 0))
    const changed = next
      .flat()
      .filter((it) => {
        const t = target.get(it.id)!
        return t.position !== it.position || t.group_no !== (it.group_no ?? null)
      })
    if (!changed.length) return
    setBusy(true)
    const { error } = await supabase.from('workout_exercises').upsert(
      changed.map((it) => ({ id: it.id, workout_id: it.workout_id, exercise_id: it.exercise_id, ...target.get(it.id)! })),
      { onConflict: 'id' },
    )
    setBusy(false)
    if (error) onError(error.message)
    onChanged()
  }

  async function remove(item: WorkoutItem) {
    const { error } = await supabase.from('workout_exercises').delete().eq('id', item.id)
    if (error) return onError(error.message)
    // Close the gap; a group left with one exercise becomes a normal exercise.
    await applyLayout(layout.map((b) => b.filter((x) => x.id !== item.id)).filter((b) => b.length > 0))
    onChanged()
  }

  return (
    <section className="stack">
      <h2 className="section-title">Exercises</h2>
      {items.length === 0 ? (
        <p className="muted">Pick exercises from the list below.</p>
      ) : (
        <p className="balance" aria-label="Workout balance">
          <span className="balance-move">
            <strong>{bal.movement.push}</strong> push, <strong>{bal.movement.pull}</strong> pull
          </span>
          {bal.bodyParts.length > 0 && (
            <span className="balance-parts">
              {bal.bodyParts.map((b) => (
                <span key={b.key} className="tag-s">
                  {b.label} {b.count}
                </span>
              ))}
            </span>
          )}
        </p>
      )}
      <ol className="edit-blocks" aria-busy={busy}>
        {blocks.map((b, i) => {
          const grouped = b.items.length > 1
          const kind = groupKind(b.items.length)
          const next = blocks[i + 1]
          return (
            <Fragment key={b.key}>
              <li className={grouped ? 'edit-group' : 'edit-single'}>
                {grouped && (
                  <div className="edit-group-head">
                    <span className="group-title">
                      Station {b.number} · {kind}
                    </span>
                    <span className="edit-item-tools">
                      <button
                        className="icon-btn"
                        onClick={() => void applyLayout(moveBlock(layout, i, -1))}
                        disabled={i === 0 || busy}
                        aria-label={`Move station ${b.number} up`}
                      >
                        <IconUp />
                      </button>
                      <button
                        className="icon-btn"
                        onClick={() => void applyLayout(moveBlock(layout, i, 1))}
                        disabled={i === blocks.length - 1 || busy}
                        aria-label={`Move station ${b.number} down`}
                      >
                        <IconDown />
                      </button>
                      <button className="btn btn-small" onClick={() => void applyLayout(splitBlock(layout, i))} disabled={busy}>
                        Split up
                      </button>
                    </span>
                  </div>
                )}
                <ol className="edit-items">
                  {b.items.map((item, j) => (
                    <ItemRow
                      key={item.id}
                      item={item}
                      label={itemLabel(b, j)}
                      canUp={!busy && (grouped ? j > 0 : i > 0)}
                      canDown={!busy && (grouped ? j < b.items.length - 1 : i < blocks.length - 1)}
                      onMove={(d) => void applyLayout(grouped ? moveWithinBlock(layout, i, j, d) : moveBlock(layout, i, d))}
                      onTakeOut={grouped ? () => void applyLayout(takeOut(layout, i, j)) : undefined}
                      onRemove={() => void remove(item)}
                      onError={onError}
                    />
                  ))}
                </ol>
              </li>
              {next && (
                <li className="link-row">
                  <button
                    className="link-btn"
                    onClick={() => void applyLayout(joinWithNext(layout, i))}
                    disabled={busy}
                    aria-label={`Link stations ${b.number} and ${next.number} into a ${groupKind(b.items.length + next.items.length).toLowerCase()}`}
                  >
                    <IconLink /> Link into {groupKind(b.items.length + next.items.length).toLowerCase()}
                  </button>
                </li>
              )}
            </Fragment>
          )
        })}
      </ol>
      {blocks.length > 1 && !blocks.some((b) => b.items.length > 1) && (
        <p className="hint">Use Link between two exercises to make a superset; link a third to make a tri-set.</p>
      )}

      <AddExercises workout={workout} library={library} onChanged={onChanged} onError={onError} />
    </section>
  )
}

const PAGE = 25

function AddExercises({
  workout,
  library,
  onChanged,
  onError,
}: {
  workout: Workout
  library: Exercise[]
  onChanged: () => void
  onError: (e: string) => void
}) {
  const [filter, setFilter] = useState(EMPTY_FILTER)
  const [limit, setLimit] = useState(PAGE)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [justAdded, setJustAdded] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const inWorkout = new Set(workout.items.map((i) => i.exercise_id))

  const matches = useMemo(() => library.filter((ex) => matchesFilter(ex, filter)), [library, filter])
  const shown = matches.slice(0, limit)
  const q = filter.q.trim()
  const exactName = q && library.some((e) => e.name.trim().toLowerCase() === q.toLowerCase())

  async function add(ex: Exercise) {
    setBusyId(ex.id)
    const position = workout.items.length ? Math.max(...workout.items.map((i) => i.position)) + 1 : 0
    const { error } = await supabase.from('workout_exercises').insert({
      workout_id: workout.id,
      exercise_id: ex.id,
      position,
      target_sets: ex.default_sets ?? 3,
      target_reps: ex.default_reps ?? null,
    })
    setBusyId(null)
    if (error) return onError(error.message)
    setJustAdded(ex.name)
    onChanged()
  }

  return (
    <div className="panel stack add-panel">
      <h2 className="section-title">Add exercises</h2>
      <ExerciseFilters
        value={filter}
        onChange={(f) => {
          setFilter(f)
          setLimit(PAGE)
        }}
        shown={matches.length}
        total={library.length}
      />
      <p className="note" aria-live="polite">
        {justAdded ? `Added ${justAdded}` : ''}
      </p>

      {library.length === 0 ? (
        <p className="muted">
          No exercises yet. Create one below, or add common ones from Admin → Exercises.
        </p>
      ) : matches.length === 0 ? (
        <p className="muted">No exercises match. Clear a filter or create a new one.</p>
      ) : (
        <ul className="pick-list">
          {shown.map((ex) => {
            const added = inWorkout.has(ex.id)
            return (
              <li key={ex.id} className="pick-row">
                <span className="list-main">
                  <span className="list-title">
                    {ex.name}
                    {added && <span className="tag">In workout</span>}
                  </span>
                  <TagList ex={ex} emptyText="No tags yet" />
                  {(ex.default_sets || ex.default_reps) && (
                    <span className="list-sub">
                      {ex.default_reps ? `${ex.default_sets ?? 3} × ${ex.default_reps}` : `${ex.default_sets} sets`}
                    </span>
                  )}
                </span>
                <button
                  className="btn btn-small"
                  onClick={() => void add(ex)}
                  disabled={busyId === ex.id}
                  aria-label={added ? `Add ${ex.name} again` : `Add ${ex.name}`}
                >
                  {busyId === ex.id ? 'Adding…' : added ? 'Add again' : 'Add'}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {matches.length > limit && (
        <button className="btn-link" onClick={() => setLimit((n) => n + PAGE)}>
          Show more ({matches.length - limit} left)
        </button>
      )}

      {creating ? (
        <CreateExercise
          initialName={exactName ? '' : q}
          onCancel={() => setCreating(false)}
          onCreated={async (ex) => {
            setCreating(false)
            await add(ex)
          }}
          onError={onError}
        />
      ) : (
        <button className="btn" onClick={() => setCreating(true)}>
          {q && !exactName ? `Create "${q}"` : 'Create a new exercise'}
        </button>
      )}
      <p className="hint">Reuse the same exercise each time so last time's weights carry over.</p>
    </div>
  )
}

function CreateExercise({
  initialName,
  onCancel,
  onCreated,
  onError,
}: {
  initialName: string
  onCancel: () => void
  onCreated: (ex: Exercise) => void
  onError: (e: string) => void
}) {
  const [name, setName] = useState(initialName)
  const [tags, setTags] = useState<ExerciseTags>(EMPTY_TAGS)
  const [busy, setBusy] = useState(false)

  async function create(e: FormEvent) {
    e.preventDefault()
    const n = name.trim()
    if (!n) return
    setBusy(true)
    const { data, error } = await supabase
      .from('exercises')
      .insert({ name: n, ...cleanTags(tags) })
      .select('*')
      .single()
    setBusy(false)
    if (error)
      return onError(
        error.code === '23505'
          ? `There's already an exercise called "${n}" (it may be archived; restore it on the Exercises tab).`
          : error.message,
      )
    onCreated(data)
  }

  return (
    <form className="create-ex stack" onSubmit={create}>
      <h3 className="sub-title">New exercise</h3>
      <label className="field">
        <span className="field-label">Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Romanian deadlift" autoFocus />
      </label>
      <ExerciseTagFields value={tags} onChange={setTags} name={name} />
      <div className="row">
        <button className="btn btn-primary" disabled={busy || !name.trim()}>
          {busy ? 'Creating…' : 'Create and add'}
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}

function ItemRow({
  item,
  label,
  canUp,
  canDown,
  onMove,
  onTakeOut,
  onRemove,
  onError,
}: {
  item: WorkoutItem
  label: string
  canUp: boolean
  canDown: boolean
  onMove: (dir: -1 | 1) => void
  onTakeOut?: () => void
  onRemove: () => void
  onError: (e: string) => void
}) {
  const [sets, setSets] = useState(String(item.target_sets))
  const [reps, setReps] = useState(item.target_reps ?? '')
  const [notes, setNotes] = useState(item.notes ?? '')
  const [confirmRemove, setConfirmRemove] = useState(false)

  async function save(fields: { target_sets?: number; target_reps?: string | null; notes?: string | null }) {
    const { error } = await supabase.from('workout_exercises').update(fields).eq('id', item.id)
    if (error) onError(error.message)
  }

  return (
    <li className="edit-item">
      <div className="edit-item-head">
        <span className="edit-item-title">
          <span className="edit-item-name">
            <span className="item-label">{label}</span> {item.exercise.name}
          </span>
          <TagList ex={item.exercise} />
        </span>
        <span className="edit-item-tools">
          <button className="icon-btn" onClick={() => onMove(-1)} disabled={!canUp} aria-label={`Move ${label} up`}>
            <IconUp />
          </button>
          <button className="icon-btn" onClick={() => onMove(1)} disabled={!canDown} aria-label={`Move ${label} down`}>
            <IconDown />
          </button>
          {confirmRemove ? (
            <button className="btn btn-danger btn-small" onClick={onRemove}>
              Remove
            </button>
          ) : (
            <button className="icon-btn" onClick={() => setConfirmRemove(true)} aria-label={`Remove ${item.exercise.name}`}>
              <IconX />
            </button>
          )}
        </span>
      </div>
      <div className="grid-3">
        <label className="field">
          <span className="field-label">Sets</span>
          <input
            inputMode="numeric"
            value={sets}
            onChange={(e) => setSets(e.target.value.replace(/\D/g, ''))}
            onBlur={() => {
              // Left blank or 0: put back what was saved rather than quietly saving 1 set.
              const n = Number(sets) ? Math.min(20, Number(sets)) : item.target_sets
              setSets(String(n))
              if (n !== item.target_sets) void save({ target_sets: n })
            }}
          />
        </label>
        <label className="field">
          <span className="field-label">Reps</span>
          <input
            value={reps}
            onChange={(e) => setReps(e.target.value)}
            placeholder="8"
            onBlur={() => reps.trim() !== (item.target_reps ?? '') && void save({ target_reps: reps.trim() || null })}
          />
        </label>
        <label className="field">
          <span className="field-label">Note</span>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional"
            onBlur={() => notes.trim() !== (item.notes ?? '') && void save({ notes: notes.trim() || null })}
          />
        </label>
      </div>
      {confirmRemove && (
        <p className="hint">
          Weights people already logged for it are kept in their history.{' '}
          <button className="btn-link" onClick={() => setConfirmRemove(false)}>
            Keep it
          </button>
        </p>
      )}
      {onTakeOut && !confirmRemove && (
        <button className="btn-link take-out" onClick={onTakeOut}>
          Take out of group
        </button>
      )}
    </li>
  )
}

function CopyAndDelete({
  workout,
  onError,
  navigate,
}: {
  workout: Workout
  onError: (e: string) => void
  navigate: (to: string) => void
}) {
  const [copyDate, setCopyDate] = useState(() => addDays(workout.scheduled_date > todayISO() ? workout.scheduled_date : todayISO(), 7))
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function copy(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    const { data: newId, error } = await supabase.rpc('create_workout', {
      p_date: copyDate,
      p_title: workout.title,
      p_notes: workout.notes,
      p_sport_ids: workout.sport_ids,
    })
    if (error || !newId) {
      setBusy(false)
      return onError(error?.message ?? 'Could not copy the workout.')
    }
    if (workout.items.length) {
      const res = await supabase.from('workout_exercises').insert(
        workout.items.map((i) => ({
          workout_id: newId,
          exercise_id: i.exercise_id,
          position: i.position,
          target_sets: i.target_sets,
          target_reps: i.target_reps,
          notes: i.notes,
          group_no: i.group_no,
        })),
      )
      if (res.error) {
        setBusy(false)
        return onError(res.error.message)
      }
    }
    setBusy(false)
    navigate(`/admin/workout/${newId}`)
  }

  async function remove() {
    const { error } = await supabase.from('workouts').delete().eq('id', workout.id)
    if (error) return onError(error.message)
    navigate('/admin')
  }

  return (
    <section className="stack">
      <form className="panel stack" onSubmit={copy}>
        <h2 className="section-title">Repeat this workout</h2>
        <div className="row">
          <label className="field grow">
            <span className="field-label">On</span>
            <input type="date" value={copyDate} onChange={(e) => setCopyDate(e.target.value)} required />
          </label>
          <button className="btn" disabled={busy}>
            {busy ? 'Copying…' : `Copy to ${copyDate ? formatShort(copyDate) : 'date'}`}
          </button>
        </div>
      </form>

      <div className="danger-zone">
        {confirmDelete ? (
          <>
            <p>
              Delete "{workout.title}" on {formatShort(workout.scheduled_date)}? Weights people logged stay in their
              history.
            </p>
            <div className="row">
              <button className="btn btn-danger" onClick={() => void remove()}>
                Delete workout
              </button>
              <button className="btn" onClick={() => setConfirmDelete(false)}>
                Cancel
              </button>
            </div>
          </>
        ) : (
          <button className="btn-link danger" onClick={() => setConfirmDelete(true)}>
            Delete this workout
          </button>
        )}
      </div>
    </section>
  )
}
