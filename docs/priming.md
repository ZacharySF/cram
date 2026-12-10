# Priming: "Find what you know"

A short adaptive session, run full screen from the map, that finds what the learner already knows so teaching and the plan are
sized to them. Contract types: `Familiarity`, `Prior`, `PriorSource`, `PrimingStatus`, `PrimingSession`, … in
`crates/contract/src/lib.rs` (§ priming); `Unit.prior`, `Course.priming`, `PlanItemKind::{Prime, ProveIt}`,
`Event::PrimingChanged`.

## Backwards compatibility (hard requirement)

Existing data must keep working and gain priming:

- Migration `003_priming.sql` only **adds**: `units.prior_json TEXT NULL`, `courses.priming TEXT NOT NULL DEFAULT
  'notStarted'`, and new tables (`priming_sessions`, `priming_questions`, `priming_answers`). No column changes or
  drops; old rows read as `prior = None`, `priming = NotStarted`.
- `prior = None` behaves exactly as before (a New unit, full plan time, normal checkpoint). A course that is never
  primed or is Skipped plans identically to today, plus at most one `Prime` suggestion.
- An existing course with units and `priming = NotStarted` is offered priming (map card, the map's own button,
  Begin, palette), even with progress: the session then only has the unproven rest to ask (mastered and tested-out
  units start settled). For existing courses the question bank is written when the learner presses Start (no silent
  agent spend).
- Units with real progress are never downgraded by priming: a unit that is mastered or tested out keeps that; cards
  with `reps > 0` keep their memory. Priming only sets `prior` and seeds cards that were never reviewed.
- Sharing: `prior` and priming sessions are progress, so they're never exported; bundles are unchanged. An imported
  course arrives `NotStarted`, and the import result screen offers priming.
- Verified on a copy of the real library (`~/.local/share/cram/cram.db`, course MATH 151, 26 units, 148 cards): the
  migration applies, the course loads, its plan is unchanged before priming, and a full priming run works on it.
  Never run tests against the real data dir; copy it to a temp `--data`.

## Core (`cram-core::priming`, pure, deterministic)

```rust
pub struct BankQuestion { pub id: Id, pub unit_id: Id, pub tier: PrimingTier, pub kind: QuestionKind,
    pub prompt: String, pub choices: Vec<String>, pub answer: String, pub tolerance: f64,
    pub explanation: String, pub objective: String }
pub struct Outcome { pub question_id: Id, pub correct: bool, pub confidence: Option<Confidence>, pub dont_know: bool, pub not_sure: bool }

/// Initial beliefs: mastered/tested-out units start settled Known (source Proven); everything else unknown.
pub fn start(view: &CourseView, scope: &[Id]) -> Vec<UnitBelief>;
/// Grades a bank question instantly (reuse quiz::auto_grade; Mcq/TrueFalse/Numeric only).
pub fn grade(q: &BankQuestion, response: &str) -> bool;
/// Applies one answer and propagates through the prerequisite graph (rules below).
pub fn update(beliefs: &mut [UnitBelief], view: &CourseView, q: &BankQuestion, o: &Outcome);
/// The next question, or None when every unit in scope is settled or the cap is hit.
pub fn next(beliefs: &[UnitBelief], view: &CourseView, bank: &[BankQuestion], asked: &[Id]) -> Option<Id>;
pub fn remaining_estimate(beliefs: &[UnitBelief], view: &CourseView) -> u32;
/// Final priors: unsettled/unreached units become New with source Unreached.
pub fn finish(beliefs: &[UnitBelief], now: Ms) -> Vec<(Id, Prior)>;
/// Plan learning minutes for a set of priors (used for plan_minutes_before/now).
pub fn learning_minutes(view: &CourseView, priors: &[(Id, Option<Familiarity>)]) -> u32;
/// "How confident were you?" (1–10) read as the three levels the rules use: 1–3 Guess, 4–6 Unsure, 7–10 Sure.
pub fn confidence(sure: u8) -> Confidence;
```

