# Neckwhere

A fretboard memorisation trainer that listens to your guitar. It asks for a note, you play it on
the real instrument, and the laptop microphone checks it. No cable or audio interface needed.

Standard tuning, frets 0–12 (up to 15 in Scale positions), runs locally in the browser.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:5183 in Chrome, pick an exercise, press **Start round**, and allow the microphone.
Do the mic check on the **Mic & tuner** page first: tune up, and confirm all six open strings are recognised.

The pages are **Exercises**, **Progress**, **Mic & tuner** and **About**, in a navigation bar that is the same on every page and also shows the account with its sync status. **Exercises** is the start page: a card per exercise, each leading to a page with only that exercise's settings and status. Each page has its own address in the hash (`#/scale-positions`, `#/progress`, `#/mic`, `#/about`, `#/account`), so back, forward, reload and bookmarks work and the static site needs no server rewrite. The **Theme** button in the bar switches between dark (the default) and light, and the choice is remembered per browser. During a round the navigation gives way to the round's own bar; the logo, Quit, Esc and the browser's back button all leave the round, and answers already given stay recorded.

```bash
npm test
```

## How it teaches

There are three exercises. Each keeps its own statistics, because they are not equally hard.

| Exercise | Prompt | What it builds |
| --- | --- | --- |
| String sweep | "Every C, low to high" | The same note across all strings (octave shapes) |
| Note finder | "Play C on the G string" | Direct recall of each note on each string |
| Scale positions | "Position 2: root, then 3 5 1 5", then the same in position 4 | Where every degree sits inside each of the five boxes, and how to move a phrase between them |

**Note finder and String sweep** track *this note on this string*: 6 strings × 12 notes = 72
items (fret 12 repeats the open string). The Note finder is adaptive: slow, missed, new and
long-unseen notes are asked more often, and a missed note returns three questions later.
Both ask the notes you switch on: **Naturals**, **Sharps and flats**, or both. Sharps and flats
alone is a round of only the five accidentals on the chosen strings.

**Scale positions** takes one box at a time, in a key and scale you choose (major, natural
minor, major or minor pentatonic). *What to play* decides what is asked in the box:

- **Arpeggio** (the default) and **Lick** repeat one short phrase in every selected box before a
  new phrase comes. An arpeggio is four notes from the root, 3rd and 5th; a lick is five notes
  that move through the scale. You play the root to open the box and then the phrase, which is
  shown as degrees and always lands on the 3rd or the 5th. Any octave inside the box counts. This
  is about knowing the intervals, not about speed: there is no countdown, the notes can be played
  as one line without pauses, and Space shows a note you cannot find. A slow right answer scores
  as Solid instead of being marked down, and these answers are left out of the average times.
- **Random degrees** asks every degree of the box once, against the clock, as described below.

With random degrees a box starts with an untimed step, *play the root*, to get
your hand in place. Then every degree of the scale is asked once in random order, and any place
that degree occurs inside the box counts. A missed degree is asked again before the box is
left. Then the next selected box, and round again with the degrees in a new order, until the
round length is reached. The length is rounded to whole boxes and every selected box is
visited at least once: with one box of a major scale and "20 notes" that is three passes of
seven degrees, and with all five boxes a round is never shorter than 35. The root step is only
shown when the box changes, so repeating a single box asks for it once. It tracks *this degree in this box of this scale type*, independent of
key. Minor boxes are numbered from the one with the root under the first finger on the low E
string. The exercise's page shows the steps between the notes of the scale beside the key, and the chosen scale over the whole neck, from
the open strings to fret 15, with interval and note name in each circle and the roots in green. The
positions lie as bars over the frets they cover, each with its CAGED shape: point at one to light it
up, click it to switch it on (filled) or off for the round. What each choice under the board means shows when it is pointed at. Every position is practised as low on the neck as
it goes, so one that fits by the open strings is there and not at fret 12 (except a pentatonic box that would
lose its shape there, such as position 1 of E flat minor). You choose what the board shows while asking: the scale shape, the roots only, or
nothing.

