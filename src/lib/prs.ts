import { amountText, type Spec } from './measures'

/** An athlete's bests on an exercise before some date (from the my_bests RPC). */
export type Best = {
  exercise_id: string
  best_weight: number | null
  best_e1rm: number | null
  best_reps: number | null
  best_seconds: number | null
  best_distance: number | null
}

export type PRKind = 'heaviest' | 'e1rm' | 'reps' | 'time' | 'distance'
export type PR = { setNumber: number; kind: PRKind; value: number; was: number; weight: number | null; amount: number | null }
export type LoggedSet = { n: number; weight: number | null; amount: number | null }

const round1 = (n: number) => Math.round(n * 10) / 10

/** Estimated one-rep max (Epley) from sets of 2–12 reps; a single counts as itself. Same rule as the database. */
export function e1rm(weight: number | null, reps: number | null): number | null {
  if (weight === null || reps === null || weight <= 0) return null
  if (reps === 1) return weight
  if (reps >= 2 && reps <= 12) return round1(weight * (1 + reps / 30))
  return null
}

function topSet(sets: LoggedSet[], value: (s: LoggedSet) => number | null) {
  let best: { s: LoggedSet; v: number } | null = null
  for (const s of sets) {
    const v = value(s)
    if (v !== null && (best === null || v > best.v)) best = { s, v }
  }
  return best
}

/**
 * Which of today's sets beat the athlete's previous best. Nothing counts on the first session (everything
 * would be a PR), and only the first set to reach the day's top mark is flagged.
 */
export function findPRs(spec: Spec, sets: LoggedSet[], before: Best | undefined): PR[] {
  if (!before || !sets.length) return []
  const out: PR[] = []
  const add = (kind: PRKind, top: { s: LoggedSet; v: number } | null, was: number | null) => {
    if (top && was !== null && top.v > was)
      out.push({ setNumber: top.s.n, kind, value: top.v, was, weight: top.s.weight, amount: top.s.amount })
  }
  if (spec.loaded) {
    add('heaviest', topSet(sets, (s) => s.weight), before.best_weight)
    if (spec.measure === 'reps') {
      const est = topSet(sets, (s) => e1rm(s.weight, s.amount))
      // Don't repeat a heaviest-weight PR on the same set as an estimated-max PR.
      if (!out.some((p) => p.setNumber === est?.s.n)) add('e1rm', est, before.best_e1rm)
    }
    return out
  }
  if (spec.measure === 'reps') add('reps', topSet(sets, (s) => s.amount), before.best_reps)
  if (spec.measure === 'time') add('time', topSet(sets, (s) => s.amount), before.best_seconds)
  if (spec.measure === 'distance') add('distance', topSet(sets, (s) => s.amount), before.best_distance)
  return out
}

/** "Heaviest ever: 225 lb (was 215)". */
export function prText(pr: PR, spec: Spec, unit: string, fw: (n: number | null) => string): string {
  switch (pr.kind) {
    case 'heaviest':
      return `Heaviest ever: ${fw(pr.value)} ${unit} (was ${fw(pr.was)})`
    case 'e1rm':
      // Estimates read better as whole numbers.
      return `Best estimated max: ${Math.round(pr.value)} ${unit} from ${fw(pr.weight)} × ${pr.amount} (was ${Math.round(pr.was)})`
    case 'reps':
      return `Most reps: ${pr.value} (was ${pr.was})`
    case 'time':
      return `Longest: ${amountText(spec, pr.value)} (was ${amountText(spec, pr.was)})`
    case 'distance':
      return `Farthest: ${amountText(spec, pr.value)} (was ${amountText(spec, pr.was)})`
  }
}

/** Fold a session's sets into running bests (for walking history oldest to newest). */
export function addToBests(b: Best, spec: Spec, sets: LoggedSet[]): Best {
  const max = (a: number | null, v: number | null) => (v === null ? a : a === null ? v : Math.max(a, v))
  const next = { ...b }
  for (const s of sets) {
    next.best_weight = max(next.best_weight, s.weight)
    if (spec.measure === 'reps') {
      next.best_e1rm = max(next.best_e1rm, e1rm(s.weight, s.amount))
      next.best_reps = max(next.best_reps, s.amount)
    }
    if (spec.measure === 'time') next.best_seconds = max(next.best_seconds, s.amount)
    if (spec.measure === 'distance') next.best_distance = max(next.best_distance, s.amount)
  }
  return next
}

export const emptyBest = (exercise_id: string): Best => ({
  exercise_id,
  best_weight: null,
  best_e1rm: null,
  best_reps: null,
  best_seconds: null,
  best_distance: null,
})
