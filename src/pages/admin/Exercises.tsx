import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import type { Exercise } from '../../lib/data'
import { EMPTY_FILTER, EMPTY_TAGS, cleanTags, isUntagged, matchesFilter, tagsOf, type ExerciseTags } from '../../lib/exerciseTags'
import { STARTER_EXERCISES } from '../../lib/starterExercises'
import ExerciseFilters from '../../components/ExerciseFilters'
import ExerciseTagFields from '../../components/ExerciseTagFields'
import TagList from '../../components/TagList'

const dupMessage = (name: string) => `There's already an exercise called "${name}".`

export default function Exercises() {
  const [rows, setRows] = useState<Exercise[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showNew, setShowNew] = useState(false)
  const [showStarters, setShowStarters] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const [filter, setFilter] = useState(EMPTY_FILTER)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('exercises').select('*').order('name')
    if (error) return setError(error.message)
    setRows(data)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const active = useMemo(() => (rows ?? []).filter((r) => !r.archived), [rows])
  const archived = (rows ?? []).filter((r) => r.archived)
  const shown = active.filter((ex) => matchesFilter(ex, filter))
  const untagged = active.filter(isUntagged).length

  return (
    <>
      <div className="row ex-actions">
        <button className="btn btn-primary" onClick={() => setShowNew((v) => !v)} aria-expanded={showNew}>
          New exercise
        </button>
        <button className="btn" onClick={() => setShowStarters((v) => !v)} aria-expanded={showStarters}>
          Add common exercises
        </button>
      </div>

      {showNew && (
        <NewExercise
          onDone={() => {
            setShowNew(false)
            void load()
          }}
          onCancel={() => setShowNew(false)}
          onError={setError}
        />
      )}
      {showStarters && rows && (
        <StarterPicker
          existing={rows}
          onDone={() => {
            setShowStarters(false)
            void load()
          }}
          onCancel={() => setShowStarters(false)}
          onError={setError}
        />
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {rows === null && !error && <div className="loading-lines" aria-busy="true" />}

      {rows && (
        <>
          <h2 className="section-title">Library</h2>
          {untagged > 0 && (
            <p className="hint">
              {untagged === 1 ? '1 exercise has' : `${untagged} exercises have`} no tags yet, so filters won't find{' '}
              {untagged === 1 ? 'it' : 'them'}. Use the Needs tags filter to find {untagged === 1 ? 'it' : 'them'}.
            </p>
          )}
          {active.length > 0 && (
            <ExerciseFilters value={filter} onChange={setFilter} shown={shown.length} total={active.length} showUntagged />
          )}
          {active.length === 0 && <p className="muted">No exercises yet. Create one, or add common exercises.</p>}
          {active.length > 0 && shown.length === 0 && <p className="muted">No exercises match these filters.</p>}
          <ul className="list">
            {shown.map((ex) => (
              <ExerciseRow key={ex.id} ex={ex} onChanged={load} onError={setError} />
            ))}
          </ul>

          {archived.length > 0 && (
            <>
              <button className="btn-link" onClick={() => setShowArchived((v) => !v)}>
                {showArchived ? 'Hide archived' : `Show archived (${archived.length})`}
              </button>
              {showArchived && (
                <ul className="list">
                  {archived.map((ex) => (
                    <ExerciseRow key={ex.id} ex={ex} onChanged={load} onError={setError} />
                  ))}
                </ul>
              )}
            </>
          )}
        </>
      )}
    </>
  )
}

function NewExercise({ onDone, onCancel, onError }: { onDone: () => void; onCancel: () => void; onError: (e: string) => void }) {
  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [tags, setTags] = useState<ExerciseTags>(EMPTY_TAGS)
  const [busy, setBusy] = useState(false)

  async function add(e: FormEvent) {
    e.preventDefault()
    const n = name.trim()
    if (!n) return
    setBusy(true)
    const { error } = await supabase.from('exercises').insert({ name: n, notes: notes.trim() || null, ...cleanTags(tags) })
    setBusy(false)
    if (error) return onError(error.code === '23505' ? dupMessage(n) : error.message)
    onDone()
  }

  return (
    <form className="panel stack" onSubmit={add}>
      <h2 className="section-title">New exercise</h2>
      <label className="field">
        <span className="field-label">Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Romanian deadlift" autoFocus />
      </label>
      <ExerciseTagFields value={tags} onChange={setTags} name={name} />
      <label className="field">
        <span className="field-label">Coaching note</span>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional, e.g. 3 sec lower" />
      </label>
      <div className="row">
        <button className="btn btn-primary" disabled={busy || !name.trim()}>
          {busy ? 'Adding…' : 'Add exercise'}
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}

function StarterPicker({
  existing,
  onDone,
  onCancel,
  onError,
}: {
  existing: Exercise[]
  onDone: () => void
  onCancel: () => void
  onError: (e: string) => void
}) {
  const have = new Set(existing.map((e) => e.name.trim().toLowerCase()))
  const available = STARTER_EXERCISES.filter((s) => !have.has(s.name.toLowerCase()))
  const [picked, setPicked] = useState<Set<string>>(() => new Set(available.map((s) => s.name)))
  const [busy, setBusy] = useState(false)

  async function addPicked() {
    const rowsToAdd = available.filter((s) => picked.has(s.name))
    if (!rowsToAdd.length) return
    setBusy(true)
    const { error } = await supabase.from('exercises').insert(rowsToAdd)
    setBusy(false)
    if (error) return onError(error.message)
    onDone()
  }

  if (!available.length)
    return (
      <div className="panel stack">
        <p className="muted">All the common exercises are already in your library.</p>
        <button className="btn" onClick={onCancel}>
          Close
        </button>
      </div>
    )

  return (
    <div className="panel stack">
      <h2 className="section-title">Common exercises</h2>
      <p className="hint">
        Already tagged, with default sets and reps. Untick any you don't want; you can edit or archive them later.
      </p>
      <div className="row-between">
        <button type="button" className="btn-link" onClick={() => setPicked(new Set(available.map((s) => s.name)))}>
          Select all
        </button>
        <button type="button" className="btn-link" onClick={() => setPicked(new Set())}>
          Select none
        </button>
      </div>
      <ul className="starter-list">
        {available.map((s) => (
          <li key={s.name}>
            <label className="starter-row">
              <input
                type="checkbox"
                checked={picked.has(s.name)}
                onChange={() =>
                  setPicked((prev) => {
                    const next = new Set(prev)
                    if (next.has(s.name)) next.delete(s.name)
                    else next.add(s.name)
                    return next
                  })
                }
              />
              <span className="list-main">
                <span className="list-title">{s.name}</span>
                <TagList ex={{ ...s, id: s.name, archived: false, created_at: '', notes: null }} />
              </span>
              <span className="list-meta">
                {s.default_sets} × {s.default_reps}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="row">
        <button className="btn btn-primary" onClick={() => void addPicked()} disabled={busy || picked.size === 0}>
          {busy ? 'Adding…' : `Add ${picked.size} ${picked.size === 1 ? 'exercise' : 'exercises'}`}
        </button>
        <button className="btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}

function ExerciseRow({ ex, onChanged, onError }: { ex: Exercise; onChanged: () => void; onError: (e: string) => void }) {
  const [name, setName] = useState(ex.name)
  const [notes, setNotes] = useState(ex.notes ?? '')
  const [tags, setTags] = useState<ExerciseTags>(() => tagsOf(ex))
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)

  async function save() {
    setBusy(true)
    const { error } = await supabase
      .from('exercises')
      .update({ name: name.trim() || ex.name, notes: notes.trim() || null, ...cleanTags(tags) })
      .eq('id', ex.id)
    setBusy(false)
    if (error) return onError(error.code === '23505' ? dupMessage(name.trim()) : error.message)
    setEditing(false)
    onChanged()
  }

  async function setArchived(archived: boolean) {
    const { error } = await supabase.from('exercises').update({ archived }).eq('id', ex.id)
    if (error) return onError(error.message)
    onChanged()
  }

  async function remove() {
    const { error } = await supabase.from('exercises').delete().eq('id', ex.id)
    if (error)
      return onError(
        error.code === '23503'
          ? `"${ex.name}" is in a workout or someone has logged it, so it can't be deleted. It stays archived.`
          : error.message,
      )
    onChanged()
  }

  if (editing)
    return (
      <li className="list-row list-edit">
        <div className="stack grow">
          <label className="field">
            <span className="field-label">Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </label>
          <ExerciseTagFields value={tags} onChange={setTags} name={name} />
          <label className="field">
            <span className="field-label">Coaching note</span>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
          <p className="hint">
            Renaming updates every workout that uses it. History is kept. Default sets and reps only apply when you add
            it to a workout from now on.
          </p>
          <div className="row">
            <button className="btn btn-primary" onClick={() => void save()} disabled={busy}>
              {busy ? 'Saving…' : 'Save'}
            </button>
            <button
              className="btn"
              onClick={() => {
                setName(ex.name)
                setNotes(ex.notes ?? '')
                setTags(tagsOf(ex))
                setEditing(false)
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      </li>
    )

  return (
    <li className="list-row">
      <span className="list-main">
        <span className="list-title">{ex.name}</span>
        <TagList ex={ex} emptyText="No tags yet" />
        {ex.notes && <span className="list-sub">{ex.notes}</span>}
      </span>
      <span className="row-tight">
        {ex.archived ? (
          <>
            <button className="btn btn-small" onClick={() => void setArchived(false)}>
              Restore
            </button>
            <button className="btn btn-small btn-danger-outline" onClick={() => void remove()}>
              Delete
            </button>
          </>
        ) : (
          <>
            <button className="btn btn-small" onClick={() => setEditing(true)}>
              Edit
            </button>
            <button className="btn btn-small" onClick={() => void setArchived(true)}>
              Archive
            </button>
          </>
        )}
      </span>
    </li>
  )
}
