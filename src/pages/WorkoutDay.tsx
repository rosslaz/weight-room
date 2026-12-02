import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useUser } from '../lib/auth'
import { viewSportIds } from '../lib/sports'
import {
  formatWeight,
  loadDay,
  loadWeekDates,
  logsWithQueue,
  openStationsKey,
  type DayData,
  type PrevSet,
  type SetLog,
  type WorkoutItem,
} from '../lib/data'
import { formatLong, formatMonthDay, formatShort, isISODate, todayISO } from '../lib/dates'
import { enqueue, flush, readJSON, writeJSON } from '../lib/offline'
import WeekStrip from '../components/WeekStrip'
import { groupKind, itemLabel, toBlocks, type Block } from '../lib/groups'
import { IconCheck, IconDown, IconX } from '../components/Icons'
import AnnouncementBoard from '../components/Announcements'
import { amountField, amountFromTarget, amountLabel, amountOf, describeSet, formatAmount, parseAmount, specOf } from '../lib/measures'
import { findPRs, prText, type Best } from '../lib/prs'

type Entry = { w: string; r: string }
const ek = (weId: string, n: number) => `${weId}:${n}`

function parseWeight(s: string): number | null | 'invalid' {
  const t = s.trim().replace(',', '.')
  if (!t) return null
  const n = Number(t)
  if (!Number.isFinite(n) || n < 0 || n > 99999) return 'invalid'
  return Math.round(n * 100) / 100
}

/** How many of an exercise's planned sets have their main number in. */
function loggedCount(item: WorkoutItem, entries: Record<string, Entry>): number {
  const spec = specOf(item.exercise)
  let count = 0
  for (let n = 1; n <= item.target_sets; n++) {
    const e = entries[ek(item.id, n)]
    if (e && typeof (spec.loaded ? parseWeight(e.w) : parseAmount(spec, e.r)) === 'number') count++
  }
  return count
}

