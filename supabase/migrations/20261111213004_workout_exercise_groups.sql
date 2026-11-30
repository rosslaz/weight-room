-- Supersets / tri-sets: exercises in the same workout with the same group_no are done back to back.
alter table public.workout_exercises
  add column group_no smallint check (group_no between 1 and 99);
comment on column public.workout_exercises.group_no is
  'Exercises in one workout sharing a group_no form a superset (2), tri-set (3) or giant set (4+). Null = on its own.';
