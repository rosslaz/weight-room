import type { ExerciseTags } from './exerciseTags'

// Common strength and injury-prevention exercises for the weight room, pre-tagged.
// Sled and landmine exercises carry coaching cues and a note on what weight to log.
// The admin picks which to add from the Exercises screen; nothing is added automatically.
export type StarterExercise = Omit<ExerciseTags, 'default_sets' | 'default_reps'> & {
  name: string
  default_sets: number
  default_reps: string
  notes?: string | null
}

type How = Partial<Pick<ExerciseTags, 'measure' | 'loaded' | 'distance_unit' | 'cues' | 'plyo'>> & {
  notes?: string | null
}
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
  plyo: false,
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
  ex('Box jump', 'push', ['legs'], 'bodyweight', 3, '5', false, { ...BODYWEIGHT, plyo: true }),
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
  ex('Med-ball rotational throw', 'other', ['core', 'full_body'], 'med_ball', 3, '6 each', true, { plyo: true }),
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
  // Sled
  ex('Sled push', 'push', ['legs', 'full_body'], 'sled', 4, '20 yd', false, {
    measure: 'distance',
    distance_unit: 'yd',
    notes: 'Log the plates on the sled.',
    cues: 'Hands high on the poles, arms long.\nLean in at about 45°, back flat.\nShort, fast, powerful steps through the balls of your feet.',
  }),
  ex('Sled pull', 'pull', ['legs', 'full_body'], 'sled', 4, '20 yd', false, {
    measure: 'distance',
    distance_unit: 'yd',
    notes: 'Log the plates on the sled.',
    cues: null,
  }),
  // Plyo
  ex('Broad jump', 'other', ['legs'], 'bodyweight', 3, '5', false, {
    plyo: true,
    loaded: false,
    cues: 'Swing the arms and jump out as far as you can.\nLand soft on both feet: hips back, knees over toes.\nStick the landing for a second before the next rep.',
  }),
  ex('Squat jump', 'other', ['legs'], 'bodyweight', 3, '6', false, {
    plyo: true,
    loaded: false,
    cues: 'Quick dip to a quarter squat, then jump as high as you can.\nLand soft, hips back, knees over toes.\nReset between reps.',
  }),
  ex('Tuck jump', 'other', ['legs', 'core'], 'bodyweight', 3, '6', false, {
    plyo: true,
    loaded: false,
    cues: 'Jump straight up and pull your knees to your chest.\nLand soft and go right into the next jump.\nStop the set if your landings get loud.',
  }),
  ex('Split squat jump', 'other', ['legs'], 'bodyweight', 3, '6 each', false, {
    plyo: true,
    loaded: false,
    cues: 'Start in a lunge, jump and switch legs in the air.\nLand soft in the opposite lunge, front knee over the toes.\nStay tall through the chest.',
  }),
  ex('Lateral bound', 'other', ['legs'], 'bodyweight', 3, '5 each', true, {
    plyo: true,
    loaded: false,
    cues: 'Push off one leg and jump sideways onto the other.\nStick the landing on one foot, knee over the toes, for a second.\nBound back the other way.',
  }),
  ex('Single-leg hop', 'other', ['legs'], 'bodyweight', 3, '5 each', true, {
    plyo: true,
    loaded: false,
    cues: 'Hop forward on one leg and stick the landing.\nKnee stays in line with the toes, never caving in.\nHold for a second before the next hop.',
  }),
  ex('Lateral line hops', 'other', ['legs'], 'bodyweight', 3, '20', false, {
    plyo: true,
    loaded: false,
    cues: 'Feet together, hop side to side over a line.\nStay on the balls of your feet, quick off the ground.\nCount each landing as one.',
  }),
  ex('Pogo jumps', 'other', ['legs'], 'bodyweight', 3, '20', false, {
    plyo: true,
    loaded: false,
    cues: 'Small, quick bounces off the balls of your feet.\nKnees almost straight; the spring comes from the ankles.\nAs little time on the ground as possible.',
  }),
  ex('Hurdle hops', 'other', ['legs'], 'other', 3, '6', false, {
    plyo: true,
    loaded: false,
    cues: 'Jump over each hurdle with both feet together.\nLand and go right into the next one, quick off the ground.\nSmall hurdles first; height comes later.',
  }),
  ex('Depth jump', 'other', ['legs'], 'other', 3, '5', false, {
    plyo: true,
    loaded: false,
    notes: 'Use a low box (12–18 in) to start.',
    cues: "Step (don't jump) off the box.\nThe moment you land, jump as high as you can.\nLand soft and reset between reps.",
  }),
  ex('Bounding', 'other', ['legs', 'full_body'], 'bodyweight', 3, '20 yd', false, {
    plyo: true,
    measure: 'distance',
    loaded: false,
    distance_unit: 'yd',
    cues: 'Exaggerated running strides: push off hard and float.\nDrive the knee up and swing the opposite arm.\nAs few steps as possible to cover the distance.',
  }),
  ex('Power skip', 'other', ['legs', 'full_body'], 'bodyweight', 3, '20 yd', false, {
    plyo: true,
    measure: 'distance',
    loaded: false,
    distance_unit: 'yd',
    cues: 'Skip for height: drive the knee up and the opposite arm high.\nPush the ground away hard on every skip.\nLand on the ball of the foot.',
  }),
  ex('Plyo push-up', 'push', ['chest', 'arms'], 'bodyweight', 3, '6', false, {
    plyo: true,
    loaded: false,
    cues: 'Lower to a push-up, then push hard enough that your hands leave the floor.\nLand with soft elbows and go into the next rep.\nOn your knees is fine to start.',
  }),
  ex('Med-ball chest pass', 'push', ['chest', 'arms'], 'med_ball', 3, '8', false, {
    plyo: true,
    notes: "Log the ball's weight.",
    cues: 'Ball at your chest, athletic stance.\nStep and throw it into the wall as hard as you can, arms finishing long.\nCatch and reset.',
  }),
  ex('Med-ball slam', 'other', ['core', 'full_body'], 'med_ball', 3, '8', false, {
    plyo: true,
    notes: "Log the ball's weight.",
    cues: "Reach the ball overhead, up on your toes.\nSlam it into the floor as hard as you can, hinging at the hips.\nUse a ball that doesn't bounce.",
  }),
  // Landmine
  ex('Landmine press', 'push', ['shoulders', 'chest', 'arms'], 'landmine', 3, '8 each', true, {
    notes: 'Log the plates on the bar.',
    cues: "Half-kneeling or standing; squeeze the glute on the down-knee side.\nPress up and slightly forward until the arm is long.\nDon't lean back or twist.",
  }),
  ex('Landmine push press', 'push', ['shoulders', 'full_body'], 'landmine', 3, '5 each', true, {
    notes: 'Log the plates on the bar.',
    cues: 'Bar end at your shoulder.\nQuick dip at the knees, then drive with the legs and press.\nFinish with the arm long; lower under control.',
  }),
  ex('Landmine thruster', 'push', ['full_body', 'legs', 'shoulders'], 'landmine', 3, '6', false, {
    notes: 'Log the plates on the bar.',
    cues: 'Bar end at your chest, both hands.\nSquat down, then drive up and press the bar out in one motion.\nFinish tall with arms long.',
  }),
  ex('Landmine squat', 'push', ['legs'], 'landmine', 3, '8', false, {
    notes: 'Log the plates on the bar.',
    cues: 'Hold the bar end at your chest with both hands.\nSit down between your heels, chest up.\nDrive up through the whole foot.',
  }),
  ex('Landmine reverse lunge', 'push', ['legs'], 'landmine', 3, '8 each', true, {
    notes: 'Log the plates on the bar.',
    cues: 'Bar end at your chest.\nStep back and lower the back knee toward the floor.\nPush through the front foot to stand.',
  }),
  ex('Landmine lateral lunge', 'push', ['legs'], 'landmine', 3, '6 each', true, {
    notes: 'Log the plates on the bar.',
    cues: 'Bar end at your chest.\nStep wide and sit back into that hip, other leg straight.\nPush off to come back to the middle.',
  }),
  ex('Landmine Romanian deadlift', 'pull', ['legs', 'back'], 'landmine', 3, '8', false, {
    notes: 'Log the plates on the bar.',
    cues: 'Soft knees; push your hips back until you feel the hamstrings.\nKeep your back flat and the bar close.\nSqueeze your glutes to stand tall.',
  }),
  ex('Landmine row', 'pull', ['back', 'arms'], 'landmine', 3, '10', false, {
    notes: 'Log the plates on the bar.',
    cues: 'Straddle the bar and hinge forward with a flat back.\nPull the handle to your chest, elbows back.\nLower under control.',
  }),
  ex('Single-arm landmine row', 'pull', ['back', 'arms'], 'landmine', 3, '10 each', true, {
    notes: 'Log the plates on the bar.',
    cues: "Staggered stance, hinge forward with a flat back.\nPull the bar end to your hip, elbow close.\nDon't twist your torso.",
  }),
  ex('Landmine rotation', 'other', ['core', 'full_body'], 'landmine', 3, '6 each', false, {
    notes: 'Log the plates on the bar.',
    cues: 'Arms long, bar end at about forehead height.\nTurn through your hips and pivot the back foot to bring the bar down to one hip.\nControl it back up and over to the other side.',
  }),
]
