-- Sleds and the landmine attachment: new equipment types, and their exercises added to the library.
alter table public.exercises drop constraint exercises_equipment_check;
alter table public.exercises add constraint exercises_equipment_check
  check (equipment = any (array['barbell', 'dumbbell', 'kettlebell', 'machine', 'cable', 'bodyweight', 'band',
                               'med_ball', 'sled', 'landmine', 'other']));

insert into public.exercises
  (name, movement, body_parts, equipment, default_sets, default_reps, unilateral, measure, loaded, distance_unit, notes, cues)
values
  ('Sled push', 'push', array['legs', 'full_body']::text[], 'sled', 4, '20 yd', false, 'distance', true, 'yd', 'Log the plates on the sled.', 'Hands high on the poles, arms long.
Lean in at about 45°, back flat.
Short, fast, powerful steps through the balls of your feet.'),
  ('Sled pull', 'pull', array['legs', 'full_body']::text[], 'sled', 4, '20 yd', false, 'distance', true, 'yd', 'Log the plates on the sled.', null),
  ('Landmine press', 'push', array['shoulders', 'chest', 'arms']::text[], 'landmine', 3, '8 each', true, 'reps', true, 'yd', 'Log the plates on the bar.', 'Half-kneeling or standing; squeeze the glute on the down-knee side.
Press up and slightly forward until the arm is long.
Don''t lean back or twist.'),
  ('Landmine push press', 'push', array['shoulders', 'full_body']::text[], 'landmine', 3, '5 each', true, 'reps', true, 'yd', 'Log the plates on the bar.', 'Bar end at your shoulder.
Quick dip at the knees, then drive with the legs and press.
Finish with the arm long; lower under control.'),
  ('Landmine thruster', 'push', array['full_body', 'legs', 'shoulders']::text[], 'landmine', 3, '6', false, 'reps', true, 'yd', 'Log the plates on the bar.', 'Bar end at your chest, both hands.
Squat down, then drive up and press the bar out in one motion.
Finish tall with arms long.'),
  ('Landmine squat', 'push', array['legs']::text[], 'landmine', 3, '8', false, 'reps', true, 'yd', 'Log the plates on the bar.', 'Hold the bar end at your chest with both hands.
Sit down between your heels, chest up.
Drive up through the whole foot.'),
  ('Landmine reverse lunge', 'push', array['legs']::text[], 'landmine', 3, '8 each', true, 'reps', true, 'yd', 'Log the plates on the bar.', 'Bar end at your chest.
Step back and lower the back knee toward the floor.
Push through the front foot to stand.'),
  ('Landmine lateral lunge', 'push', array['legs']::text[], 'landmine', 3, '6 each', true, 'reps', true, 'yd', 'Log the plates on the bar.', 'Bar end at your chest.
Step wide and sit back into that hip, other leg straight.
Push off to come back to the middle.'),
  ('Landmine Romanian deadlift', 'pull', array['legs', 'back']::text[], 'landmine', 3, '8', false, 'reps', true, 'yd', 'Log the plates on the bar.', 'Soft knees; push your hips back until you feel the hamstrings.
Keep your back flat and the bar close.
Squeeze your glutes to stand tall.'),
  ('Landmine row', 'pull', array['back', 'arms']::text[], 'landmine', 3, '10', false, 'reps', true, 'yd', 'Log the plates on the bar.', 'Straddle the bar and hinge forward with a flat back.
Pull the handle to your chest, elbows back.
Lower under control.'),
  ('Single-arm landmine row', 'pull', array['back', 'arms']::text[], 'landmine', 3, '10 each', true, 'reps', true, 'yd', 'Log the plates on the bar.', 'Staggered stance, hinge forward with a flat back.
Pull the bar end to your hip, elbow close.
Don''t twist your torso.'),
  ('Landmine rotation', 'other', array['core', 'full_body']::text[], 'landmine', 3, '6 each', false, 'reps', true, 'yd', 'Log the plates on the bar.', 'Arms long, bar end at about forehead height.
Turn through your hips and pivot the back foot to bring the bar down to one hip.
Control it back up and over to the other side.')
on conflict do nothing;
