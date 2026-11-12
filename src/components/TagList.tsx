import type { Exercise } from '../lib/data'
import { bodyPartLabel, equipmentLabel, movementLabel } from '../lib/exerciseTags'
import { measureLabel, specOf } from '../lib/measures'

// An exercise's tags as small labels. Push/pull leads because it's what coaches balance first.
export default function TagList({ ex, emptyText }: { ex: Exercise; emptyText?: string }) {
  const parts = ex.body_parts ?? []
  const measure = measureLabel(specOf(ex))
  const any = ex.movement || parts.length || ex.equipment || ex.unilateral || ex.plyo || measure
  if (!any) return emptyText ? <span className="tags tags-empty">{emptyText}</span> : null
  return (
    <span className="tags">
      {ex.plyo && <span className="tag-s tag-plyo">Plyo</span>}
      {ex.movement && <span className={`tag-s tag-move tag-${ex.movement}`}>{movementLabel(ex.movement)}</span>}
      {parts.map((b) => (
        <span key={b} className="tag-s">
          {bodyPartLabel(b)}
        </span>
      ))}
      {ex.equipment && <span className="tag-s tag-quiet">{equipmentLabel(ex.equipment)}</span>}
      {ex.unilateral && <span className="tag-s tag-quiet">Single side</span>}
      {measure && <span className="tag-s tag-measure">{measure}</span>}
    </span>
  )
}