Rules (per unit, tiers asked in the order Core → Recall or Stretch):
- **Core correct + Sure** → Known, settled (source Asked). Every unsettled ancestor → Known, settled, source Inferred.
- **Core correct + Guess/Unsure** → ask Stretch next; Stretch correct → Known; Stretch wrong → Partial (missed = the
  stretch question's objective). If no Stretch exists → Partial.
- **Core wrong** → ask Recall; Recall correct → Partial (missed = core objective); Recall wrong → New.
- **"I haven't learned this" or Recall wrong** → New, settled; every unsettled descendant → New, settled, Inferred.
- **"Not sure"** (seen it, can't answer it; weaker than a wrong answer, stronger than not learned) → Partial, settled,
  missing that question's objective (plus the Core one when it answers the Recall after a Core miss); spreads nowhere.
- **Sure + wrong** anywhere → recorded as a confident miss; the unit can't be Known from inference.
- Inferred units can still be asked if the session has budget, but `next` prefers unasked, unsettled units.
- `next` picks the unsettled unit maximizing `weight × (1 + unsettled ancestors + unsettled descendants)` (it settles the
  most), ties broken by topo position nearest the middle of its chain, then id; asks that unit's next tier.
- Cap: `max(8, ceil(1.6 × sqrt(units in scope)) × 3)`, never more than 2 × units. 26 units → ≤ 27 questions; typical 12–20.
- Missing bank questions for a unit: skip that tier; a unit with no questions at all stays unsettled (→ Unreached/New).

## Effects of priors (core, used by server)

- `graph::unit_states`: a unit whose prior is `Known` counts as satisfied for gating (its dependents unlock), status
  `Ready` until the Prove it quiz passes (→ `tested_out = true`, Mastered). `Partial`/`New`: unchanged rules.
- `plan::build`:
  - Course `priming = NotStarted` with ≥ 1 unit that is neither mastered nor tested out: a `Prime` item (10 min,
    not counted toward the fit) first on today, whether or not some units are started or cards reviewed.
  - Known units (prior Known, not yet tested out): no Learn; one `ProveIt` item (5 min × units, min 10) on today or
    tomorrow, whichever has room; if the quiz already exists and is unfinished it is that quiz.
  - Partial: Learn time `max(10, round(0.4 × est))`, title "Refresh: <unit>"; checkpoint as normal.
  - New / None: unchanged.
- `fsrs::seed_known(mem: &Memory, now: Ms, p: &Params, exam: Option<Ms>, fuzz_seed: u64) -> Memory`: for a card with
  `reps == 0` in a Known unit, the memory after one Good review at `now` (phase Review), so it comes back spaced, not
  daily. Partial/New cards are untouched.

## Server

Migration 003 as above; 007 adds `priming_answers.sure` (1–10, NULL when not given) and
`priming_questions.flagged`; 010 adds `priming_answers.note` ('' when none). Endpoints (`/api`):

| Method & path | Body → Response |
|---|---|
| POST `/courses/:id/priming` | `StartPriming` → `PrimingSession` (Preparing while the bank is written, then Ready with `current`) |
| GET `/courses/:id/priming` | → `PrimingSession \| null` (the open session, for resuming after reload) |
| GET `/priming/:id` | → `PrimingSession` |
| POST `/priming/:id/answer` | `PrimingAnswer` → `PrimingSession` with `feedback` (right or wrong, the answer key, the explanation); not counted yet, and no other answer is taken until its confidence |
| POST `/priming/:id/confidence` | `PrimingConfidence` (`sure` 1–10 or null, optional `note` up to 2000 characters, trimmed) → `PrimingSession` (the answer counts with that confidence; next `current`) |
| POST `/priming/:id/flag` | `FlagPrimingQuestion` → `PrimingSession` (the question is withdrawn and never asked again; an answer to it still waiting is dropped) |
| POST `/priming/:id/rate` | `SelfRating` → `PrimingSession` (self-sort, or correcting a unit before finishing) |
| POST `/priming/:id/finish` | → `PrimingResult` (applies priors, seeds Known cards, creates the Prove it quiz, sets course priming Done) |
| POST `/priming/:id/abandon` | → 204 (course priming back to its previous state) |
| POST `/courses/:id/priming/skip` | → `Course` (priming Skipped) |
| PATCH `/units/:id/prior` | `PriorPatch` → `Unit` (map override; Known by hand → source SelfRated, still needs Prove it) |

- **Question bank**: a `priming_writer` worker (new prompt `prompts/priming_writer.md`, host tool
  `submit_priming_questions`) writes, per unit, one Recall, one Core and one Stretch question (Mcq, TrueFalse or
  Numeric; Mcq preferred; distractors are real misconceptions; objective verbatim; explanation). Units are batched
  ~8 per worker, at most 2 workers at once (respect the 3-process pool), using the unit's objectives and source refs.
  The session becomes Ready as soon as the first batch lands; `next` only considers units whose bank exists; later
  batches arrive while the learner answers (`PrimingChanged`). Validation + one retry, like the quiz writer.
- **New courses**: when a Builder chat finishes its turn and the course is NotStarted, prefetch the bank in the
  background (the "your map's ready" card then starts instantly). Existing courses: written on Start.
- **Confidence after the feedback**: an answer is stored at once (graded, `sure` NULL) but moves no belief until
  `confidence` arrives; until then it is the session's `feedback` (a reload shows it again). **Good enough** while it
  shows counts it with no confidence. Stored `confidence` is `cram_core::priming::confidence(sure)`, so confident
  misses and the rules above read Sure as 7–10.
- **Flags**: a flagged question stays in the bank (`flagged = 1`) but is never fresh, so no session asks it again.
  When it was its unit's last fresh question and the session still needs the unit, the unit is rewritten at once,
  and every writer sees the unit's flagged prompts as "don't repeat these".
- **Self-sort**: mode SelfSort (or no agents): no bank; the session lists units; `rate` sets them (source SelfRated).
- **Finish**: write priors for units in scope (skipping mastered/tested-out ones; a unit this session never reached
  keeps the level an earlier session or the learner gave it, so stopping a second session early never wipes the
  first), seed Known units' never-reviewed cards, create a `Placement`-kind quiz titled "Prove it" over the Known
  units (2 questions per unit, Mcq/Numeric/Short, Immediate feedback off, pass mark = course mastery threshold) via
  the existing quiz writer, and return the result.
- **Prove it grading is per unit**: on finish of a quiz titled/flagged Prove it, each unit with score ≥ threshold →
  `tested_out = true`, prior source Proven; below → prior Partial with the missed objectives, its seeded cards that
  are still unreviewed since seeding reset to New. (Add a `prove_it` boolean column on quizzes rather than matching the title.)
- **Tutor**: `unit_detail` includes `prior` (level, missed objectives) and the unit's confident misses; tutor prompt:
  Partial → teach only the missed objectives, then the checkpoint; New with a priming answer → skip the opening probe
  (it's done); confident misses → start there.
- **Builder**: after `create_units` on a NotStarted course, its final message ends with the offer (the UI shows the card).
- Events: `PrimingChanged` on every session change; `GraphChanged`/`PlanChanged`/`CardsChanged` on finish and prior patches.

## UI

- **Offer**: on the map of a NotStarted course with units: a card "The map's ready. Before I plan, let's find what
  you already know. About 10 minutes." with **Start** and **Skip, teach me everything**. On a course with progress
  it reads "You've started some of this. Find what you know for the rest, about N minutes." (N from the units left).
  Its cross hides it for the tab; an import ("Add to my CRAM" lands on the map with the card; the notice carries a
  **Find what you know** action) or an applied share update brings it back. Begin's first step is the `Prime` plan
  item.
- **Always there**: the map's top-right actions hold **Find what you know** (resumes an open session) or, once
  priming is Done, **Check what I still know**, next to Add unit. Key `F` on any course screen; the palette lists it
  with the key.
- **Session**: full screen at `/c/[id]/prime`, a focus mode like Review: no course chrome, a thin progress line
  with the count, **×** or Esc back to the map (an open session keeps going and resumes there from any way in). One
  centred column with the question large, on two slides. Slide 1: the question alone, **Flag** top right, keys 1–4
  choose (choices as large rows; a number answer is one big field), Enter answers, and side by side, the same size,
  **Not sure** (key N; `PrimingAnswer.notSure`) and **I haven't learned this yet** (key 0); no confidence yet. Slide
  2: right or wrong (or Not sure / Not learned yet), the answer and why, and in the same section "How confident were
  you?" on a 1–10 slider (`SureSlider`: the palette's a1 → a2 → a3 sweep, keys 1–9 and 0 = 10, "7 / 10"; not after
  Not sure or not learned), and under it "What did you know, and what didn't you?" (after "I haven't learned this
  yet": "What have you seen of this?"; after Not sure: "What part were you unsure about?"), an optional note the
  tutor reads in `unit_detail` (`note` and `notSure` on `primingAnswers`, `note` on
  `primingConfidentMisses`); while typing in it digits and Enter are text, Ctrl/Cmd Enter is Next, Esc leaves it.
  Then **Next** (Enter). Flag on either slide marks it Flagged and holds it on screen until Next. The foot:
  "About N more", the live line "Plan: 14 h → 8 h 40 min so far", **Good enough, plan with this** at any time, and
  **Stop** (drops the session). Preparing: a Loader and "Writing questions for 26 units…", first question as soon as
  ready. Reload resumes the open session (on slide 2 if an answer waits for its confidence). Once nothing is left
  to ask, the units in scope are listed with their levels to change any before planning.
- **Self-sort**: the same screen; each unit with its objectives and Know it / Some / New buttons, in topo order,
  with the same foot.
- **Result**: the same screen: how the units sorted, the plan change in one line (+ ready-by dates when there's an
  exam), "You were sure about these and they were off" with answer + explanation, **Change a unit's level** (the
  list again), **Go to my plan** / **Back to the map**, and, if any Known, "Prove it is on your plan for
  today/tomorrow". Back on the map, units show their priors (knew it / refresher).
- **Unit drawer**: shows the prior in words ("You knew most of this; the refresher covers: …") and a control to change
  it; "Check what I still know" on a unit or branch starts a scoped session.
- Fixture: every route works on `?fixture=1`.
