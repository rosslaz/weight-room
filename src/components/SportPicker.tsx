import type { Sport } from '../lib/sports'
import { Chip } from './ExerciseFilters'

type Props = {
  sports: Sport[]
  value: string[]
  onChange: (ids: string[]) => void
  /** Show an "Everyone" chip that means no specific sport. */
  allowEveryone?: boolean
}

// Pick one or more sports. With allowEveryone, an empty selection means "Everyone".
export default function SportPicker({ sports, value, onChange, allowEveryone }: Props) {
  return (
    <div className="chip-row" role="group">
      {allowEveryone && (
        <Chip on={value.length === 0} onClick={() => onChange([])}>
          Everyone
        </Chip>
      )}
      {sports.map((s) => (
        <Chip
          key={s.id}
          on={value.includes(s.id)}
          onClick={() => onChange(value.includes(s.id) ? value.filter((x) => x !== s.id) : [...value, s.id])}
        >
          {s.name}
        </Chip>
      ))}
    </div>
  )
}