export default function WorkoutDay() {
  const { date: param } = useParams()
  const today = todayISO()
  const date = isISODate(param) ? param : today
  const navigate = useNavigate()
  const { userId, profile } = useUser()
  const unit = profile?.unit ?? 'lb'
  const sportKey = viewSportIds(profile).join(',')

  const [day, setDay] = useState<DayData | null>(null)
  const [fromCache, setFromCache] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [entries, setEntries] = useState<Record<string, Entry>>({})
  const [shownRows, setShownRows] = useState<Record<string, number>>({})
  const [weekWorkouts, setWeekWorkouts] = useState<Set<string>>(new Set())
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 5000)
    return () => window.clearTimeout(t)
  }, [toast])

  const load = useCallback(
    async (quiet = false) => {
      if (!quiet) setLoading(true)
      await flush(userId)
      const res = await loadDay(userId, date, sportKey ? sportKey.split(',') : [])
      if (res.data) {
        const logs = logsWithQueue(userId, res.data)
        setDay(res.data)
        setFromCache(res.fromCache)
        setError(null)
        setEntries(entriesFromLogs(logs, res.data))
        setShownRows({})
      } else {
        setDay(null)
        setError(res.error)
      }
      setLoading(false)
    },
    [userId, date, sportKey],
  )

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    let alive = true
    void loadWeekDates(userId, date, sportKey ? sportKey.split(',') : []).then(
      ({ dates }) => alive && setWeekWorkouts(new Set(dates)),
    )
    return () => {
      alive = false
    }
  }, [userId, date, sportKey])

  // Coming back to the app: pick up any changes the coach made.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) void load(true)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [load])

  const goTo = (d: string) => navigate(d === today ? '/' : `/day/${d}`)

  const entriesRef = useRef(entries)
  useEffect(() => {
    entriesRef.current = entries
  }, [entries])

  // Every edit saves. A set counts as logged once it has its main number: the weight, or for
  // exercises without a weight, the reps / time / distance. Clearing that number removes the set.
  const updateEntry = useCallback(
    (item: WorkoutItem, n: number, next: Entry) => {
      const key = ek(item.id, n)
      const spec = specOf(item.exercise)
      const before = entriesRef.current[key] ?? { w: '', r: '' }
      const w = spec.loaded ? parseWeight(next.w) : null
      const a = parseAmount(spec, next.r)
      const main = spec.loaded ? w : a
      const wasLogged = typeof (spec.loaded ? parseWeight(before.w) : parseAmount(spec, before.r)) === 'number'
      const base = { workout_exercise_id: item.id, exercise_id: item.exercise_id, workout_date: date, set_number: n }
      if (typeof main === 'number' && w !== 'invalid' && a !== 'invalid') {
        const field = amountField(spec)
        enqueue(userId, {
          ...base,
          op: 'upsert',
          weight: w,
          reps: field === 'reps' ? a : null,
          seconds: field === 'seconds' ? a : null,
          distance: field === 'distance' ? a : null,
        })
      } else if (main === null && wasLogged) {
        enqueue(userId, { ...base, op: 'delete', weight: null, reps: null })
      }
      entriesRef.current = { ...entriesRef.current, [key]: next }
      setEntries((prev) => ({ ...prev, [key]: next }))
    },
    [userId, date],
  )

  const isToday = date === today

  // Stations fold up so the screen reads as a list of stations. They start closed (unless the day has
  // only one), opening one closes the others, and the phone remembers which is open for that day.
  const openKey = openStationsKey(userId, date)
  const [openChosen, setOpenChosen] = useState<Record<string, string[]>>({})
  const openSaved = useMemo(() => readJSON<string[] | null>(openKey, null), [openKey])
  const blocksByWorkout = useMemo(() => new Map(day?.workouts.map((w) => [w.id, toBlocks(w.items)]) ?? []), [day])
  const allBlockKeys = [...blocksByWorkout.values()].flat().map((b) => b.key)
  const openSet = new Set(openChosen[openKey] ?? openSaved ?? (allBlockKeys.length === 1 ? allBlockKeys : []))
  const setOpen = (keys: string[]) => {
    writeJSON(openKey, keys)
    setOpenChosen((prev) => ({ ...prev, [openKey]: keys }))
  }
  const scrollTo = useRef<string | null>(null)
  const toggleStation = (key: string) => {
    if (openSet.has(key)) setOpen([...openSet].filter((k) => k !== key))
    else {
      setOpen([key])
      scrollTo.current = key
    }
  }
  // Closing a station above can slide the one just opened up under the header; bring it back into view.
  useEffect(() => {
    const key = scrollTo.current
    scrollTo.current = null
    if (!key) return
    const el = document.querySelector<HTMLElement>(`[data-station="${key}"]`)
    if (el && el.getBoundingClientRect().top < 80) {
      const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' })
    }
  })

  return (
    <div className="page">
      <WeekStrip date={date} workoutDates={weekWorkouts} onSelect={goTo} />

      <header className="day-head">
        <h1 className="day-title">{isToday ? 'Today' : formatLong(date)}</h1>
        {isToday ? (
          <p className="day-sub">{formatLong(date)}</p>
        ) : (
          <button className="btn-link day-sub" onClick={() => goTo(today)}>
            Back to today
          </button>
        )}
      </header>

      {date >= today && (
        <AnnouncementBoard
          uid={userId}
          today={today}
          sportIds={sportKey ? sportKey.split(',') : []}
          canPost={!!profile?.is_admin || (profile?.admin_sport_ids?.length ?? 0) > 0}
        />
      )}

      {fromCache && (
        <p className="banner" role="status">
          No connection. This is the copy saved on your phone; sets you log upload when you're back online.
        </p>
      )}

      {loading && !day && <div className="loading-lines" aria-busy="true" aria-label="Loading workout" />}

      {error && (
        <div className="empty">
          <p>{error}</p>
          <button className="btn" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}

      {day && day.workouts.length === 0 && (
        <div className="empty">
          <p className="empty-title">Nothing on the board {isToday ? 'today' : 'this day'}.</p>
          {day.nextDate ? (
            <button className="btn" onClick={() => goTo(day.nextDate!)}>
              Next workout: {formatShort(day.nextDate)}
            </button>
          ) : (
            !fromCache && <p className="muted">No upcoming workouts are scheduled yet.</p>
          )}
        </div>
      )}

      {day?.workouts.map((w) => {
        const blocks = blocksByWorkout.get(w.id) ?? []
        const keys = blocks.map((b) => b.key)
        const allOpen = keys.every((k) => openSet.has(k))
        const renderEx = (item: WorkoutItem, label: string) => (
          <ExerciseBlock
            key={item.id}
            item={item}
            label={label}
            unit={unit}
            entries={entries}
            previous={day.previous.filter((p) => p.exercise_id === item.exercise_id)}
            best={day.bests?.find((b) => b.exercise_id === item.exercise_id)}
            onPR={setToast}
            minRows={shownRows[item.id] ?? 0}
            onChange={updateEntry}
            onAddRow={(current) => setShownRows((x) => ({ ...x, [item.id]: current + 1 }))}
            onRemoveRow={(n) => {
              updateEntry(item, n, { w: '', r: '' })
              setShownRows((x) => ({ ...x, [item.id]: n - 1 }))
              setEntries((prev) => {
                const copy = { ...prev }
                delete copy[ek(item.id, n)]
                return copy
              })
            }}
          />
        )
        return (
          <section key={w.id} className="workout" aria-labelledby={`w-${w.id}`}>
            <div className="workout-head">
              <h2 id={`w-${w.id}`} className="workout-title">
                {w.title}
              </h2>
              {w.notes && <p className="workout-notes">{w.notes}</p>}
              {blocks.length > 1 && (
                <button
                  className="btn-link workout-open-all"
                  onClick={() =>
                    setOpen(allOpen ? [...openSet].filter((k) => !keys.includes(k)) : [...new Set([...openSet, ...keys])])
                  }
                >
                  {allOpen ? 'Close all' : 'Open all'}
                </button>
              )}
            </div>
            {w.items.length === 0 && <p className="muted">No exercises in this workout yet.</p>}
            {blocks.map((b) => (
              <Station
                key={b.key}
                block={b}
                open={openSet.has(b.key)}
                entries={entries}
                onToggle={() => toggleStation(b.key)}
              >
                {/* A lone exercise doesn't repeat the station number; a superset's exercises are A, B, C. */}
                {b.items.map((item, j) => renderEx(item, b.items.length > 1 ? itemLabel(b, j) : ''))}
              </Station>
            ))}
          </section>
        )
      })}

      {toast && (
        <div className="toast" role="status">
          <strong>PR!</strong> {toast}
        </div>
      )}
    </div>
  )
}

