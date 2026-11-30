-- Tags that help admins find exercises when building workouts.
alter table public.exercises
  add column movement text check (movement in ('push', 'pull', 'other')),
  add column body_parts text[] not null default '{}'
    check (body_parts <@ array['legs', 'arms', 'back', 'chest', 'shoulders', 'core', 'full_body']::text[]),
  add column equipment text
    check (equipment in ('barbell', 'dumbbell', 'kettlebell', 'machine', 'cable', 'bodyweight', 'band', 'med_ball', 'other')),
  add column unilateral boolean not null default false,
  add column default_sets int check (default_sets between 1 and 20),
  add column default_reps text check (default_reps is null or length(default_reps) <= 40);

comment on column public.exercises.movement is 'push, pull, or other (holds, carries). Null = not tagged.';
comment on column public.exercises.body_parts is 'Any of legs, arms, back, chest, shoulders, core, full_body.';
comment on column public.exercises.unilateral is 'Single-leg or single-arm exercise.';
comment on column public.exercises.default_sets is 'Pre-filled target sets when added to a workout.';
comment on column public.exercises.default_reps is 'Pre-filled target reps when added to a workout.';
