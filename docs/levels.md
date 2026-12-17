# Levels

Every unit has a level from 0 to 5 on five steps. A unit at level *n* has cleared *n* steps and works on step *n + 1*.
The rule is in `cram_core::levels`. The server records first tries and keeps each unit's standing (`levels.rs`,
migration `032_levels.sql`). The web shows the steps as a staircase (`components/levels/Staircase.svelte`) on the unit
page and on a finished quiz's results, one per unit the quiz touched.

| Step | Name | What its questions ask |
|---|---|---|
| 1 | Know it | Recall or recognise the unit's facts, definitions and rules in one step |
| 2 | Do it | Use one skill on a standard case, as taught, in one or two steps |
| 3 | Twist it | The same skill in a new look: from a graph, table or words, run backwards, spot the error, choose the method |
| 4 | Combine it | One problem that needs this unit with a unit it builds on, three to five steps |
| 5 | Exam it | Exam level, with an edge case to watch, or explaining why a step works as if teaching it |

## What counts as a first try

- **Quiz answers.** Each graded answer counts once, when the quiz settles. Pretest and Placement quizzes don't count,
  because they measure what was known before learning. A question counts at the step its kind and difficulty ask for
  (`levels::demand`). Picking and recall kinds sit at their difficulty (1–3). Number, explain and problem questions
  count one step higher. A mock exam's questions count one more again. A "Quiz me" quiz counts at the step it was
  written for, and a question CRAM made counts at the step it was made at.
- **Chat question cards.** A card with a key counts once, on each unit its chat is on (a card CRAM made counts on its
  own unit only). A choice card counts at step 1, a typed card at step 2. Explain-back and stuck replies can't be
  graded, so they don't count.
- **Card reviews.** The first review of a card on a given day counts, at step 1 (a problem card at step 2). Any grade but
  Again is right. A missed review needs no twin, because FSRS brings the card back by itself.
- **Right** means fully right. Half right, partly right, "Not sure" and "I don't know" count as not yet.
- **Flagged questions don't count.** A quiz question flagged as wrong or unclear is no first try and gets no twin (a
  flagged twin is dropped, so its miss gets a fresh one); a flagged chat card's first try is forgotten, with the twins
  it queued, until the flag comes off. Neither gets a "New one like this". See architecture.md "Flagged questions".
- **From memory** means on a later day than the unit was last taught (the latest tutor or guide message in a chat on
  it), or a unit never taught in CRAM. A card review is always from memory.

## Moving up

A unit moves up one step when all of these hold for its first tries since its level last changed, counting only tries
whose step is above the unit's level:

1. 3 of the last 4 are right;
2. at least one of those right answers came from memory;
3. every miss since the level changed has been fixed by a fresh twin answered right first try. A sure-but-wrong miss
   also needs a second right twin on a later day than the first.

A quiz's answers all count before the rule runs, so a miss late in a quiz holds the unit back as much as an early one.
A unit moves up at most one step per quiz.

**Dropping.** A first-try miss after 3 or more days with no try on the unit is a missed surprise review. It drops the
unit one step, at most once a day, never below 0.

**Always the learner's choice.** *Move up anyway* moves the unit up one step now. *Stay here* keeps CRAM from moving
it up by itself; the staircase then says when the rule is met, and pressing Stay here again lets the rule move it.

## Twins

Every first-try miss queues a twin: a new question on the same skill and objective, at the same step, with new numbers
or a new setting. A miss on a twin queues another twin of the original miss. After the first right twin of a sure miss,
a second twin is queued for the next day. Twins are made one at a time in the background. Ready twins go after the own
questions of the unit's next written quiz, and **Fix** on the staircase opens a quiz of the ready twins at once. When a
twin can't be made (the maker failed or never agreed), the miss gets another at the next start of the queue, up to
three twins per miss; after that, *Move up anyway* is the way on.

## New one like this

The ⋯ on every quiz question and every chat question card offers **New one like this** (same step) and **Harder one**
(the next step's demand). The question maker (`levels/maker.rs`, prompts `question_maker.md` and `solver.md`) works in
four steps:

1. A writer drafts one question with `submit_question`. It sees the unit, the step, the question it is made from and
   the unit's seen list.
2. The seen list turns away a repeat: the same words and numbers, or a rewording that keeps the numbers
   (`levels::repeats`). The writer gets one chance to fix that.
3. A second agent solves the draft with `submit_solution`, seeing only the question and choices. CRAM compares the
   answers with `auto_grade`, or for written-out answers asks the grader.
4. If the answers disagree, or the solver says the question can't be answered, the draft is thrown out and written once
   more. If the second draft fails too, no question is made.

In a quiz the new question goes right after the one it was made from, and the progress shows under that question. In
a chat it is asked as a new card, under a note that is updated in place. Answers to a made chat card go to CRAM, not
the tutor. Every question a unit shows (written quizzes, made questions) goes on its seen list.