function entriesFromLogs(logs: SetLog[], day: DayData): Record<string, Entry> {
  const items = new Map(day.workouts.flatMap((w) => w.items).map((i) => [i.id, i]))
  const out: Record<string, Entry> = {}
  for (const l of logs) {
    const spec = specOf(items.get(l.workout_exercise_id)?.exercise)
    out[ek(l.workout_exercise_id, l.set_number)] = {
      w: formatWeight(l.weight),
      r: formatAmount(spec, amountOf(spec, l)),
    }
  }
  return out
}

type StationProps = {
  block: Block
  open: boolean
  entries: Record<string, Entry>
  onToggle: () => void
  children: ReactNode
}

/** One numbered station: a lone exercise or a superset. Closed, it's a line per exercise; open, the logging view. */
function Station({ block, open, entries, onToggle, children }: StationProps) {
  const kind = block.items.length > 1 ? groupKind(block.items.length) : null
  const counts = block.items.map((it) => loggedCount(it, entries))
  const setsDone = counts.reduce((sum, c) => sum + c, 0)
  const setsTotal = block.items.reduce((sum, it) => sum + it.target_sets, 0)
  const complete = setsDone >= setsTotal
  const bodyId = `station-${block.items[0].id}`
  return (
    <div
      className={['station', open && 'is-open', complete && 'station-done'].filter(Boolean).join(' ')}
      data-station={block.key}
    >
      <button
        type="button"
        className="station-head"
        aria-expanded={open}
        aria-controls={open ? bodyId : undefined}
        onClick={onToggle}
      >
        <span className="station-num">
          <span className="sr-only">Station </span>
          {block.number}
        </span>
        <span className="station-names">
          {open ? (
            <span className="station-kind">
              Station {block.number}
              {kind && ` · ${kind}`}
            </span>
          ) : (
            block.items.map((it, j) => (
                <span key={it.id} className={counts[j] >= it.target_sets ? 'station-ex is-done' : 'station-ex'}>
                  {it.exercise.name}
                </span>
              ))
          )}
        </span>
        <span className="station-status">
          {complete ? (
            <>
              <IconCheck /> Done
            </>
          ) : setsDone > 0 ? (
            `${setsDone} of ${setsTotal} sets`
          ) : null}
        </span>
        <span className="station-chevron">
          <IconDown />
        </span>
      </button>
      {open && (
        <div id={bodyId} className="station-body">
          {kind && <p className="station-note">Do one set of each, back to back, then rest. Repeat for every set.</p>}
          {children}
        </div>
      )}
    </div>
  )
}

type BlockProps = {
  item: WorkoutItem
  label: string
  unit: string
  entries: Record<string, Entry>
  previous: PrevSet[]
  best: Best | undefined
  minRows: number
  onChange: (item: WorkoutItem, n: number, e: Entry) => void
  onAddRow: (currentRows: number) => void
  onRemoveRow: (n: number) => void
  onPR: (text: string) => void
}

