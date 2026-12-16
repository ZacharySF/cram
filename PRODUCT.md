# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(A SvelteKit static SPA served by the local `cram` binary on 127.0.0.1:7357, or inside the Linux desktop app; opened in Glide/Firefox on the Linux laptop, and from the iPhone over the tailnet.)

## Stack

Svelte 5 + SvelteKit 3 (`adapter-static`, `ssr = false`), Vite 8, plain CSS with tokens, generated TypeScript bindings from the Rust `contract` crate. Rust core (`cram-core`) and server (`cram-server`, axum + SQLite). Agents are omp RPC sessions.

## Users

One user first: a Texas A&M electrical and computer engineering student (has ADHD) reviewing for finals and keeping courses in memory between them. Courses like MATH 251, PHYS 206, ECEN 214, CHEM 107, ENGR 102. Studies on a laptop with keyboard and pen, sometimes on an iPhone.

## Product Purpose

Drop in a syllabus and textbooks, set the exam date, and CRAM builds a map of units with prerequisites, teaches each with an agent, and keeps everything in memory with exam-aware spaced repetition: it only asks about something when you're about to forget it. Checkpoint quizzes gate the next unit. A plan from today to the exam says what to do each day. Success: the user opens CRAM instead of rereading slides, finishes the plan, and walks into the exam with recall above target on every unit.

## Positioning

Not a flashcard app and not a chatbot: a study map where every unit, card, quiz and agent conversation is a node, and the schedule is computed from memory models and the exam date. Agents (omp) build the map, teach, write quizzes and grade explanations; the learner can branch a chat from any selected sentence.

## Operating Context

Late-night and pre-exam sessions, often tired and anxious; long sessions on a laptop, short reviews on the phone. Keyboard-first (Space to begin, 1/2 to grade, `/` to open the agent dock, `[` to fold the sidebar).

## Capabilities and Constraints

- Must just work: one screen to create a course; the map builds itself while you watch; one Begin for today.
- Calm under pressure: no guilt counters, no due counts anywhere (not next to Review, Begin or What's next), no red for overdue, numbers only where they help a decision (days to exam, what's left today); the plan never shows hours or minutes and adjusts by itself when a day goes long or short.
- Every agent action visible as a quiet line; the learner can stop or redirect any agent.
- Works without agents (manual units/cards, reviews, plan) when omp is unavailable.
- Works without an account, offline, forever.

## Brand Commitments

Name: **CRAM** (all caps). Mark: the **CRAM mark**, a heavy C whose lower jaw dissolves in ordered Bayer dither (coral → apricot → sky) with the exam as a solid dot in its mouth, plus a coral rounded tile variant; every size, icon, favicon and lockup lives in `brand/`, drawn by one file (`brand/cram-mark.js`). It sits on Home, the sidebar, the import page, sign-in, the favicon and the desktop app icon. Visual world: Puppy's dithered lab (dark square panes, hairlines, ordered Bayer/blue-noise dither as the only gradient, Geist Mono + Geist Pixel + Hanken Grotesk, oklch palettes Dusk/Ember/Tide/Moss/Plum picked from live previews in Profile → Look, with an accent the learner may pick and a separate chat colour, always rendered through the dither; a course can wear a palette of its own, inside it and on its pane on Home), kitty's restraint (black, inverted primary, quiet chrome), learnharness's study surfaces (confidence rail, thinking fields, plan DAG, side threads from selections). Controls are squares with slightly rounded corners (about 4 px); checkboxes and switches match; hover and selected states are dither in a strip under the words, never a flat fill. No pills, no round chips, no Inter, no Fredoka. Not the stack field-terminal style, not frosted glass.

## Evidence on Hand

docs/research/kitty-frontend.md, docs/research/learnharness.md; Puppy lab source at ~/Projects/Puppy/packages/ui/src/lib/lab and route /lab.

## Product Principles

1. One obvious next step.
2. Ask only at the forgetting point.
3. Prove it before moving on.
4. The agent works in the open.
5. No guilt.

## Decisions (Michael, December 2026)

- **Accounts are optional.** Home shows courses first; sign-in is offered once, with "Use without an account" at equal weight, and never nags after. Signing in is a device sign-in (a short code typed at cram.songseeker.cc/link on any device), so it works in the desktop app and on the phone. "Go offline" works any time. Findable by email is off by default; friends add each other with invite codes. Nothing from the profile made on this computer goes online without asking.
- **The CRAM mark** (above) replaces the type-only wordmark.
- **Rounded-square controls** (about 4 px), with dither for hover and selected: Zachary's layout, our look.
- **One Begin.** Begin continues the last unfinished thing, else starts today's next planned step. Its arrow opens What's next (the units open now and the ones a step away), which never repeats what Begin offers.
- **No counts** next to Review, Begin or anything else; review sessions show only a dithered progress line.
- **Multiple choice by default, Mixed by choice.** Learning questions are multiple choice (fast, college-like); the course's Question types setting switches to Mixed for typed, numeric, cloze, explain and problem questions. How sure you are is asked before the reveal, on the dithered 1–10 rail.
- **The agent dock** stays on the right with tabs for open chats; sizes beside the screen, half and half, and full screen; `/` opens it. Find what you know runs in it while the map colours itself.
- **Struggling, not flagging.** "I'm struggling with this" raises the unit's priority in the plan and tells the tutor where to start; it never marks the question as bad.
- **Effort** names how hard the agents think (Low / Medium / Normal / Extra high / Max, Normal being omp's usual level), so it doesn't clash with "Your thinking".

## Accessibility & Inclusion

ADHD: short sessions with a clear stop, no backlog counts, no alarm colors. Full keyboard operation, visible focus, reduced-motion (dither dissolves become instant), text contrast ≥ 4.5:1 on panes, 44px touch targets on phone.
