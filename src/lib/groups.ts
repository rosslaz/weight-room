import type { WorkoutItem } from './data'

// Supersets and tri-sets. Exercises in a workout that share a group_no are done back to back.
// A workout is shown as "blocks", one per station: a lone exercise, or a group. Stations are numbered
// 1, 2, 3… in workout order and exercises inside a group are lettered, so station 3 as a superset is A, B.

export type Block = { key: string; number: string; items: WorkoutItem[] }

/** Groups items into blocks in position order. A group appears where its first exercise is. */
export function toBlocks(items: WorkoutItem[]): Block[] {
  const sorted = [...items].sort((a, b) => a.position - b.position)
  const seen = new Set<number>()
  const out: WorkoutItem[][] = []
  for (const it of sorted) {
    const g = it.group_no ?? null
    if (g === null) out.push([it])
    else if (!seen.has(g)) {
      seen.add(g)
      out.push(sorted.filter((x) => x.group_no === g))
    }
  }
  return out.map((items, i) => ({ key: items.map((x) => x.id).join('+'), number: String(i + 1), items }))
}

export function groupKind(size: number): string {
  if (size === 2) return 'Superset'
  if (size === 3) return 'Tri-set'
  return 'Giant set'
}

/** A lone exercise is labelled with its station number; exercises in a group with A, B, C… */
export function itemLabel(block: Block, index: number): string {
  return block.items.length > 1 ? String.fromCharCode(65 + (index % 26)) : block.number
}

/** The position and group_no every item should have for this block layout. */
export function layoutFor(blocks: WorkoutItem[][]): Map<string, { position: number; group_no: number | null }> {
  const out = new Map<string, { position: number; group_no: number | null }>()
  let pos = 0
  let group = 0
  for (const b of blocks) {
    const g = b.length > 1 ? ++group : null
    for (const it of b) out.set(it.id, { position: pos++, group_no: g })
  }
  return out
}

// ---------- layout edits (pure: take blocks, return new blocks) ----------

type Layout = WorkoutItem[][]

export const joinWithNext = (l: Layout, i: number): Layout =>
  i < 0 || i >= l.length - 1 ? l : [...l.slice(0, i), [...l[i], ...l[i + 1]], ...l.slice(i + 2)]

export const splitBlock = (l: Layout, i: number): Layout => [...l.slice(0, i), ...l[i].map((it) => [it]), ...l.slice(i + 1)]

/** Take one exercise out of its group; it goes right after the group. */
export const takeOut = (l: Layout, i: number, j: number): Layout => {
  const rest = l[i].filter((_, k) => k !== j)
  return [...l.slice(0, i), rest, [l[i][j]], ...l.slice(i + 1)]
}

export const moveBlock = (l: Layout, i: number, dir: -1 | 1): Layout => {
  const t = i + dir
  if (t < 0 || t >= l.length) return l
  const next = [...l]
  ;[next[i], next[t]] = [next[t], next[i]]
  return next
}

export const moveWithinBlock = (l: Layout, i: number, j: number, dir: -1 | 1): Layout => {
  const t = j + dir
  if (t < 0 || t >= l[i].length) return l
  const block = [...l[i]]
  ;[block[j], block[t]] = [block[t], block[j]]
  return [...l.slice(0, i), block, ...l.slice(i + 1)]
}
