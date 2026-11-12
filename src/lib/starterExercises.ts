import type { ExerciseTags } from './exerciseTags'

// Common strength and injury-prevention exercises for a soccer weight room, pre-tagged.
// The admin picks which to add from the Exercises screen; nothing is added automatically.
export type StarterExercise = Omit<ExerciseTags, 'default_sets' | 'default_reps'> & {
  name: string
  default_sets: number
  default_reps: string
}

type How = Partial<Pick<ExerciseTags, 'measure' | 'loaded' | 'distance_unit'>>
const BODYWEIGHT: How = { loaded: false }
const HOLD: How = { measure: 'time', loaded: false }
const CARRY: How = { measure: 'distance', loaded: true, distance_unit: 'm' }

const ex = (
  name: string,
  movement: StarterExercise['movement'],
  body_parts: string[],
  equipment: string,
  default_sets: number,
  default_reps: string,
  unilateral = false,
  how: How = {},
): StarterExercise => ({
  name,
  movement,
  body_parts,
  equipment,
  unilateral,
  default_sets,
  default_reps,
  measure: 'reps',
  loaded: true,
  distance_unit: 'yd',
  video_url: null,
  cues: null,
  ...how,
})

export const STARTER_EXERCISES: StarterExercise[] = [
  // Legs: squat and lunge patterns
  ex('Back squat', 'push', ['legs'], 'barbell', 3, '5'),
  ex('Front squat', 'push', ['legs'], 'barbell', 3, '5'),
  ex('Goblet squat', 'push', ['legs'], 'kettlebell', 3, '8'),
  ex('Bulgarian split squat', 'push', ['legs'], 'dumbbell', 3, '8 each', true),
  ex('Reverse lunge', 'push', ['legs'], 'dumbbell', 3, '8 each', true),
  ex('Walking lunge', 'push', ['legs'], 'dumbbell', 3, '10 each', true),
  ex('Lateral lunge', 'push', ['legs'], 'dumbbell', 3, '8 each', true),
  ex('Step-up', 'push', ['legs'], 'dumbbell', 3, '8 each', true),
  ex('Hip thrust', 'push', ['legs'], 'barbell', 3, '10'),
  ex('Single-leg glute bridge', 'push', ['legs'], 'bodyweight', 3, '12 each', true, BODYWEIGHT),
  ex('Single-leg calf raise', 'push', ['legs'], 'bodyweight', 3, '15 each', true, BODYWEIGHT),
  ex('Box jump', 'push', ['legs'], 'bodyweight', 3, '5', false, BODYWEIGHT),
  // Legs: hinge and hamstrings
  ex('Trap bar deadlift', 'pull', ['legs', 'back'], 'barbell', 3, '5'),
  ex('Romanian deadlift', 'pull', ['legs', 'back'], 'barbell', 3, '8'),
  ex('Single-leg Romanian deadlift', 'pull', ['legs'], 'dumbbell', 3, '8 each', true),
  ex('Nordic hamstring curl', 'pull', ['legs'], 'bodyweight', 3, '5', false, BODYWEIGHT),
  ex('Hamstring curl', 'pull', ['legs'], 'machine', 3, '10'),
  ex('Copenhagen plank', 'other', ['legs', 'core'], 'bodyweight', 3, '20 sec each', true, HOLD),
  // Power
  ex('Hang power clean', 'pull', ['full_body'], 'barbell', 4, '3'),
  ex('Kettlebell swing', 'pull', ['full_body'], 'kettlebell', 3, '12'),
  ex('Med-ball rotational throw', 'other', ['core', 'full_body'], 'med_ball', 3, '6 each', true),
  // Upper body push
  ex('Bench press', 'push', ['chest', 'arms'], 'barbell', 3, '6'),
  ex('Dumbbell bench press', 'push', ['chest', 'arms'], 'dumbbell', 3, '8'),
  ex('Push-up', 'push', ['chest', 'arms'], 'bodyweight', 3, '12', false, BODYWEIGHT),
  ex('Overhead press', 'push', ['shoulders', 'arms'], 'barbell', 3, '6'),
  ex('Half-kneeling dumbbell press', 'push', ['shoulders'], 'dumbbell', 3, '8 each', true),
  ex('Triceps pushdown', 'push', ['arms'], 'cable', 3, '12'),
  // Upper body pull
  ex('Pull-up', 'pull', ['back', 'arms'], 'bodyweight', 3, '6', false, BODYWEIGHT),
  ex('Lat pulldown', 'pull', ['back', 'arms'], 'cable', 3, '10'),
  ex('Inverted row', 'pull', ['back'], 'bodyweight', 3, '10', false, BODYWEIGHT),
  ex('Single-arm dumbbell row', 'pull', ['back', 'arms'], 'dumbbell', 3, '10 each', true),
  ex('Seated cable row', 'pull', ['back'], 'cable', 3, '10'),
  ex('Face pull', 'pull', ['shoulders', 'back'], 'cable', 3, '15'),
  ex('Biceps curl', 'pull', ['arms'], 'dumbbell', 3, '12'),
  // Core
  ex('Plank', 'other', ['core'], 'bodyweight', 3, '30 sec', false, HOLD),
  ex('Side plank', 'other', ['core'], 'bodyweight', 3, '30 sec each', true, HOLD),
  ex('Dead bug', 'other', ['core'], 'bodyweight', 3, '10 each', false, BODYWEIGHT),
  ex('Pallof press', 'other', ['core'], 'band', 3, '10 each', true, BODYWEIGHT),
  ex('Hanging knee raise', 'other', ['core'], 'bodyweight', 3, '10', false, BODYWEIGHT),
  ex("Farmer's carry", 'other', ['full_body', 'core'], 'dumbbell', 3, '30 m', false, CARRY),
  ex('Suitcase carry', 'other', ['core'], 'kettlebell', 3, '30 m each', true, CARRY),
]
