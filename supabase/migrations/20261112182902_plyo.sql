-- Plyo: a tag for plyometric and med-ball power drills, plus a set of drills for the library.
alter table public.exercises add column plyo boolean not null default false;

update public.exercises set plyo = true where lower(name) in ('box jump', 'med-ball rotational throw');

insert into public.exercises
  (name, movement, body_parts, equipment, default_sets, default_reps, unilateral, measure, loaded, distance_unit, notes, cues, plyo)
values
  ('Broad jump', 'other', array['legs']::text[], 'bodyweight', 3, '5', false, 'reps', false, 'yd', null, 'Swing the arms and jump out as far as you can.
Land soft on both feet: hips back, knees over toes.
Stick the landing for a second before the next rep.', true),
  ('Squat jump', 'other', array['legs']::text[], 'bodyweight', 3, '6', false, 'reps', false, 'yd', null, 'Quick dip to a quarter squat, then jump as high as you can.
Land soft, hips back, knees over toes.
Reset between reps.', true),
  ('Tuck jump', 'other', array['legs', 'core']::text[], 'bodyweight', 3, '6', false, 'reps', false, 'yd', null, 'Jump straight up and pull your knees to your chest.
Land soft and go right into the next jump.
Stop the set if your landings get loud.', true),
  ('Split squat jump', 'other', array['legs']::text[], 'bodyweight', 3, '6 each', false, 'reps', false, 'yd', null, 'Start in a lunge, jump and switch legs in the air.
Land soft in the opposite lunge, front knee over the toes.
Stay tall through the chest.', true),
  ('Lateral bound', 'other', array['legs']::text[], 'bodyweight', 3, '5 each', true, 'reps', false, 'yd', null, 'Push off one leg and jump sideways onto the other.
Stick the landing on one foot, knee over the toes, for a second.
Bound back the other way.', true),
  ('Single-leg hop', 'other', array['legs']::text[], 'bodyweight', 3, '5 each', true, 'reps', false, 'yd', null, 'Hop forward on one leg and stick the landing.
Knee stays in line with the toes, never caving in.
Hold for a second before the next hop.', true),
  ('Lateral line hops', 'other', array['legs']::text[], 'bodyweight', 3, '20', false, 'reps', false, 'yd', null, 'Feet together, hop side to side over a line.
Stay on the balls of your feet, quick off the ground.
Count each landing as one.', true),
  ('Pogo jumps', 'other', array['legs']::text[], 'bodyweight', 3, '20', false, 'reps', false, 'yd', null, 'Small, quick bounces off the balls of your feet.
Knees almost straight; the spring comes from the ankles.
As little time on the ground as possible.', true),
  ('Hurdle hops', 'other', array['legs']::text[], 'other', 3, '6', false, 'reps', false, 'yd', null, 'Jump over each hurdle with both feet together.
Land and go right into the next one, quick off the ground.
Small hurdles first; height comes later.', true),
  ('Depth jump', 'other', array['legs']::text[], 'other', 3, '5', false, 'reps', false, 'yd', 'Use a low box (12–18 in) to start.', 'Step (don''t jump) off the box.
The moment you land, jump as high as you can.
Land soft and reset between reps.', true),
  ('Bounding', 'other', array['legs', 'full_body']::text[], 'bodyweight', 3, '20 yd', false, 'distance', false, 'yd', null, 'Exaggerated running strides: push off hard and float.
Drive the knee up and swing the opposite arm.
As few steps as possible to cover the distance.', true),
  ('Power skip', 'other', array['legs', 'full_body']::text[], 'bodyweight', 3, '20 yd', false, 'distance', false, 'yd', null, 'Skip for height: drive the knee up and the opposite arm high.
Push the ground away hard on every skip.
Land on the ball of the foot.', true),
  ('Plyo push-up', 'push', array['chest', 'arms']::text[], 'bodyweight', 3, '6', false, 'reps', false, 'yd', null, 'Lower to a push-up, then push hard enough that your hands leave the floor.
Land with soft elbows and go into the next rep.
On your knees is fine to start.', true),
  ('Med-ball chest pass', 'push', array['chest', 'arms']::text[], 'med_ball', 3, '8', false, 'reps', true, 'yd', 'Log the ball''s weight.', 'Ball at your chest, athletic stance.
Step and throw it into the wall as hard as you can, arms finishing long.
Catch and reset.', true),
  ('Med-ball slam', 'other', array['core', 'full_body']::text[], 'med_ball', 3, '8', false, 'reps', true, 'yd', 'Log the ball''s weight.', 'Reach the ball overhead, up on your toes.
Slam it into the floor as hard as you can, hinging at the hips.
Use a ball that doesn''t bounce.', true)
on conflict do nothing;
