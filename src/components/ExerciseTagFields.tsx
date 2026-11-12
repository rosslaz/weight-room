import { BODY_PARTS, EQUIPMENT, MOVEMENTS, type ExerciseTags } from '../lib/exerciseTags'
import { MEASURE_CHOICES, choiceOf } from '../lib/measures'
import { Chip } from './ExerciseFilters'

// Edit an exercise's tags, what it measures, and the how-to athletes see.
// Single-choice tag groups clear when you tap the selected chip again.
export default function ExerciseTagFields({
  value: t,
  onChange,
  name,
}: {
  value: ExerciseTags
  onChange: (t: ExerciseTags) => void
  /** The exercise name, for the "find a video" search. */
  name?: string
}) {
  const set = (patch: Partial<ExerciseTags>) => onChange({ ...t, ...patch })
  const choice = choiceOf(t)
  const repsPlaceholder =
    t.measure === 'time' ? '30 sec, 0:45' : t.measure === 'distance' ? `40 ${t.distance_unit}` : '8, 8 each'
  const search = (name ?? '').trim()

  return (
    <div className="tag-fields">
      <div className="field">
        <span className="field-label">Athletes log</span>
        <div className="chip-row" role="radiogroup" aria-label="Athletes log">
          {MEASURE_CHOICES.map((m) => (
            <Chip
              key={m.key}
              on={choice === m.key}
              onClick={() =>
                set({
                  measure: m.measure,
                  // Time and distance keep "with weight" if it was on; the reps choices set it.
                  loaded: m.measure === 'reps' ? m.loaded : choice === 'time' || choice === 'distance' ? t.loaded : false,
                })
              }
            >
              {m.label}
            </Chip>
          ))}
        </div>
        {(t.measure === 'time' || t.measure === 'distance') && (
          <div className="chip-row measure-extra">
            <Chip on={t.loaded} onClick={() => set({ loaded: !t.loaded })}>
              Plus weight
            </Chip>
            {t.measure === 'distance' &&
              (['yd', 'm'] as const).map((u) => (
                <Chip key={u} on={t.distance_unit === u} onClick={() => set({ distance_unit: u })}>
                  {u === 'yd' ? 'Yards' : 'Meters'}
                </Chip>
              ))}
          </div>
        )}
        <span className="hint">
          {choice === 'weight_reps'
            ? 'Weight and reps for each set.'
            : choice === 'reps'
              ? 'Just reps, for bodyweight moves like pull-ups or push-ups.'
              : choice === 'time'
                ? `Seconds held${t.loaded ? ', plus the weight' : ''}, for planks, wall sits and the like.`
                : `How far${t.loaded ? ', plus the weight' : ''}, for carries, sled pushes and the like.`}
        </span>
      </div>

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
        <Chip on={t.plyo} onClick={() => set({ plyo: !t.plyo })}>
          Plyo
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
            placeholder={repsPlaceholder}
          />
        </label>
      </div>

      <div className="how-to-fields stack">
        <span className="field-label">How-to for athletes</span>
        <span className="hint">Shown when an athlete taps “How to do it” on the workout screen.</span>
        <label className="field">
          <span className="field-label field-label-sub">Coaching cues</span>
          <textarea
            rows={3}
            maxLength={600}
            value={t.cues ?? ''}
            onChange={(e) => set({ cues: e.target.value || null })}
            placeholder={'Chest up, brace before you descend.\nKnees track over toes.\nDrive through the whole foot.'}
          />
        </label>
        <label className="field">
          <span className="field-label field-label-sub">Demo video link</span>
          <input
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={t.video_url ?? ''}
            onChange={(e) => set({ video_url: e.target.value || null })}
            placeholder="https://www.youtube.com/watch?v=…"
          />
        </label>
        {search && (
          <a
            className="btn-link find-video"
            href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${search} exercise how to`)}`}
            target="_blank"
            rel="noreferrer noopener"
          >
            Find a video on YouTube
          </a>
        )}
      </div>
    </div>
  )
}
