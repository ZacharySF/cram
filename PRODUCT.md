# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(A SvelteKit static SPA served by the local `cram` binary on 127.0.0.1:7357; opened in Glide/Firefox on the Linux laptop, and from the iPhone over the tailnet.)

## Stack

Svelte 5 + SvelteKit 3 (`adapter-static`, `ssr = false`), Vite 8, plain CSS with tokens, generated TypeScript bindings from the Rust `contract` crate. Rust core (`cram-core`) and server (`cram-server`, axum + SQLite). Agents are omp RPC sessions.

## Users

One user first: a Texas A&M electrical and computer engineering student (has ADHD) reviewing for finals and keeping courses in memory between them. Courses like MATH 251, PHYS 206, ECEN 214, CHEM 107, ENGR 102. Studies on a laptop with keyboard and pen, sometimes on an iPhone.

## Product Purpose

Drop in a syllabus and textbooks, set the exam date, and CRAM builds a map of units with prerequisites, teaches each with an agent, and keeps everything in memory with exam-aware spaced repetition: it only asks about something when you're about to forget it. Checkpoint quizzes gate the next unit. A plan from today to the exam says what to do each day. Success: the user opens CRAM instead of rereading slides, finishes the plan, and walks into the exam with recall above target on every unit.

## Positioning

Not a flashcard app and not a chatbot: a study map where every unit, card, quiz and agent conversation is a node, and the schedule is computed from memory models and the exam date. Agents (omp) build the map, teach, write quizzes and grade explanations; the learner can branch a chat from any selected sentence.

## Operating Context

Late-night and pre-exam sessions, often tired and anxious; long sessions on a laptop, short reviews on the phone. Keyboard-first (Space to begin, 1/2 to grade, / to chat).

## Capabilities and Constraints

- Must just work: one screen to create a course; the map builds itself while you watch; one obvious "Begin" for today.
- Calm under pressure: no guilt counters, no red for overdue, numbers only where they help a decision (days to exam, minutes today).
- Every agent action visible as a quiet line; the learner can stop or redirect any agent.
- Works without agents (manual units/cards, reviews, plan) when omp is unavailable.

## Brand Commitments

Name: **CRAM** (all caps). Visual world: Puppy's dithered lab (dark square panes, hairlines, ordered Bayer/blue-noise dither as the only gradient, Geist Mono + Geist Pixel + Hanken Grotesk, oklch palettes Dusk/Ember/Tide, or one grown from a main colour the learner picks in Profile → Look, with a separate chat colour), kitty's restraint (black, inverted primary, quiet chrome), learnharness's study surfaces (confidence rail, thinking fields, plan DAG, side threads from selections). Not the stack field-terminal style, not frosted glass.

## Evidence on Hand

docs/research/kitty-frontend.md, docs/research/learnharness.md; Puppy lab source at ~/Projects/Puppy/packages/ui/src/lib/lab and route /lab.

## Product Principles

1. One obvious next step.
2. Ask only at the forgetting point.
3. Prove it before moving on.
4. The agent works in the open.
5. No guilt.

## Accessibility & Inclusion

ADHD: short sessions with a clear stop, no backlog counts, no alarm colors. Full keyboard operation, visible focus, reduced-motion (dither dissolves become instant), text contrast ≥ 4.5:1 on panes, 44px touch targets on phone.
