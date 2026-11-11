import { BODY_PARTS, EQUIPMENT, MOVEMENTS, type ExerciseTags } from '../lib/exerciseTags'
import { Chip } from './ExerciseFilters'

// Edit an exercise's tags. Single-choice groups clear when you tap the selected chip again.
export default function ExerciseTagFields({ value: t, onChange }: { value: ExerciseTags; onChange: (t: ExerciseTags) => void }) {
  const set = (patch: Partial<ExerciseTags>) => onChange({ ...t, ...patch })

  return (
    <div className="tag-fields">
      <div className="field">
        <span className="field-label">Push or pull</span>
        <div className="chip-row">
          {MOVEMENTS.map((m) => (
            <Chip key={m.key} on={t.movement === m.key} onClick={() => set({ movement: t.movement === m.key ? null : m.key })}>
              {m.label}
            </Chip>
          ))}
        </div>
      </div>

      <div className="field">
        <span className="field-label">Body part (pick all that apply)</span>
        <div className="chip-row">
          {BODY_PARTS.map((b) => (
            <Chip
              key={b.key}
              on={t.body_parts.includes(b.key)}
              onClick={() =>
                set({
                  body_parts: t.body_parts.includes(b.key)
                    ? t.body_parts.filter((x) => x !== b.key)
                    : BODY_PARTS.map((x) => x.key).filter((k) => k === b.key || t.body_parts.includes(k)),
                })
              }
            >
              {b.label}
            </Chip>
          ))}
        </div>
      </div>

      <div className="field">
        <span className="field-label">Equipment</span>
        <div className="chip-row">
          {EQUIPMENT.map((q) => (
            <Chip key={q.key} on={t.equipment === q.key} onClick={() => set({ equipment: t.equipment === q.key ? null : q.key })}>
              {q.label}
            </Chip>
          ))}
        </div>
      </div>

      <div className="chip-row">
        <Chip on={t.unilateral} onClick={() => set({ unilateral: !t.unilateral })}>
          Single leg / arm
        </Chip>
      </div>

      <div className="grid-2">
        <label className="field">
          <span className="field-label">Default sets</span>
          <input
            inputMode="numeric"
            value={t.default_sets ?? ''}
            onChange={(e) => {
              const n = e.target.value.replace(/\D/g, '')
              set({ default_sets: n ? Math.min(20, Math.max(1, Number(n))) : null })
            }}
            placeholder="3"
          />
        </label>
        <label className="field">
          <span className="field-label">Default reps</span>
          <input
            value={t.default_reps ?? ''}
            onChange={(e) => set({ default_reps: e.target.value.slice(0, 40) || null })}
            placeholder="8, 8 each, 30 sec"
          />
        </label>
      </div>
    </div>
  )
}
