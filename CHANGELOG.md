# Changelog

Versions before 1.0 were the build-up to launch. From 1.0 on, a new feature bumps the middle number (1.1.0) and a fix
bumps the last (1.0.1). The version shows at the bottom of the Account screen.

## 1.1.2 — 2026-12-04
- Phones: the bottom menu bar hides while you're typing in a box (the keyboard covers it anyway, and iPhone let it
  float mid-screen) and comes back when the keyboard closes.
- iPhone: when the keyboard closes or the page gets shorter (a station folding up while you're scrolled down),
  the app nudges Safari to redraw the menu bar at the bottom. A coach saw it come loose once; this guards the two
  likely causes.

## 1.1.1 — 2026-12-02
- Stations are numbered 1, 2, 3… instead of lettered, to match how coaches call them ("go to station 4").
  Exercises inside a superset or tri-set are lettered A, B, C. An open station reads "Station 3 · Tri-set".
- The workout editor uses the same labels: a group box is titled "Station 3 · Superset", its exercises A and B,
  and a lone exercise shows its station number.

## 1.1.0 — 2026-12-02
- Stations fold up on the workout screen. Each station (a lone exercise or a superset/tri-set) is a card with its
  letter and the names of its exercises; tap it to open the logging view. Done stations turn gold with a check,
  and a station in progress shows "2 of 6 sets".
- Workouts open with every station closed (a day with a single exercise opens it). Opening a station closes the
  one that was open, so moving to the next station is one tap. "Open all" / "Close all" sit under the workout name.
- The phone remembers which station is open for each day, so locking the phone or reopening the app keeps your place.
- Inside a station, a lone exercise no longer repeats the station letter; supersets keep B1, B2.

## 1.0.3 — 2026-11-30
- iPhone: the Date box in the workout editor and New workout form no longer runs under the Name box. Date boxes
  everywhere size and line up like the other boxes, with the date on the left.
- On phones, Date and Name stack so the full workout name shows. Wider screens keep them side by side.
- All four admin tabs (Schedule, Exercises, People, Announce) fit on a phone instead of the last one being cut off.

## 1.0.2 — 2026-11-30
- The workout screen shows the exercise's own logging note (log the plates only, log 0 for bodyweight) under the
  coach's note for that day. Before, the day's note replaced it.
- The admin Announcements page lists every post that's still showing, however old, so an "Until removed" post can
  always be removed. Ended posts from the last 60 days are listed as before.
- Signing out while the app is still loading your profile on a weak signal no longer leaves it retrying in the
  background or signs you back in.
- If signal drops partway through uploading sets, the ones that already went up aren't sent again.
- In the workout editor, clearing the Sets box puts the saved number back instead of saving 1 set.
- Saved copies of workouts older than about three months are cleared off the phone.
- Migration files renamed to match the versions recorded in the database. Dead code removed.

## 1.0.1 — 2026-11-30
- "Check for updates" follows the download to the end instead of only saying it started: it shows Downloading,
  Still downloading (after 45 seconds), then reloads into the new version, or says the download didn't finish.
- When the check fails it tells no connection apart from a web address that no longer works (the site answers
  "not found"), and tells the player to get the current link from their coach and add it to the home screen again.

## 1.0.0 — 2026-11-30
- Launch version, for the soccer off-season program starting Dec 1.
- Home-screen directions for the player's own phone and browser: iPhone and iPad Safari (including the iOS 26
  ••• → Share menu and the Open as Web App switch), Chrome on iPhone, Chrome, Samsung Internet and Firefox on
  Android, and links opened inside Instagram, Snapchat, Facebook, TikTok, GroupMe and other apps (open in Safari or
  Chrome first, with a Copy link button). Directions for other phones are folded underneath in case the guess is wrong.
- iPhone and iPad directions remind players to sign in once more in the home-screen app.

## 0.10.0 — 2026-11-12
- Plyo tag, with a Plyo filter when building workouts, and 15 plyo and med-ball power drills (Box jump and the
  rotational med-ball throw are tagged too).
- Sled push and sled pull (logged as weight + distance), and 10 landmine exercises, with coaching cues.
- New equipment types: Sled and Landmine.

## 0.9.0 — 2026-11-12
- Exercises say what athletes log: weight × reps, reps only, time, or distance (yd/m), optionally with weight.
- PRs: heaviest, best estimated max, most reps, longest, farthest; marked on the set, celebrated, and listed with
  dates on each exercise's history page.
- Coaching cues and demo video links per exercise ("How to do it").
- Version number and "Check for updates" on the Account screen.

## 0.8.0 — 2026-11-12
- Super users can delete accounts.

## 0.7.0 — 2026-11-12
- Announcements per sport (or everyone), with an end date.
- Emailed sign-in codes for admins (off until a super user turns them on).

## 0.6.0 — 2026-11-12
- Sports: people pick theirs at sign-up; workouts are per sport or for everyone.
- Super users and per-sport admins; sport management.

## 0.5.0 — 2026-11-11
- Supersets, tri-sets and giant sets.

## 0.4.0 — 2026-11-11
- Exercise tags (push/pull, body part, equipment, single side, default sets/reps) and filters; common exercises.

## 0.3.0 — 2026-10-09
- Falcon logo and team colors.

## 0.2.0 — 2026-10-09
- Email-only sign-in; admins set by email.

## 0.1.0 — 2026-10-09
- First version: scheduled workouts, set logging with last time's numbers suggested, history, works offline.
