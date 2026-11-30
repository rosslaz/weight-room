# Weight Room

A phone-first workout logbook. Coaches schedule workouts by date for one or more sports; players pick their sports
when they sign up, open the app, see the day's exercises for their sports, and logs weight and reps for each set. Last session's numbers for the same exercise show faintly in each
box as the suggestion. Tap the check to accept them, or type over them.

- **Hosting:** Vercel (static Vite build, deploys on every push to `main`)
- **Data and sign-in:** Supabase project "Workout Tracker" (`pminqbepjktujzrahrbd`). Sign-in is email only: type your
  email and you're in (no password, no code, nothing emailed). See `supabase/functions/email-login`.
- **Offline:** the app shell, the coming week's workouts, and your history are kept on the phone. Sets logged with no
  signal are queued and upload when the phone reconnects.

## Sports

Sports live in the `sports` table (Soccer, Football, Powerlifting to start). New people must pick at least one when
they first sign in and can change them in Account. A workout is for one or more sports, or for **Everyone** when it
has none. Each person sees Everyone workouts plus the ones for their sports (sport admins also see the sports they
run). Super users add, rename and archive sports under Admin → People → Sports.

## Who can do what

Enforced by row-level security in the database, not just the UI:

| | Player | Sport admin | Super user |
|---|---|---|---|
| See their sports' workouts, log and see **their own** sets | ✓ | ✓ | ✓ |
| See other people's sets | | | |
| Add and edit exercises in the shared library | | ✓ | ✓ |
| Create/edit workouts | | for their sports only | any, including Everyone |
| See people | | in their sports | everyone |
| Assign sport admins and super users, manage sports | | | ✓ |

A sport admin can edit a workout only when every sport on it is one they run, so a Soccer + Football workout needs
an admin of both (or a super user). Workouts are created through the `create_workout` RPC and their sports changed
through `set_workout_sports`, which check this. Sport admins are rows in `sport_admins`, set under Admin → People →
Manage. `profiles.is_admin` means super user.

Super users are listed by email in `private.admin_emails` (currently ross.lazar@gmail.com). To add one, either use
Admin → People → Manage → Make super user, or in the Supabase SQL editor:

```sql
insert into private.admin_emails (email) values ('someone@example.com');
```

**Trade-off of email-only sign-in:** anyone who types a player's email is signed in as them. That's the same model as
the pickleball app. Row-level security still keeps each account to its own data. Admins can be protected with
emailed codes (below).

## Plyo, sleds and landmine

`exercises.plyo` tags plyometric and med-ball power drills; "Plyo" sits next to Push/Pull/Neither in the exercise
filters and next to "Single leg / arm" in the editor. Sled and Landmine are equipment types. The library has 15 plyo
drills, sled push/pull (weight + distance) and 10 landmine exercises, all with coaching cues; they're also in "Add
common exercises".

## What athletes log

Each exercise says what's logged per set (Admin → Exercises → Edit → "Athletes log"): weight × reps, reps only
(pull-ups, push-ups), time (planks; type 45 or 1:30), or distance in yards or meters (carries, sled pushes). Time and
distance can also take a weight. Stored in `exercises.measure` / `loaded` / `distance_unit`; sets go in
`set_logs.reps`, `seconds` or `distance`. A set counts as logged once it has its main number: the weight, or for
exercises without a weight, the reps/time/distance.

## PRs

A set is a PR when it beats everything the athlete logged on that exercise before that day: heaviest weight and best
estimated max (Epley, from sets of 2–12 reps) for weighted exercises; most reps, longest time or farthest distance
otherwise. The first session of an exercise never counts. The workout screen marks the set, says what it beat, and
pops a "PR!" message the moment it happens. The exercise's history page shows the athlete's bests with dates and marks
each set that was a PR when it happened. Bests come from the `my_bests` RPC.

## How-to

Each exercise can have coaching cues and a demo video link (Edit → "How-to for athletes"; "Find a video on YouTube"
searches for the exercise). Athletes see a "How to do it" button on that exercise in their workout.

## Deleting accounts

Super users: Admin → People → Manage → Delete account. It shows how many sets the person has logged, then deletes
their sign-in, profile, sports, admin roles and every logged set (`delete_user` RPC; everything cascades from
`auth.users`). Super users must be demoted first, and you can't delete yourself. Deleting doesn't block anyone: the
same email can sign in again and starts a new, empty account. Announcements they posted stay.