In every exercise a wrong note does not end the question. After 12 seconds (or Space) the
answer is shown, and you play it to continue.

### Spoken prompts

To practise with your eyes on the fretboard, press **V** in a round (or the *Voice* button in
the top bar). The choice is remembered per browser. The screen keeps showing everything, so a
glance still works when a word is missed, and **R** says the prompt again.

| Situation | Spoken |
| --- | --- |
| Note finder | "G string." "C sharp." |
| String sweep | "Every" "C sharp." once per note; the strings that follow get no words |
| Scale positions, new box | "G major." "Position 2." "Play the root." (the key only at the start) |
| Scale positions, degree | "Fifth." "Flat seventh." "Root." |
| Answer shown (12 s or Space) | "Fret 3." or, in a box, "D." "A string." "Fret 5." |
| Scale positions, phrase | "Position 3." "Same phrase." "Root, then" "Third." "Fifth." "Root." "Fifth." once per box; the notes that follow get no words |
| Round end | "Round done. 18 of 20 first try. Average 2.4 seconds." |

A sharp or flat is spoken under one of its two names, picked at random per question. An accepted
answer gives a soft tap and a wrong note a low thud.

- **Voice.** Clips that ship with the app (American English), so it sounds the same on every
  computer and nothing leaves the browser. They were made with
  [Kokoro](https://github.com/thewh1teagle/kokoro-onnx), an open speech model, by
  `scripts/make-voice.py`. The file (about 1.3 MB) is only fetched when voice is on. New wording in
  `src/game/spoken.ts` needs the script to be run again; a test fails until it is.
- **The microphone hears the speaker.** While the app speaks, and for 200 ms after, the
  listening is switched off, and the background level estimate is frozen. A note plucked before
  the prompt has finished is therefore not heard: play it again. The tap and the thud are noise
  without a pitch, which the detector ignores anyway.
- **Timing.** The clock starts when the last word, the one to act on, begins to sound. Hearing
  that word is then inside the measured time, as reading is for a prompt on the screen. In a
  sweep the strings after the first are timed exactly as without voice.
- **Statistics.** Spoken answers count towards the same status and points. They carry a mark in
  the answer log (`sp`), so they can be told apart later.

### Status and progress

A note only counts as known when it is both right and fast, because "working it out from the
low E string" is the habit to replace with recall. Each attempt scores 0 for a miss, or between
0 and 1 by speed for a first-try answer (2 s or faster is full marks, 8 s or slower is none).

The status of an item (New, Shaky, Learning, Solid, Instant; shown as a traffic light: red,
orange, yellow, green) is the average of its last eight
attempts, and fewer than four attempts are averaged as if the missing ones scored zero. That
damps it in both directions: one lucky fast answer makes a note Shaky, not Instant, and it takes
four to get there; one slip or slow answer on a well-known note leaves it Instant, two drop it
to Solid.

The **Progress** page shows, per exercise: the status map, the same map coloured by average
time, average time per string, note and fret (or per position and degree), and average time
and first-try rate per practice day. The timing charts can be limited to naturals or to sharps
and flats, so days with harder material do not look like a step back. A stamina chart shows
correct notes per day against the daily goal of 40, across all exercises.

### Points and levels

Points say two things: how long you have practised and how much of the neck you know.

- **Time:** one point per minute practised. Time is taken from the answer log: the time between
  one answer and the next, as long as that is 30 seconds or less. A longer pause is a break and
  does not count.
- **Status:** one point for every item that is Solid and two for every item that is Instant, in
  all three exercises. That is at most 528 points (Note finder 144, String sweep 144, Scale
  positions 240). These points follow the current status, so they drop again when an item slips,
  and the level can drop with them.

Level *L* starts at 15·*L*·(*L*−1) points: level 2 at 30, level 3 at 90, level 5 at 300, level
10 at 1350. With ten minutes a day that is roughly three to four weeks to level 5 and three to
four and a half months to level 10. Nothing is added up per answer: points are worked out from
the log and the statistics each time, which is why they are the same in every synced browser.

Suggested routine: 5–10 minutes a day. Start with naturals on the D, G and B strings in the
Note finder, switch on sharps and flats (alone, or together with the naturals) once those rows turn yellow and green, and add a Scale positions
round in the key you are currently playing in.

## How the listening works

`src/audio/` contains the chain: microphone → 85 ms analysis windows every 24 ms → pitch → note
events.

- Pitch uses the McLeod pitch method ([pitchy](https://github.com/ianprime0509/pitchy)), which
  measures the waveform's periodicity. That matters for the low strings: a laptop microphone
  barely records an 82 Hz fundamental, but the periodicity is still there in the overtones.
- The browser's echo cancellation, noise suppression and auto gain are switched off. They are
  tuned for speech and treat a sustained note as noise.
- A gate compares the level with a running estimate of the room noise, so a quiet unplugged
  electric is separated from silence without a fixed threshold.
- `NoteTracker` turns the pitch stream into one event per pluck. A note still ringing from the
  previous answer, or from the root that opened a box, never counts as right or wrong for the
  next question. A fading note does not re-trigger, also not after a spoken prompt, and
  the same pitch plucked again (C on the low E string, then C on the A string) counts twice.

### What a microphone cannot know

A microphone hears pitch, not position. C3 at fret 8 of the low E string and C3 at fret 3 of the
A string are the same sound. The app checks the exact octave the asked string produces, which
catches most wrong-string answers, but where two strings overlap it trusts you to be on the
string that is highlighted. In Scale positions no pitch occurs twice inside a box, so there the
pitch does identify the place. If you play the right note name in another octave you get a nudge
rather than a penalty, since that can also be the detector slipping an octave.

It also listens for one note at a time. Mute the other strings.

## Testing without a guitar

- Clicking a fret on the on-screen fretboard answers the question (also the fallback when the
  microphone is unavailable).
- Open `/?debug` (it combines with the page addresses, as in `/?debug#/mic`) to expose `fretsense.mic` in the console. `await fretsense.mic.startSynth()`
  replaces the microphone with a test-tone source feeding the same analysis chain, and
  `fretsense.mic.pluck(48)` plays a C3 into it. The mic check screen gets a "Use test tones"
  button in this mode.
- `src/audio/audio.test.ts` runs the detector and tracker over synthesised plucks (weak
  fundamental, pick noise, room noise) for every position from open to fret 12 on all strings.

## Research notes

**Method.** Guitar teaching sources agree on a few things, and the modes follow them: learn
natural notes before accidentals, work string by string instead of the whole neck at once, use
octaves to connect the same note across strings, favour short daily sessions, and aim for
recall rather than counting up from a known note.
([Guitar Player](https://www.guitarplayer.com/technique/fretboard-memorization-three-steps-to-neck-knowledge-tab),
[TrueFire](https://learn.truefire.com/how-to-memorize-the-guitar-fretboard),
[Hub Guitar](https://www.hubguitar.com/fretboard/knowledge-exercises),
[Study Guitar](https://study-guitar.com/blog/how-to-memorise-the-notes-on-guitar))
Saying the note name aloud as you play it is also widely recommended and costs nothing here.

**Existing apps.** Microphone-checked note trainers exist, mostly as iOS apps:
[Guitar Blast](https://apps.apple.com/app/id1483606692),
[FredsBoard](https://apps.apple.com/us/app/-/id6757344687),
[Polyphono](https://apps.apple.com/us/app/polyphono/id6450939490), and FretGenius, which offers
a [microphone note trainer](https://fretgenius-main-site.pages.dev/guitar-microphone-note-trainer)
as a paid feature. Scale and interval viewers that label degrees also exist
([Fretonomy](https://apps.apple.com/us/app/fretonomy-learn-fretboard/id1279576225),
[Songtive Guitar Scales](https://www.songtive.com/apps/guitar-scales)), but they are answered by
tapping the screen. A quick search did not turn up one that combines the three things this app
is built around: answering on the real guitar, prompts by scale degree in a key, and a per-note
mastery map that drives what is asked next.

**Pitch detection in the browser.** Time-domain periodicity methods beat FFT peak-picking for
low guitar notes, and voice processing has to be disabled to get a raw signal.
([autocorrelation tuner write-up](https://alexanderell.is/posts/tuner/),
[getUserMedia audio constraints](https://blog.addpipe.com/audio-constraints-getusermedia/),
[why FFT tuners struggle with low notes](https://dev.to/sendotltd/why-your-web-audio-tuner-sucks-at-low-notes-and-what-to-use-instead-of-fft-391h))

## Layout

```
src/music/theory.ts     tuning, note names, scales, degree spelling
src/audio/pitch.ts      pitch + level + noise gate per analysis window
src/audio/noteTracker.ts  pitch stream -> one event per pluck
src/audio/mic.ts        microphone / test-tone source, Web Audio wiring
src/audio/voice.ts      spoken prompts (plays the clips in src/audio/clips/), tap and thud
src/game/progress.ts    per-exercise stats, mastery, answer log, points and levels, streaks, localStorage
src/game/analytics.ts   averages per string, note, fret, position and day from the answer log
src/game/scheduler.ts   what to ask next
src/game/phrase.ts      the phrases that Scale positions repeats from box to box
src/game/session.ts     one round as a state machine
src/game/spoken.ts      what is said for each prompt, answer and round summary
src/sync/               optional sign-in and sync: merge logic, backend interface, Nhost adapter, visit count
src/ui/                 React screens
src/ui/theme.ts         dark or light theme; the colours of both are at the top of src/styles.css
backend/                SQL to create the sync table and the visit counter
```

## Where progress is stored, and sync

Progress is stored in the browser's localStorage. That copy is always the master: the app works
fully without an account and without a network. Each browser and each address (`localhost:5183`,
the deployed site) has its own copy.

**Sync is optional.** Open *Account* at the right of the navigation bar and create an
account (email and password). From then on:

- Signing in downloads the copy on the server, merges it with what is in the browser, and
  uploads the result. Signing in on a second browser therefore adds its answers to the first
  browser's; nothing is overwritten.
- After that the app syncs when it loads, shortly after each finished round, and when the page
  is hidden or closed.
- If the server cannot be reached (offline, or the free backend is paused), practice carries
  on and the status under Account in the navigation bar says "Sync off" with the time of the last sync. It catches up on the
  next successful sync.
- A reset is synced too: resetting an exercise in one browser resets it in the others.

**How merging works** (`src/sync/merge.ts`, tests in `merge.test.ts`). The answer log is the
source of truth. Two logs are combined by taking every answer in either one once (same
timestamp, exercise and item = same answer). Per-item statistics, per-day totals and practice
time are then worked out again from the combined log, so the same data arriving twice changes
nothing, and two merged browsers show the same points and level as one browser that recorded
all of it. Day totals and practice time that are no longer in the log (answers past the
30,000-answer limit, or of an exercise that was reset) are kept as stored.

**Backup file.** *Progress → Backup* exports everything to a JSON file and merges such a file
back in. It needs no account and is independent of the server.

### Privacy

- Without an account your progress stays in the browser. Microphone audio is analysed locally and is
  never sent or stored.
- With an account the server holds: your email address, a hashed password, and one row with the
  practice record (answer log, statistics, days with practice time, exercise settings). The microphone choice
  and sensitivity stay on the device.
- Visits are counted as one number per day. Opening the published site while signed out sends
  "one visit" to the sync server. Nothing is stored on the device for it, and nothing saved there
  is sent. As with any request, the server receives the IP address and browser type.
- No ads, no tracking, no cookies, no third-party scripts. The only outside requests are to the
  sync server: that visit when signed out, the sync when signed in. The sign-in session is kept
  in localStorage.
- Each account can read and write only its own row (enforced by the database permissions
  below, not by the app).
- *Account and sync → Delete account and synced progress* removes the server copy and the
  account. Local progress stays until you use Reset.

### Backend setup (Nhost)

The backend is an [Nhost](https://nhost.io) project that can be shared with other apps, so
everything belonging to this app is prefixed `fretsense_`, the app's former name. The tables and the
localStorage keys keep it, because renaming them would lose saved progress. Accounts are shared across those apps.

1. Put the project's subdomain and region in `src/sync/config.ts`. They are public values, not
   secrets. With an empty subdomain the app builds without sync.
2. Dashboard → Database → SQL Editor: paste `backend/nhost-setup.sql`, keep **Track this** on, run.
3. Dashboard → Database → `fretsense_progress` → Edit Permissions, role **user**:

   | Action | Row check | Columns | Column preset |
   | --- | --- | --- | --- |
   | Insert | Without any checks | `data` | `user_id` = `X-Hasura-User-Id` |
   | Select | `user_id` `_eq` `X-Hasura-User-Id` | `data`, `updated_at` | |
   | Update | `user_id` `_eq` `X-Hasura-User-Id` | `data` | |
   | Delete | `user_id` `_eq` `X-Hasura-User-Id` | | |

   Leave the **public** role without any permission.
4. To let users delete their own account: table `auth.users` → Edit Permissions, role **user**,
   Delete with check `id` `_eq` `X-Hasura-User-Id`. Without this the app still deletes the
   synced progress but reports that the account itself remains.
5. Email confirmation is on by default and works on the free plan: a new user gets an email
   and must click the link before signing in. The link ends on the project's **Client URL**
   (Auth settings), so set that to the deployed site, or switch **Require Verified Emails**
   off under Sign-In Methods → Email and Password. The app handles both.

Notes on the free plan: a project is paused after one week of inactivity and is woken from the
Nhost dashboard. The app treats a paused project like being offline.

### Counting visits

Optional: one number per day that shows whether anyone uses the site. Until this is set up, the
app's requests are refused and nothing is counted.

1. SQL Editor: paste `backend/nhost-visits.sql`, keep **Track this** on, run.
2. `fretsense_visit` → Edit Permissions, role **public**, Insert: **Without any checks**, column
   `n`. Give no other permission, and none at all on `fretsense_visits_daily`.
3. Read the numbers in the table `fretsense_visits_daily`. Days are in UTC.

The number is page loads, not people. Signed-in visits are not counted, so staying signed in
keeps your own out. Some bots are counted, and since the endpoint is open to everyone, someone
could inflate the number. Whoever uses the app with an account shows up as a row in
`fretsense_progress` instead.

### Using another backend

Only `src/sync/nhostAdapter.ts` knows about Nhost. To switch, write another file that implements
the `SyncBackend` interface in `src/sync/types.ts` (sign up, sign in, sign out, current user,
pull, push, delete account, count a visit) and return it from `src/sync/backend.ts`. The stored document is the
`SyncDoc` type in `src/sync/merge.ts`; any store that keeps one JSON document per user will do.

## Deploying

The footer of every page and the About page show the version from `package.json` and, when git is available
at build time, the short commit hash (`build-info.js`, passed in through Vite's `define`).

The app is a static site. `.github/workflows/deploy.yml` tests, builds and publishes it to
GitHub Pages on every push to `main`. Pages serves over HTTPS, which browsers require for
microphone access.

## License

MIT, see [LICENSE](LICENSE).

## Ideas for later

- Scale positions across two octaves in order (1 to 8 and back), and modes of the major scale.
- Frets 13 and up.
- Intervals from a moving root ("a major 3rd above this note, on the next string").
