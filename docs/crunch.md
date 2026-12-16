# Time-aware planning ("cram for real")

Status: proposal. Replaces the fixed-ritual planner (mock 2 days out, no learning in the last 2 days, strict gating)
for every case where the time left doesn't comfortably fit the course.

## The problem

The planner thinks in calendar days and applies the same rituals regardless of time or knowledge. With MATH 151
(26 units, exam Thu 8:00, Tue 21:15, 1333 min short) it scheduled a mock exam tonight and "consolidate" tomorrow, with
zero learning, while 24 units sat locked behind strict gating. Correct for someone with a week; useless for someone
cramming, which is the product's name.

## One rule

**Spend every remaining minute where it buys the most exam points, and be honest about what's left out.**

Everything below follows from that: count real minutes, score units by points per minute, pick the best set that fits,
size each lesson to the time, and only run rituals (mock, consolidation, gating) when they pay for themselves.

## 1. Count usable minutes, not days

`usable = study minutes between now and the exam, minus sleep, minus a 15-minute buffer before the exam`

- Per day: at most 4 h (a cram day's worth; there is no daily time setting), clipped to the hours actually left in that
  day. Exam morning is not capped.
- New settings (defaults): `bedtime` 23:30, `wake` 07:30. Sleep is never planned over. The night before the exam is
  protected (≥ 7 h unless the learner explicitly picks "all night", which warns once and is respected).
- A cram session (Begin a session on the Cram screen and the plan, "Study now" in the palette) asks **"How long do
  you have right now?"** (15 min · 30 min · 1 h · 2 h · until bed), defaulting to the plan's number for today. The
  answer sizes the session; it never changes settings. The sidebar's Begin doesn't ask: it Continues the last
  unfinished thing (a tutor lesson, a review, a quiz, Find what you know, an open session), else Begins today's first
  open plan item (Learn: the first unit, with the tutor). The arrow inside Begin opens What's next: the units open now
  (by the server's unit status, so Auto unlocking is respected) in the planner's order, and the ones a step away.

## 2. Score units by points per minute

For each unit not yet mastered:

```
gap      = 1.0 new / no prior · 0.5 partial · 0.15 known (unproven) · (1 − recall) if mastered but fading
value    = weight × gap × (1 + 0.5 × share of selected units that depend on it)
cost     = lesson minutes at the chosen depth (§4) + quick refreshers for unmet prerequisites (§3)
density  = value / cost
```

**Every unit gets at least a once-over before the exam.** Selection decides *depth*, not whether a unit appears:

1. **Floor:** reserve a **once-over** for every unit not yet mastered/known: ~6 min (8 for weight 3) of essentials:
   its cram-sheet section, one worked example, two recall cards. Units the learner marked Not on my exam are excluded.
2. **Deepen:** spend the remaining minutes upgrading units to condensed, then full, in density order (pins first),
   recomputing densities as prerequisites are pulled in.
3. **Only if even the floor doesn't fit** (Last look, or `U` < the sum of once-overs): once-overs go in density order
   and the rest are listed as skipped.

Output: each unit's **depth** (once-over / condensed / full), units in learning order, any **skipped** units, and
**coverage** = Σ weight×gap covered (once-over counts 0.4, condensed 0.8, full 1.0) / Σ weight×gap of everything not
yet known, shown as a percentage of "what's left on the exam".

Learner overrides (persist per course, never shared): **Must cover** pins a unit, **Not on my exam** excludes it.
Pins are honored first; excluded units never appear.

## 3. Gating that bends

New gating mode **Auto** (the new default):
- When the plan fits with ≥ 4 days left: behaves exactly like Strict.
- When it doesn't fit, or < 4 days are left: a selected unit is never locked. Its unmet prerequisites become a
  2–5 minute **refresher** inside the tutor's lesson (just-in-time prerequisite), costed into the unit.

Strict and Soft stay available.

## 4. Lessons sized to the time

| Depth | When | Tutor does |
|---|---|---|
| Full | plan fits with slack | outline, explanation, worked example, faded, independent, explain-back |
| Condensed | the default when triaging | one explanation, one worked example, one problem, cards for what was missed |
| Essentials | under ~2 h left, or a low-density unit kept for coverage | the formula/method skeleton, one example, two recall cards |

The tutor receives `depth`, the minute budget for the unit, and the refreshers to fold in (prompt + `unit_detail`).
Its lesson outline must fit the budget. The lesson plan shows "about N min".

## 5. Modes (what rituals run)

Mode depends on usable minutes `U` and the number of nights `N` before the exam:

| Mode | When | Shape |
|---|---|---|
| **Last look** | `U < 60` or the exam starts in < 90 min | No new topics. The **cram sheet** (§6) for the highest-value units, then rapid recall on their cards and your confident misses. |
| **Sprint** | `N = 0`, `U ≥ 60` | A once-over of every unit first when it fits, then the top units by density in condensed lessons, recall block every ~25 min, a 5-min break each 50 min, a 10-min recap at the end, then the last look in the final 20 min. |
| **One night** | `N = 1` | Once-overs of every unit across tonight and the morning before deeper work, sprint blocks, ending tonight with a 10-min recall of tonight's units before bed. Bedtime protected. Morning: a 20-min warm-up (recall + cram sheet) if there are ≥ 2 h between waking and the exam. |
| **Short** | `N = 2–3` | Once-overs of every unit early, then deepen by density across days; spaced reviews of earlier days' units each day; a **mini mock** (10–15 questions over covered units) the evening before, only if ≥ 60% of selected units are learned by then; last-morning warm-up. |
| **Full** | `N ≥ 4` | The adaptive day-by-day planner (docs/architecture.md "Planner": what is left spread evenly over the days left, prereq order, checkpoints, mock `mockExamDaysBefore` days out, consolidation, no new learning in the last 2 days). With no time budget it always fits. |

After the exam: **After** mode. The course asks once: "Another exam coming?" (set a new date) · "Keep it fresh"
(maintenance reviews, no learning) · "Archive". Nothing is deleted.

No exam date: Open mode, the adaptive planner's rolling 14 days at a steady 2 units a day.

## 6. The cram sheet

A one-page, agent-written sheet per course (or scope): for each high-value unit, the formulas, the method skeleton,
the traps, plus the learner's own confident misses. Written by a `sheet_writer` worker from units, cards and sources;
cached with the unit-content hash (like priming questions) and rewritten when units change. Without agents, a plain
sheet is assembled from the units' card backs. Readable on the phone, printable. Last look opens it first.

## 7. Reviews during a crunch

- The review queue is scoped to covered units; cards of skipped units are not scheduled before the exam (not deleted,
  not counted as overdue; they return in After/Keep-it-fresh).
- Cards made during tonight's lessons enter learning steps immediately and come back inside the same session.
- FSRS's exam cap stays: every covered card gets one review in the last 36 h.

## 8. The cram session (what Begin a session starts)

```
Begin a session → "How long do you have right now?" → session timeline
  ├─ Learn: Chain rule (condensed, 25 min)       ← tutor chat, budgeted
  ├─ Recall: 5 min (cards from what you just did + due)
  ├─ Learn: Implicit differentiation (condensed, 20 min)
  ├─ Break 5 min
  ├─ Learn: Related rates (essentials, 15 min)
  └─ Recap: 10 min
```

Stored as a `CramSession` (start, budget, blocks, progress) so a reload resumes. Overrunning a block re-plans the rest
of the session in place; finishing early pulls the next unit forward. Stop any time; the plan updates.

## 9. The plan view

A timeline from now to the exam (Tonight · Tomorrow · Exam morning), each block with its minutes, the bedtime line,
and two lists: **Covering** (with coverage %) and **Skipping** (with Must cover / Not on my exam). One line at the top
in plain words: "You have about 9 h before Thursday 8:00. Covering these 9 units gets you the most; the other 17 you'll
skip." Plus **"What one more hour buys"**: the next unit by density.

## 10. Existing courses (MATH 151 and imported ones)

Nothing to do for the learner; the plan is computed, not stored.

- **Data:** additive migration only: `courses.bedtime`, `courses.wake` (defaults), `course_unit_flags` (pin/exclude),
  `cram_sessions`, `cram_sheets`. (Day overrides and the daily minutes were removed later, migration 027.)
- **Gating:** existing courses are on Strict because it was the only default; they're moved to **Auto** once, with a
  one-line notice on the map: "Prerequisites now open up when time is short. Change it in Settings." (undo inline).
- **What CRAM already knows is used directly:** priming priors (Known units cost almost nothing), mastery, card recall,
  checkpoint and Prove it results, confident misses (they go on the cram sheet).
- **In-flight work:** open tutor chats continue (a covered unit's block says "continue"); an unfinished Prove it quiz
  stays and is scheduled only if its units are worth it; an existing mock quiz stays in Quizzes.
- **Plans that already fit with ≥ 4 days are identical to today's** (snapshot test). Only courses that are short on
  time change.
- **Imported/shared courses:** the plan is local; nothing about it is shared.

MATH 151 tonight (Tue 21:15, bed 23:30, exam Thu 8:00): mode Short (2 nights: tonight and Wed). Usable ≈ 2 h tonight +
~10 h Wednesday. Floor: a once-over of all ~24 unlearned units ≈ 2.5–3 h, so vectors and limits are covered briefly.
Then the weight-3 post-midterm units (chain rule, product and quotient rules, implicit differentiation, related rates,
extreme values, increasing/decreasing and concavity, optimization, antiderivatives, FTC, u-substitution) are deepened
to condensed lessons, prerequisite-aware. Mini mock Wednesday evening if ≥ 60% are learned, warm-up Thursday 6:45.

## 11. Contract (additive)

- `Plan`: `mode`, `usableMinutes`, `coverage`, `covered: Id[]`, `skipped: Id[]`, `headline`, `oneMoreHour: Id | null`,
  `bedtime`/`wake` lines in `PlanDay`.
- `PlanItemKind`: `Sprint`, `Recap`, `LastLook`, `Warmup`, `MiniMock`, `Break`.
- `CourseSettings`: `gating` gains `Auto`; `bedtime`, `wake` (`HH:MM`).
- `CramSession`, `CramBlock`, `StartCram { minutes }`, `CramSheet`, `UnitFlag`.
- Endpoints: `POST /courses/:id/cram` (start, with minutes) · `GET /courses/:id/cram` · `POST /cram/:id/block/:i/done`
  · `POST /cram/:id/stop` · `GET /courses/:id/sheet` (+ regenerate) · `PUT /units/:id/flag`.

## 12. Build order

1. **Core** (pure, tested): usable minutes, scoring and selection, Auto gating, modes and rituals, session blocks,
   review scoping. Tests: one per mode with a fixed clock; MATH 151 snapshot; full-mode-fits = today's plan exactly.
2. **Server:** migration, settings, sessions, flags, review scoping, tutor depth/budget/refresher in prompt +
   `unit_detail`, sheet writer.
3. **UI:** Begin's "how long", the session runner (timeline, block timer, break, recap), plan timeline with covering /
   skipping / one more hour, cram sheet view, settings (bedtime, wake, gating Auto), the one-time gating notice.
4. **Verify** on a snapshot of the live library with the real clock: plan, a 1-hour session with a real tutor, the
   sheet; then deploy with a backup.

Roughly 3–4 hours of agent work. Slice 1 plus Begin's "how long" can be live in about an hour.
