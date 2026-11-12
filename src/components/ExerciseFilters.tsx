import { useState, type ReactNode } from 'react'
import {
  BODY_PARTS,
  EMPTY_FILTER,
  EQUIPMENT,
  MOVEMENTS,
  isFilterActive,
  type ExerciseFilter,
} from '../lib/exerciseTags'

type Props = {
  value: ExerciseFilter
  onChange: (f: ExerciseFilter) => void
  shown: number
  total: number
  /** Offer "Needs tags" (Exercises page only). */
  showUntagged?: boolean
}

const toggle = (list: string[], key: string) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key])

export default function ExerciseFilters({ value: f, onChange, shown, total, showUntagged }: Props) {
  const moreActive = f.equipment.length > 0 || f.singleSideOnly || f.untaggedOnly
  const [moreOpen, setMoreOpen] = useState(moreActive)
  const set = (patch: Partial<ExerciseFilter>) => onChange({ ...f, ...patch })

  return (
    <div className="filters">
      <label className="field">
        <span className="sr-only">Find an exercise</span>
        <input
          type="search"
          value={f.q}
          onChange={(e) => set({ q: e.target.value })}
          placeholder="Find an exercise"
          autoComplete="off"
        />
      </label>

      <div className="chip-row" role="group" aria-label="Push or pull">
        {MOVEMENTS.map((m) => (
          <Chip key={m.key} on={f.movements.includes(m.key)} onClick={() => set({ movements: toggle(f.movements, m.key) })}>
            {m.label}
          </Chip>
        ))}
        <span className="chip-gap" aria-hidden="true" />
        <Chip on={f.plyoOnly} onClick={() => set({ plyoOnly: !f.plyoOnly })}>
          Plyo
        </Chip>
      </div>

      <div className="chip-row" role="group" aria-label="Body part">
        {BODY_PARTS.map((b) => (
          <Chip key={b.key} on={f.bodyParts.includes(b.key)} onClick={() => set({ bodyParts: toggle(f.bodyParts, b.key) })}>
            {b.label}
          </Chip>
        ))}
      </div>

      {moreOpen && (
        <>
          <div className="chip-row" role="group" aria-label="Equipment">
            {EQUIPMENT.map((q) => (
              <Chip key={q.key} on={f.equipment.includes(q.key)} onClick={() => set({ equipment: toggle(f.equipment, q.key) })}>
                {q.label}
              </Chip>
            ))}
          </div>
          <div className="chip-row">
            <Chip on={f.singleSideOnly} onClick={() => set({ singleSideOnly: !f.singleSideOnly })}>
              Single leg / arm
            </Chip>
            {showUntagged && (
              <Chip on={f.untaggedOnly} onClick={() => set({ untaggedOnly: !f.untaggedOnly })}>
                Needs tags
              </Chip>
            )}
          </div>
        </>
      )}

      <div className="filters-foot">
        <span className="hint" aria-live="polite">
          {isFilterActive(f) ? `${shown} of ${total} exercises` : `${total} exercises`}
        </span>
        <span className="row-tight">
          <button type="button" className="btn-link" onClick={() => setMoreOpen((v) => !v)} aria-expanded={moreOpen}>
            {moreOpen ? 'Fewer filters' : moreActive ? 'More filters (on)' : 'Equipment and more'}
          </button>
          {isFilterActive(f) && (
            <button type="button" className="btn-link" onClick={() => onChange(EMPTY_FILTER)}>
              Clear
            </button>
          )}
        </span>
      </div>
    </div>
  )
}

export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={on ? 'chip chip-on' : 'chip'} aria-pressed={on} onClick={onClick}>
      {children}
    </button>
  )
}