function ExerciseBlock({
  item,
  label,
  unit,
  entries,
  previous,
  best,
  minRows,
  onChange,
  onAddRow,
  onRemoveRow,
  onPR,
}: BlockProps) {
  const spec = specOf(item.exercise)
  const { loaded } = spec
  const prevByN = useMemo(() => new Map(previous.map((p) => [p.set_number, p])), [previous])
  const lastPrev = previous.length ? previous[previous.length - 1] : undefined
  const targetAmount = amountFromTarget(spec, item.target_reps)
  const [howTo, setHowTo] = useState(false)

  // How many rows: the plan, anything already logged beyond it, plus rows the user added.
  let maxLogged = 0
  for (const key of Object.keys(entries)) {
    const [weId, n] = key.split(':')
    if (weId === item.id && entries[key].w + entries[key].r !== '') maxLogged = Math.max(maxLogged, Number(n))
  }
  const rows = Math.max(item.target_sets, maxLogged, minRows)
  const numbers = Array.from({ length: rows }, (_, i) => i + 1)

  const entry = (n: number): Entry => entries[ek(item.id, n)] ?? { w: '', r: '' }
  const num = (v: number | null | 'invalid') => (typeof v === 'number' ? v : null)
  const loggedWeight = (n: number) => (loaded ? num(parseWeight(entry(n).w)) : null)
  const loggedAmount = (n: number) => num(parseAmount(spec, entry(n).r))
  const isLogged = (n: number) => (loaded ? loggedWeight(n) : loggedAmount(n)) !== null

  const ghostW = (n: number): string => {
    if (!loaded) return ''
    const p = prevByN.get(n)?.weight ?? (n > 1 ? loggedWeight(n - 1) : null) ?? lastPrev?.weight ?? null
    return formatWeight(p)
  }
  const ghostA = (n: number): string => {
    if (targetAmount !== null) return formatAmount(spec, targetAmount)
    const p = prevByN.get(n) ?? lastPrev
    return formatAmount(spec, p ? amountOf(spec, p) : null)
  }

  const complete = loggedCount(item, entries) >= item.target_sets

  // PRs: today's logged sets against the bests from before today.
  const logged = numbers.filter(isLogged).map((n) => ({ n, weight: loggedWeight(n), amount: loggedAmount(n) }))
  const prs = findPRs(spec, logged, best)
  const prSets = new Set(prs.map((p) => p.setNumber))
  const prKey = prs.map((p) => `${p.kind}:${p.value}`).join('|')
  const seenPRs = useRef<string | null>(null)
  useEffect(() => {
    // Celebrate a PR when it happens, not when the screen opens with one already logged.
    if (seenPRs.current === null) {
      seenPRs.current = prKey
      return
    }
    if (prKey && prKey !== seenPRs.current) {
      const fresh = prs.filter((p) => !seenPRs.current!.split('|').includes(`${p.kind}:${p.value}`))
      if (fresh.length) onPR(`${item.exercise.name}: ${prText(fresh[0], spec, unit, formatWeight)}`)
    }
    seenPRs.current = prKey
  })

  const target = item.target_reps ? `${item.target_sets} × ${item.target_reps}` : `${item.target_sets} sets`
  const prevSummary = previous.length
    ? previous
        .map((p) => describeSet(spec, p, formatWeight))
        .filter(Boolean)
        .join(', ')
    : null
  const aLabel = amountLabel(spec)
  const hasHowTo = !!(item.exercise.cues || item.exercise.video_url)

  const inputRefs = useRef<Record<number, HTMLInputElement | null>>({})

  return (
    <article className={`ex ${complete ? 'ex-done' : ''}`}>
      <div className="ex-head">
        <Link to={`/history/${item.exercise_id}`} className="ex-name">
          {label && <span className="item-label">{label}</span>} {item.exercise.name}
        </Link>
        <span className="ex-target" aria-label={`Target ${target}`}>
          {target}
        </span>
      </div>
      {item.notes && <p className="ex-notes">{item.notes}</p>}
      {/* The exercise's own note says what to log (plates only, 0 for bodyweight), so it shows under the coach's note, not instead of it. */}
      {item.exercise.notes && item.exercise.notes !== item.notes && (
        <p className="ex-notes ex-log-note">{item.exercise.notes}</p>
      )}
      {hasHowTo && (
        <button className="btn-link how-to-toggle" aria-expanded={howTo} onClick={() => setHowTo(!howTo)}>
          {howTo ? 'Hide how-to' : 'How to do it'}
        </button>
      )}
      {hasHowTo && howTo && (
        <div className="how-to">
          {item.exercise.cues && <p className="how-to-cues">{item.exercise.cues}</p>}
          {item.exercise.video_url && (
            <a href={item.exercise.video_url} target="_blank" rel="noreferrer noopener" className="btn btn-small">
              Watch the demo video
            </a>
          )}
        </div>
      )}
      <p className="ex-last">
        {prevSummary ? (
          <>
            Last time, {formatMonthDay(previous[0].workout_date)}: {prevSummary}
          </>
        ) : loaded ? (
          'No history yet. Pick a starting weight.'
        ) : (
          'No history yet.'
        )}
      </p>
      {prs.map((p) => (
        <p key={p.kind} className="ex-pr">
          <span className="pr-badge">PR</span> {prText(p, spec, unit, formatWeight)}
        </p>
      ))}

      <div className={`sets ${loaded ? '' : 'sets-single'}`} role="table" aria-label={`${item.exercise.name} sets`}>
        <div className="sets-head" role="row">
          <span role="columnheader">Set</span>
          {loaded && <span role="columnheader">Weight ({unit})</span>}
          <span role="columnheader">{aLabel}</span>
          <span role="columnheader" className="sr-only">
            Done
          </span>
        </div>
        {numbers.map((n) => {
          const e = entry(n)
          const w = loaded ? parseWeight(e.w) : null
          const a = parseAmount(spec, e.r)
          const done = isLogged(n)
          const gw = ghostW(n)
          const ga = ghostA(n)
          const mainGhost = loaded ? gw : ga
          const mainValue = loaded ? w : a
          const removable = n === rows && n > item.target_sets && n > 1
          const isPR = prSets.has(n)
          const unitWord = aLabel.toLowerCase()
          return (
            <div key={n} role="row" className={`set ${done ? 'set-logged' : ''} ${isPR ? 'set-pr' : ''}`}>
              <span role="cell" className="set-n">
                {n}
                {isPR && <span className="pr-badge pr-badge-small">PR</span>}
              </span>
              {loaded && (
                <span role="cell">
                  <input
                    ref={(el) => {
                      inputRefs.current[n] = el
                    }}
                    className={`num ${w === 'invalid' ? 'num-bad' : ''}`}
                    inputMode="decimal"
                    enterKeyHint="next"
                    autoComplete="off"
                    aria-label={`Set ${n} weight in ${unit}`}
                    placeholder={gw}
                    value={e.w}
                    onChange={(ev) => onChange(item, n, { ...e, w: ev.target.value })}
                  />
                </span>
              )}
              <span role="cell">
                <input
                  ref={(el) => {
                    if (!loaded) inputRefs.current[n] = el
                  }}
                  className={`num ${a === 'invalid' ? 'num-bad' : ''}`}
                  inputMode={spec.measure === 'reps' ? 'numeric' : spec.measure === 'time' ? 'text' : 'decimal'}
                  enterKeyHint="done"
                  autoComplete="off"
                  aria-label={`Set ${n} ${unitWord}`}
                  placeholder={ga}
                  value={e.r}
                  onChange={(ev) =>
                    onChange(item, n, {
                      ...e,
                      r: spec.measure === 'reps' ? ev.target.value.replace(/[^\d]/g, '') : ev.target.value,
                    })
                  }
                />
              </span>
              <span role="cell" className="set-action">
                {removable && !done ? (
                  <button className="icon-btn set-remove" onClick={() => onRemoveRow(n)} aria-label={`Remove set ${n}`}>
                    <IconX />
                  </button>
                ) : (
                  <button
                    className={`check ${done ? 'check-on' : ''}`}
                    aria-pressed={done}
                    aria-label={
                      done
                        ? `Set ${n} logged`
                        : mainGhost
                          ? loaded
                            ? `Log set ${n} at ${gw} ${unit}${ga ? ` for ${ga} ${unitWord}` : ''}`
                            : `Log set ${n}: ${ga} ${unitWord}`
                          : `Log set ${n}`
                    }
                    onClick={() => {
                      if (done) {
                        if (loaded && !e.r && ga) onChange(item, n, { ...e, r: ga })
                        return
                      }
                      if (!mainGhost && mainValue === null) {
                        inputRefs.current[n]?.focus()
                        return
                      }
                      onChange(item, n, { w: loaded ? e.w || gw : '', r: e.r || ga })
                    }}
                  >
                    <IconCheck />
                  </button>
                )}
              </span>
            </div>
          )
        })}
      </div>
      <button className="btn-link add-set" onClick={() => onAddRow(rows)}>
        Add a set
      </button>
    </article>
  )
}
