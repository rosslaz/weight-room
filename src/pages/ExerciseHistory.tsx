import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useUser } from '../lib/auth'
import { formatWeight } from '../lib/data'
import { formatShort, todayISO } from '../lib/dates'
import { readJSON, writeJSON } from '../lib/offline'
import { supabase } from '../lib/supabase'
import { amountOf, amountText, describeSet, specOf, type Spec } from '../lib/measures'
import { addToBests, e1rm, emptyBest, findPRs, type Best, type PRKind } from '../lib/prs'
import { IconChevronLeft } from '../components/Icons'

type Log = {
  workout_date: string
  set_number: number
  weight: number | null
  reps: number | null
  seconds?: number | null
  distance?: number | null
}
type ExInfo = { name: string; measure?: string; loaded?: boolean; distance_unit?: string }
type Cached = { ex: ExInfo; logs: Log[] }
type Session = { date: string; sets: Log[]; prs: Map<number, PRKind[]> }
type Record_ = { label: string; value: string; detail: string; date: string }

const PR_NAMES: Record<PRKind, string> = {
  heaviest: 'heaviest',
  e1rm: 'best estimated max',
  reps: 'most reps',
  time: 'longest',
  distance: 'farthest',
}

export default function ExerciseHistory() {
  const { exerciseId = '' } = useParams()
  const navigate = useNavigate()
  const { userId, profile } = useUser()
  const unit = profile?.unit ?? 'lb'
  const cacheKey = `wr:${userId}:exhist2:${exerciseId}`
  const [data, setData] = useState<Cached | null>(() => readJSON<Cached | null>(cacheKey, null))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    Promise.all([
      supabase.from('exercises').select('name, measure, loaded, distance_unit').eq('id', exerciseId).maybeSingle(),
      supabase
        .from('set_logs')
        .select('workout_date, set_number, weight, reps, seconds, distance')
        .eq('user_id', userId)
        .eq('exercise_id', exerciseId)
        .order('workout_date', { ascending: false })
        .order('set_number')
        .limit(1000),
    ]).then(([ex, logs]) => {
      if (!alive) return
      if (ex.error || logs.error) {
        if (!readJSON(cacheKey, null)) setError("You're offline and this history hasn't been saved on this phone yet.")
        return
      }
      const next = { ex: ex.data ?? { name: 'Exercise' }, logs: logs.data ?? [] }
      setData(next)
      writeJSON(cacheKey, next)
    })
    return () => {
      alive = false
    }
  }, [cacheKey, exerciseId, userId])

  const spec = specOf(data?.ex)
  const sessions = buildSessions(data?.logs ?? [], spec, exerciseId)
  const records = bestsWithDates(sessions, spec, unit)
  const today = todayISO()

  return (
    <div className="page">
      <button className="btn-link back" onClick={() => (history.length > 1 ? navigate(-1) : navigate('/history'))}>
        <IconChevronLeft /> Back
      </button>
      <header className="page-head">
        <h1 className="page-title">{data?.ex.name ?? ' '}</h1>
        {sessions.length > 0 && (
          <p className="muted">
            {sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}
          </p>
        )}
      </header>

      {error && <p className="banner">{error}</p>}
      {!data && !error && <div className="loading-lines" aria-busy="true" aria-label="Loading" />}
      {data && sessions.length === 0 && (
        <div className="empty">
          <p className="empty-title">You haven't logged this exercise yet.</p>
        </div>
      )}

      {records.length > 0 && (
        <section className="bests" aria-label="Your bests">
          {records.map((r) => (
            <div key={r.label} className="best">
              <span className="best-label">{r.label}</span>
              <span className="best-value">{r.value}</span>
              <span className="best-detail">
                {r.detail ? `${r.detail}, ` : ''}
                {formatShort(r.date)}
              </span>
            </div>
          ))}
        </section>
      )}

      <ol className="sessions">
        {sessions.map((s) => (
          <li key={s.date} className="session">
            <Link to={s.date === today ? '/' : `/day/${s.date}`} className="session-date">
              {formatShort(s.date)}
            </Link>
            <ul className="session-sets">
              {s.sets.map((l) => {
                const kinds = s.prs.get(l.set_number)
                return (
                  <li key={l.set_number} className={kinds ? 'is-top is-pr' : ''}>
                    <span className="figure">{describeSet(spec, l, formatWeight)}</span>
                    {kinds && (
                      <span className="pr-badge pr-badge-small" title={kinds.map((k) => PR_NAMES[k]).join(', ')}>
                        PR
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
      </ol>
      {sessions.some((s) => s.prs.size) && (
        <p className="hint">PR marks a set that beat everything you'd logged before it.</p>
      )}
    </div>
  )
}

/** Newest first, each with the sets that were PRs when they happened. */
function buildSessions(logs: Log[], spec: Spec, exerciseId: string): Session[] {
  const byDate = new Map<string, Log[]>()
  for (const l of logs) byDate.set(l.workout_date, [...(byDate.get(l.workout_date) ?? []), l])
  const dates = [...byDate.keys()].sort()
  let running: Best | undefined
  const out: Session[] = []
  for (const date of dates) {
    const sets = byDate.get(date)!.sort((a, b) => a.set_number - b.set_number)
    const logged = sets.map((l) => ({ n: l.set_number, weight: l.weight, amount: amountOf(spec, l) }))
    const prs = new Map<number, PRKind[]>()
    for (const p of findPRs(spec, logged, running)) prs.set(p.setNumber, [...(prs.get(p.setNumber) ?? []), p.kind])
    running = addToBests(running ?? emptyBest(exerciseId), spec, logged)
    out.push({ date, sets, prs })
  }
  return out.reverse()
}

/** The athlete's records on this exercise, with the day each was set. */
function bestsWithDates(sessions: Session[], spec: Spec, unit: string): Record_[] {
  type Hit = { v: number; log: Log; date: string }
  let heaviest: Hit | null = null
  let est: Hit | null = null
  let amount: Hit | null = null
  // Oldest first, so ties keep the first time it was reached.
  for (const s of [...sessions].reverse()) {
    for (const l of s.sets) {
      if (l.weight !== null && l.weight > 0 && (!heaviest || l.weight > heaviest.v)) heaviest = { v: l.weight, log: l, date: s.date }
      const e = spec.measure === 'reps' ? e1rm(l.weight, l.reps) : null
      if (e !== null && (!est || e > est.v)) est = { v: e, log: l, date: s.date }
      const a = amountOf(spec, l)
      if (a !== null && (!amount || a > amount.v)) amount = { v: a, log: l, date: s.date }
    }
  }
  const out: Record_[] = []
  if (spec.loaded && heaviest) {
    out.push({
      label: 'Heaviest',
      value: `${formatWeight(heaviest.v)} ${unit}`,
      detail: describeSet(spec, heaviest.log, formatWeight),
      date: heaviest.date,
    })
  }
  if (spec.loaded && spec.measure === 'reps' && est && heaviest && est.v !== heaviest.v) {
    out.push({
      label: 'Estimated max',
      value: `${Math.round(est.v)} ${unit}`,
      detail: `from ${describeSet(spec, est.log, formatWeight)}`,
      date: est.date,
    })
  }
  if (!spec.loaded && amount) {
    const label = spec.measure === 'time' ? 'Longest' : spec.measure === 'distance' ? 'Farthest' : 'Most reps'
    out.push({ label, value: amountText(spec, amount.v), detail: '', date: amount.date })
  }
  return out
}
