// What an exercise counts each set: reps, time held, or distance covered, with or without a weight.

export type Measure = 'reps' | 'time' | 'distance'
export type Spec = { measure: Measure; loaded: boolean; distanceUnit: 'yd' | 'm' }

export function specOf(ex: { measure?: string | null; loaded?: boolean | null; distance_unit?: string | null } | null | undefined): Spec {
  const m = ex?.measure
  return {
    measure: m === 'time' || m === 'distance' ? m : 'reps',
    loaded: ex?.loaded ?? true,
    distanceUnit: ex?.distance_unit === 'm' ? 'm' : 'yd',
  }
}

/** The choices a coach sees, mapped onto (measure, loaded). */
export const MEASURE_CHOICES = [
  { key: 'weight_reps', label: 'Weight × reps', measure: 'reps', loaded: true },
  { key: 'reps', label: 'Reps only', measure: 'reps', loaded: false },
  { key: 'time', label: 'Time', measure: 'time', loaded: false },
  { key: 'distance', label: 'Distance', measure: 'distance', loaded: false },
] as const

export function choiceOf(spec: { measure: string; loaded: boolean }): (typeof MEASURE_CHOICES)[number]['key'] {
  if (spec.measure === 'time') return 'time'
  if (spec.measure === 'distance') return 'distance'
  return spec.loaded ? 'weight_reps' : 'reps'
}

/** Short label for the exercise list, or '' for plain weight × reps. */
export function measureLabel(spec: Spec): string {
  if (spec.measure === 'reps') return spec.loaded ? '' : 'Reps only'
  const base = spec.measure === 'time' ? 'Time' : `Distance (${spec.distanceUnit})`
  return spec.loaded ? `${base} + weight` : base
}

export type AmountField = 'reps' | 'seconds' | 'distance'
export const amountField = (spec: Spec): AmountField =>
  spec.measure === 'time' ? 'seconds' : spec.measure === 'distance' ? 'distance' : 'reps'

export function amountLabel(spec: Spec): string {
  if (spec.measure === 'time') return 'Seconds'
  if (spec.measure === 'distance') return spec.distanceUnit === 'm' ? 'Meters' : 'Yards'
  return 'Reps'
}

export type Amounts = { reps?: number | null; seconds?: number | null; distance?: number | null }

export function amountOf(spec: Spec, log: Amounts): number | null {
  const v = log[amountField(spec)]
  return v === undefined ? null : v
}

/** What someone typed in the amount box. Time accepts 90 or 1:30. */
export function parseAmount(spec: Spec, s: string): number | null | 'invalid' {
  const t = s.trim()
  if (!t) return null
  if (spec.measure === 'time') {
    const mm = t.match(/^(\d{1,3}):([0-5]\d)$/)
    const n = mm ? Number(mm[1]) * 60 + Number(mm[2]) : /^\d+$/.test(t) ? Number(t) : NaN
    return Number.isFinite(n) && n <= 36000 ? n : 'invalid'
  }
  if (spec.measure === 'distance') {
    const n = Number(t.replace(',', '.'))
    return Number.isFinite(n) && n >= 0 && n <= 100000 ? Math.round(n * 100) / 100 : 'invalid'
  }
  if (!/^\d+$/.test(t)) return 'invalid'
  const n = Number(t)
  return n > 1000 ? 'invalid' : n
}

export function formatSeconds(n: number): string {
  if (n < 60) return String(n)
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`
}

/** For an input box or a placeholder. */
export function formatAmount(spec: Spec, n: number | null | undefined): string {
  if (n === null || n === undefined) return ''
  if (spec.measure === 'time') return formatSeconds(n)
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2)))
}

/** For sentences: "8 reps", "45 sec", "1:30", "40 yd". */
export function amountText(spec: Spec, n: number): string {
  if (spec.measure === 'time') return n < 60 ? `${n} sec` : formatSeconds(n)
  if (spec.measure === 'distance') return `${formatAmount(spec, n)} ${spec.distanceUnit}`
  return `${n} ${n === 1 ? 'rep' : 'reps'}`
}

/** The coach's target ("30 sec", "0:45", "40 yd", "8 each") as an amount, if it's a plain one. */
export function amountFromTarget(spec: Spec, target: string | null | undefined): number | null {
  const t = (target ?? '').trim().toLowerCase()
  if (!t) return null
  if (spec.measure === 'time') {
    const mmss = t.match(/^(\d{1,3}):([0-5]\d)\b/)
    if (mmss) return Number(mmss[1]) * 60 + Number(mmss[2])
    const sec = t.match(/^(\d+)\s*(s|sec|secs|seconds?)?\b/)
    if (sec && !/^\d+\s*m(in|ins|inutes?)?\b/.test(t)) return Number(sec[1])
    const min = t.match(/^(\d+)\s*(m|min|mins|minutes?)\b/)
    return min ? Number(min[1]) * 60 : null
  }
  if (spec.measure === 'distance') {
    const d = t.match(/^(\d+(?:\.\d+)?)/)
    return d ? Number(d[1]) : null
  }
  return /^\d+$/.test(t) ? Number(t) : null
}

/** One set for "Last time" and history: "135 × 5", "8 reps", "0:45", "70 × 30 m". */
export function describeSet(spec: Spec, log: Amounts & { weight?: number | null }, formatWeight: (n: number | null) => string): string {
  const a = amountOf(spec, log)
  const w = log.weight ?? null
  if (spec.measure === 'reps') {
    if (spec.loaded || w !== null) return `${formatWeight(w)}${a !== null ? ` × ${a}` : ''}`
    return a !== null ? amountText(spec, a) : ''
  }
  const amount = a !== null ? amountText(spec, a) : ''
  if (w !== null && w > 0) return amount ? `${formatWeight(w)} × ${amount}` : formatWeight(w)
  return amount
}
