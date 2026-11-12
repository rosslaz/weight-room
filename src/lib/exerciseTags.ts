import type { Exercise } from './data'
import { measureLabel, specOf } from './measures'

// Exercise tags: what the admin filters by when building a workout.
// Keys match the check constraints on public.exercises.

export const MOVEMENTS = [
  { key: 'push', label: 'Push' },
  { key: 'pull', label: 'Pull' },
  { key: 'other', label: 'Neither' },
] as const

export const BODY_PARTS = [
  { key: 'legs', label: 'Legs' },
  { key: 'arms', label: 'Arms' },
  { key: 'back', label: 'Back' },
  { key: 'chest', label: 'Chest' },
  { key: 'shoulders', label: 'Shoulders' },
  { key: 'core', label: 'Core' },
  { key: 'full_body', label: 'Full body' },
] as const

export const EQUIPMENT = [
  { key: 'barbell', label: 'Barbell' },
  { key: 'dumbbell', label: 'Dumbbells' },
  { key: 'kettlebell', label: 'Kettlebell' },
  { key: 'machine', label: 'Machine' },
  { key: 'cable', label: 'Cable' },
  { key: 'bodyweight', label: 'Bodyweight' },
  { key: 'band', label: 'Band' },
  { key: 'med_ball', label: 'Med ball' },
  { key: 'sled', label: 'Sled' },
  { key: 'landmine', label: 'Landmine' },
  { key: 'other', label: 'Other' },
] as const

export type Movement = (typeof MOVEMENTS)[number]['key']
export type BodyPart = (typeof BODY_PARTS)[number]['key']
export type Equipment = (typeof EQUIPMENT)[number]['key']

const label = (list: readonly { key: string; label: string }[], key: string | null | undefined) =>
  list.find((x) => x.key === key)?.label ?? ''

export const movementLabel = (k: string | null | undefined) => label(MOVEMENTS, k)
export const bodyPartLabel = (k: string) => label(BODY_PARTS, k)
export const equipmentLabel = (k: string | null | undefined) => label(EQUIPMENT, k)

/** The fields an admin edits besides name and notes: tags, what it measures, and the how-to. */
export type ExerciseTags = {
  movement: string | null
  body_parts: string[]
  equipment: string | null
  unilateral: boolean
  plyo: boolean
  default_sets: number | null
  default_reps: string | null
  measure: string
  loaded: boolean
  distance_unit: string
  video_url: string | null
  cues: string | null
}

export const EMPTY_TAGS: ExerciseTags = {
  movement: null,
  body_parts: [],
  equipment: null,
  unilateral: false,
  plyo: false,
  default_sets: null,
  default_reps: null,
  measure: 'reps',
  loaded: true,
  distance_unit: 'yd',
  video_url: null,
  cues: null,
}

export function tagsOf(ex: Exercise): ExerciseTags {
  return {
    movement: ex.movement ?? null,
    body_parts: ex.body_parts ?? [],
    equipment: ex.equipment ?? null,
    unilateral: !!ex.unilateral,
    plyo: !!ex.plyo,
    default_sets: ex.default_sets ?? null,
    default_reps: ex.default_reps ?? null,
    measure: ex.measure ?? 'reps',
    loaded: ex.loaded ?? true,
    distance_unit: ex.distance_unit ?? 'yd',
    video_url: ex.video_url ?? null,
    cues: ex.cues ?? null,
  }
}

/** Tidy the how-to before saving: a link without https:// gets it; blanks become empty. */
export function cleanTags(t: ExerciseTags): ExerciseTags {
  const url = (t.video_url ?? '').trim().replace(/\s+/g, '')
  const cues = (t.cues ?? '').trim()
  return {
    ...t,
    video_url: url ? (/^https?:\/\//i.test(url) ? url : `https://${url}`) : null,
    cues: cues || null,
  }
}

export function isUntagged(ex: Exercise): boolean {
  return !ex.movement && !(ex.body_parts?.length) && !ex.equipment
}

/** Short tag list for display, e.g. ["Push", "Legs", "Barbell", "Single side"]. */
export function tagLabels(ex: Exercise): string[] {
  const out: string[] = []
  if (ex.movement) out.push(movementLabel(ex.movement))
  for (const b of ex.body_parts ?? []) out.push(bodyPartLabel(b))
  if (ex.equipment) out.push(equipmentLabel(ex.equipment))
  if (ex.unilateral) out.push('Single side')
  if (ex.plyo) out.push('Plyo')
  const m = measureLabel(specOf(ex))
  if (m) out.push(m)
  return out
}

// ---------- filtering ----------

export type ExerciseFilter = {
  q: string
  movements: string[]
  bodyParts: string[]
  equipment: string[]
  singleSideOnly: boolean
  plyoOnly: boolean
  untaggedOnly: boolean
}

export const EMPTY_FILTER: ExerciseFilter = {
  q: '',
  movements: [],
  bodyParts: [],
  equipment: [],
  singleSideOnly: false,
  plyoOnly: false,
  untaggedOnly: false,
}

export function isFilterActive(f: ExerciseFilter): boolean {
  return (
    !!f.q.trim() ||
    f.movements.length > 0 ||
    f.bodyParts.length > 0 ||
    f.equipment.length > 0 ||
    f.singleSideOnly ||
    f.plyoOnly ||
    f.untaggedOnly
  )
}

/** Within a group, any selected value matches; across groups, all must match. */
export function matchesFilter(ex: Exercise, f: ExerciseFilter): boolean {
  const q = f.q.trim().toLowerCase()
  if (q && !ex.name.toLowerCase().includes(q) && !(ex.notes ?? '').toLowerCase().includes(q)) return false
  if (f.movements.length && !f.movements.includes(ex.movement ?? '')) return false
  if (f.bodyParts.length && !(ex.body_parts ?? []).some((b) => f.bodyParts.includes(b))) return false
  if (f.equipment.length && !f.equipment.includes(ex.equipment ?? '')) return false
  if (f.singleSideOnly && !ex.unilateral) return false
  if (f.plyoOnly && !ex.plyo) return false
  if (f.untaggedOnly && !isUntagged(ex)) return false
  return true
}

/** Counts for a workout's balance line: push vs pull, and how many exercises hit each body part. */
export function balance(exercises: Exercise[]) {
  const movement = { push: 0, pull: 0 }
  const parts = new Map<string, number>()
  for (const ex of exercises) {
    if (ex.movement === 'push') movement.push++
    if (ex.movement === 'pull') movement.pull++
    for (const b of ex.body_parts ?? []) parts.set(b, (parts.get(b) ?? 0) + 1)
  }
  const bodyParts = BODY_PARTS.filter((b) => parts.has(b.key)).map((b) => ({ ...b, count: parts.get(b.key)! }))
  return { movement, bodyParts }
}