## Announcements

Admin → Announce (or "Post an announcement" on the workout screen). A post goes to one or more sports or to
Everyone, and shows through a chosen day (or until removed) as a note pinned to the top of the workout screen, on
today and upcoming days. Players can hide a note on their phone; notes are saved on the phone for no-signal use.
There are no replies and no phone notifications: players see it the next time they open the app. Tables
`announcements` and `announcement_sports`; posting goes through `post_announcement`, which applies the same rules as
workouts (sport admins post only to sports they run; Everyone is super-user only).

## Admin sign-in codes

When on, super users and sport admins sign in with a code emailed by Supabase Auth instead of the instant email-only
sign-in. Players are unaffected. A super user turns it on in Account → Admin sign-in codes after a test code arrives,
so nobody gets locked out. Turning it on signs admins out of their other devices, and anyone made an admin while it's
on is signed out and signs back in with a code.

Setup in the Supabase dashboard:
1. Authentication → Emails → Magic Link: add `{{ .Token }}` to the message.
2. Authentication → Emails → SMTP Settings: custom SMTP. The built-in sender only reaches members of the Supabase
   team and only about 2 emails an hour, so coaches won't get codes without this.

Emergency off switch (SQL editor): `update private.settings set value = 'false' where key = 'admin_sign_in_code';`

## Version

Currently 1.0.0 (launched for the soccer off-season, Dec 2026). The number lives in `package.json` and shows at the
bottom of the Account screen with the build date and commit, next to a "Check for updates" button. Each release bumps
it and adds a line to `CHANGELOG.md`: a new feature bumps the middle number (1.1.0), a fix the last (1.0.1).

## Home-screen directions

The Account screen shows "Put it on your home screen" until the app runs from the home screen.
`src/lib/device.ts` reads the user agent to pick the phone and browser (iPhone/iPad Safari, Safari 26's ••• menu,
Chrome on iPhone, Android Chrome, Samsung Internet, Firefox, and apps' built-in browsers such as Instagram or
Snapchat, which can't install anything). `src/components/InstallHelp.tsx` shows that device's steps, Chrome's
one-tap Install button when the browser offers it, and the other phones' steps folded underneath.

## Run locally (PowerShell)

```powershell
npm install
npm run dev
```

The Supabase URL and publishable key are built in (`src/lib/supabase.ts`); override with `VITE_SUPABASE_URL` and
`VITE_SUPABASE_PUBLISHABLE_KEY` in a `.env.local` file. `VITE_APP_NAME` changes the app name.

## Database

Schema changes live in `supabase/migrations`, in the order they were applied.

Key pieces:
- `set_logs`: one row per set. A trigger copies the exercise and date from the workout, so history survives if the
  workout is later edited or deleted.
- `previous_sets(exercise_ids, before_date)`: your most recent session of each exercise before a date. This powers
  the suggestions.
- Exercises with history can be archived but not deleted.
- Exercise tags (for building workouts): `movement` (push, pull, other), `body_parts` (legs, arms, back, chest,
  shoulders, core, full_body; several allowed), `equipment`, `unilateral` (single leg/arm), and `default_sets` /
  `default_reps`, which pre-fill a workout when the exercise is added. Admin → Exercises → "Add common exercises" offers
  41 pre-tagged soccer strength exercises (`src/lib/starterExercises.ts`).
- Supersets and tri-sets: `workout_exercises.group_no`. Exercises in one workout with the same number are done back to
  back (2 = superset, 3 = tri-set, 4+ = giant set). Workouts display as lettered blocks: A, B1/B2, C1/C2/C3
  (`src/lib/groups.ts`). The editor's Link / Split up / Take out of group buttons rewrite positions and group numbers
  in one request.

## Sign-in function

`supabase/functions/email-login` creates the account on first use. For players it returns a one-time token, which the
app exchanges for a normal Supabase session. For admins (when codes are on) it has Supabase Auth email a code and
returns `code_required`; the app then verifies the code. It's deployed with JWT verification off because callers
aren't signed in yet.

## App icons and logo

The team logo is `public/falcon.png`; the install icons are generated from it. To use a sharper logo, replace that file
(500px or larger, transparent background) and run:

```powershell
node scripts/icons.mjs
```
