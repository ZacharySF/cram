// "How you learn": the system that decides how CRAM teaches, how he finds his style (no sliders), and what replaces the
// dials page. Research: /tmp/cram-research/learning-style.md; his reference for the finders is tamu-etam.
import type { LabOption, LabSection } from '../../types.ts';
import { RECIPES } from './data.ts';
import Chat from './Chat.svelte';
import Chip from './Chip.svelte';
import Comfort from './Comfort.svelte';
import FindAscii from './FindAscii.svelte';
import FindBuild from './FindBuild.svelte';
import FindDeck from './FindDeck.svelte';
import FindRules from './FindRules.svelte';
import FindTaste from './FindTaste.svelte';
import FindThisThat from './FindThisThat.svelte';
import FindTutor from './FindTutor.svelte';
import FindZero from './FindZero.svelte';
import RecipeCard from './RecipeCard.svelte';
import Strip from './Strip.svelte';
import YouPage from './YouPage.svelte';

const L = 'ABCDEFGHIJKL';

/** A system option: an explanation with a strip of its steps above it. */
const sys = (o: Omit<LabOption, 'diagram' | 'props'> & { steps: string[] }): LabOption => {
	const { steps, ...rest } = o;
	return { ...rest, diagram: Strip, props: { steps } };
};

/** A Jane Street idea: an explanation with a two- or three-line tutor exchange above it. */
const js = (o: Omit<LabOption, 'diagram' | 'props'> & { chat: string[] }): LabOption => {
	const { chat, ...rest } = o;
	return { ...rest, diagram: Chat, props: { lines: chat } };
};

const section: LabSection = {
	id: 'learning',
	title: 'How you learn',
	blurb: 'No sliders: who decides how CRAM teaches, and how you set it.',
	order: 1,
	questions: [
		{
			id: 'system',
			title: 'The system',
			ask: 'Which system decides how CRAM teaches you?',
			layout: 'wide',
			options: [
				sys({
					id: 'A',
					name: 'Types and dials (today)',
					why: 'The page you called horrible, kept as the baseline.',
					steps: ['Pick a type', '12 dials', 'Tutor reads them'],
					explain: {
						how: ['You pick one of six types (Tinkerer, Sparring…).', 'Twelve dials fine-tune it, now as chips instead of sliders.', 'Only the tutor chat reads it.', 'After sessions CRAM nudges the dials quietly.'],
						good: ['Already built.', 'Lots of control.'],
						bad: ['Lots to read.', 'One setting for every topic, though you know some and not others.', 'Types look like "learning styles", which studies don’t back.'],
						cost: 'Done; restyling is small.'
					}
				}),
				sys({
					id: 'B',
					name: 'Per-topic mastery',
					why: 'CRAM picks the move from what you know about each unit.',
					steps: ['What you know about this unit', '*CRAM picks the move', 'Example · problem · level up'],
					explain: {
						how: ['CRAM reads how well you know each unit from your quizzes and cards.', 'New to you: a solved example first. Half known: a problem first.', 'Got it: a harder "level up" question. Solid: quick recall.', 'A small "why this?" tag explains it, with "Teach me instead".'],
						good: ['The strongest evidence of every option.', 'Nothing to set up.', 'Works in notes and quizzes too, not only chat.'],
						bad: ['Feels like you have no say.', 'If CRAM misjudges what you know, it picks the wrong move.'],
						cost: 'Medium build.'
					}
				}),
				sys({
					id: 'C',
					name: 'Study recipes',
					why: 'You pick how a session flows, like your friend’s notes → quiz → fix → level up.',
					steps: ['Pick a recipe', 'Notes → Quiz → Fix → Level up', 'Plan follows it'],
					explain: {
						how: ['You pick a recipe from a carousel of eight.', 'A recipe is a session’s steps: Deep notes = notes, quiz, fix mistakes, level up.', 'The plan, notes, quizzes and cards all follow it.', 'CRAM suggests a switch when it sees a pattern; you tap Switch or Keep.'],
						good: ['Your routine, your call.', 'Works if you never chat.', 'Having a choice keeps you going.'],
						bad: ['A bad pick could skip review, so review is always kept in.', 'Does not adapt inside a topic on its own.'],
						cost: 'Medium to large build.'
					}
				}),
				sys({
					id: 'D',
					name: 'Plain rules plus memory',
					why: 'A short list like "Always show a picture first" that everything follows.',
					steps: ['"Always show a picture first"', 'Every part reads it', '"Remember this?"'],
					explain: {
						how: ['You keep up to 8 rules in your own words.', 'Tutor, notes, quizzes and cards all follow them.', 'Say "always start with the graph" in a chat and CRAM asks "Remember this?"', 'Nothing is saved without your tap.'],
						good: ['Says exactly what you want, nothing to read.', 'Covers tone and small habits.'],
						bad: ['No proof any one rule helps you learn.', 'Lists can bloat or contradict.'],
						cost: 'Small to medium.'
					}
				}),
				sys({
					id: 'E',
					name: 'Invisible experiments',
					why: 'CRAM tries two ways on you and keeps the one you remember better.',
					steps: ['Way A one day, B another', 'Check next-day recall', '*Keep the winner'],
					explain: {
						how: ['Where research is unsure, CRAM tries two ways on you over time.', 'It checks which one you remember better the next day.', 'It slowly favours the winner.', 'A chip says "Trying: question first today", with Pin this.'],
						good: ['Nothing to set up.', 'Learns what works for you, not for people in general.'],
						bad: ['One person gives a few tries a day: months before it learns anything.', 'Can feel random.'],
						cost: 'Large build.'
					}
				}),
				sys({
					id: 'F',
					name: 'Taste by example',
					why: 'Pick between real samples; CRAM writes like the ones you chose.',
					steps: ['3 versions of one idea', 'You keep one', 'CRAM writes like it'],
					explain: {
						how: ['CRAM shows one idea from your course three ways.', 'You keep the one you’d rather study from, three times.', 'Notes and lessons copy the style of your picks.'],
						good: ['Show, don’t tell: almost nothing to read.', 'Re-pick any time with "More like this".'],
						bad: ['People pick what feels easy, not what works.', 'A pick on one topic may not fit another.'],
						cost: 'Medium.'
					}
				}),
				sys({
					id: 'G',
					name: 'Comfort settings only',
					why: 'Read aloud, bigger text, short bursts: how things are delivered, not taught.',
					steps: ['Read aloud · Bigger text · Short bursts', 'Delivery changes'],
					explain: {
						how: ['Five big tiles: Read it to me, Bigger text, Short bursts, Calm mode, Simpler English.', 'They change how things are shown and paced, not the teaching.'],
						good: ['Strong evidence for access needs.', 'Cheap and clear.'],
						bad: ['On its own, teaching never adapts.', 'Easy to mistake for a "learning style".'],
						cost: 'Small to medium.'
					}
				}),
				sys({
					id: 'H',
					name: 'Hybrid: mastery + recipe + rules + comfort',
					why: 'The research’s pick: CRAM picks the move, you pick the routine.',
					recommended: true,
					steps: ['*CRAM: move per unit', 'You: recipe', 'You: rules + comfort', 'Chip per chat'],
					explain: {
						how: ['CRAM picks the teaching move per unit from what you know (B).', 'You pick your routine: a study recipe (C).', 'A short rules list (D) and comfort tiles (G) carry the rest.', 'The chat chip switches style for one chat; changes come as one-tap suggestions.'],
						good: ['Science where it matters, your choice where it is taste.', 'Works with or without chat.', 'One pick and a few chips replace 12 dials.'],
						bad: ['The biggest build.', 'Early in a course CRAM knows little about you yet.'],
						cost: 'Large, in stages: comfort, rules and chip first; per-unit moves next; recipes last.'
					}
				})
			]
		},
		{
			id: 'finder',
			title: 'Finding your style',
			ask: 'How should you find your style?',
			layout: 'full',
			canvas: { width: 1280, height: 760 },
			options: [
				{ id: 'A', name: 'Recipe deck', why: 'Your ETAM carousel: flick, flip to tweak, comfort tiles, reveal.', preview: FindDeck, recommended: true },
				{ id: 'B', name: 'This or that, your units', why: 'One idea taught two ways from your own courses; click the one you’d study from.', preview: FindThisThat },
				{ id: 'C', name: 'Taste test', why: 'Three mini-lessons side by side; keep one, twice.', preview: FindTaste },
				{ id: 'D', name: 'Zero questions', why: 'Just start; one row of chips after the session.', preview: FindZero },
				{ id: 'E', name: 'One question a screen', why: 'Four taps over an ASCII sky, a thinking cat, then the reveal.', preview: FindAscii },
				{ id: 'F', name: 'Build a session', why: 'Add and order steps; tonight’s minutes update live.', preview: FindBuild },
				{ id: 'G', name: 'Pick your tutor', why: 'Four ASCII characters and how strict.', preview: FindTutor },
				{ id: 'H', name: 'Swipe the rules', why: 'Yes or no on rule cards; the cat reacts.', preview: FindRules }
			]
		},
		{
			id: 'you-page',
			title: 'The page on You',
			ask: 'What should replace the dials page on You?',
			layout: 'wide',
			canvas: { width: 1200, height: 740 },
			options: [
				{ id: 'A', name: 'Recipe, rules, comfort', why: 'Three panes: your recipe and tweaks, your rules, comfort tiles.', preview: YouPage, props: { variant: 'recipe' }, recommended: true },
				{ id: 'B', name: 'One card', why: 'Everything on one compact card; Edit opens the rest.', preview: YouPage, props: { variant: 'card' } },
				{ id: 'C', name: 'This week CRAM noticed', why: 'Suggestions with their reason first; Keep is one tap.', preview: YouPage, props: { variant: 'noticed' } },
				{ id: 'D', name: 'Per course', why: 'A recipe per course with where its units stand.', preview: YouPage, props: { variant: 'courses' } }
			]
		},
		{
			id: 'recipes',
			title: 'Study recipes',
			ask: 'Which study recipes should CRAM offer? Pick all you want.',
			multi: true,
			canvas: { width: 560, height: 260 },
			options: RECIPES.map((r, i) => ({
				id: L[i],
				name: r.name,
				why: r.id === 'deep' ? 'Your friend’s: in-depth notes, no flashcards, quiz, fix, next level.' : undefined,
				preview: RecipeCard,
				props: { id: r.id }
			}))
		},
		{
			id: 'chip',
			title: 'The in-chat style chip',
			ask: 'Which chip should sit in each tutor chat?',
			canvas: { width: 560, height: 280 },
			options: [
				{ id: 'A', name: 'Today’s chip', why: 'The one you like; with the new system its list becomes Teach · Socratic · Drill · Just answer.', preview: Chip, props: { variant: 'current' }, recommended: true },
				{ id: 'B', name: 'Two halves', why: 'Style and strictness as two joined buttons.', preview: Chip, props: { variant: 'split' } },
				{ id: 'C', name: 'With "why this?"', why: 'Adds why CRAM chose this move, and "Teach me instead".', preview: Chip, props: { variant: 'why' } },
				{ id: 'D', name: 'Icon only', why: 'Just the dither square; hover names it.', preview: Chip, props: { variant: 'icon' } }
			]
		},
		{
			id: 'comfort',
			title: 'Comfort options',
			ask: 'Which comfort options should CRAM offer? Pick all you want.',
			multi: true,
			canvas: { width: 560, height: 250 },
			options: (
				[
					['read', 'Read it to me', 'Reads lessons aloud, word by word.'],
					['bigger', 'Bigger text', 'Everything a size up.'],
					['bursts', 'Short bursts', 'Sessions cut into 10-minute pieces with breaks.'],
					['calm', 'Calm mode', 'No streaks or clocks; softer wording.'],
					['plain', 'Simpler English', 'Short sentences, every term defined.'],
					['typed', 'Typed answers', 'Type the answer instead of picking one.'],
					['notimer', 'No timers', 'Quizzes never count down.'],
					['focus', 'Focus mode', 'One thing on screen at a time.']
				] as const
			).map(([kind, name, why], i) => ({ id: L[i], name, why, preview: Comfort, props: { kind } }))
		},
		{
			id: 'jane-street',
			title: 'Jane Street tutor ideas',
			ask: 'Which ideas from Jane Street’s tutor should be on by default? Pick all you want.',
			multi: true,
			options: [
				js({
					id: 'A',
					name: 'Ask before teaching',
					why: 'One line stops lessons you didn’t want.',
					chat: ['> what is a limit at infinity', 'Quick answer, or should I teach you this properly?'],
					explain: { how: ['When you ask something, CRAM checks if you want an answer or a lesson.', 'One word from you decides.'], good: ['No surprise quizzes.'], bad: ['One extra tap sometimes.'], cost: 'Tiny.' }
				}),
				js({
					id: 'B',
					name: 'Check what you know first',
					why: 'A few questions, easy to hard, before any teaching.',
					chat: ['Three quick questions first. 1: what is d/dx of y²?', '> 2y', 'Close. If y depends on x?'],
					explain: { how: ['CRAM asks 3–5 questions, easy to hard, one at a time.', 'It teaches nothing until they are done.', 'Then it starts where you actually are.'], good: ['No re-teaching what you know.'], bad: ['A few questions before anything new.'], cost: 'Small.' }
				}),
				js({
					id: 'C',
					name: 'One question at a time',
					why: 'Each message ends with the question; no hints after it.',
					chat: ['What is the slope of x² + y² = 25 at (3, 4)?'],
					explain: { how: ['The tutor asks exactly one question per message.', 'It stops right there, no hints tacked on.'], good: ['You do the thinking.'], bad: ['Slower when you just want to read.'], cost: 'Free (prompt only).' }
				}),
				js({
					id: 'D',
					name: 'Levels need proof twice',
					why: 'A unit only levels up after two checks, one from memory.',
					recommended: true,
					chat: ['Implicit differentiation: level 3 → 4.', 'Proven twice, once from memory a day later.'],
					explain: { how: ['Each unit has a level from 0 to 5.', 'It rises only after two separate right answers, one from memory.', 'Vague or half right counts as not yet.', 'A missed surprise review lowers it.'], good: ['"Mastered" really means mastered.', 'The base for per-unit teaching moves.'], bad: ['Levels rise slower.'], cost: 'Medium (ties into course progress).' }
				}),
				js({
					id: 'E',
					name: 'Five kinds of questions',
					why: 'Predict, explain why, find the flaw, apply, connect two ideas.',
					chat: ['Spot the error: “d/dx of y² is 2y.” What’s missing?', '> the y′'],
					explain: { how: ['Questions rotate through five kinds.', '"Find the flaw" shows a wrong claim to fix.', '"Connect" links two ideas, e.g. chain rule and implicit differentiation.'], good: ['Checks reasoning, not memorising.'], bad: ['Harder questions feel slower.'], cost: 'Small (tutor and quiz writer).' }
				}),
				js({
					id: 'F',
					name: 'Re-test from a new angle',
					why: 'After explaining, ask the same idea a different way.',
					chat: ['(after explaining) Now: why does the slope at (0, 5) come out 0?'],
					explain: { how: ['When CRAM has to explain, it asks right away again.', 'Same idea, different angle, so you can’t just copy the pattern.'], good: ['Proves you understood, not memorised.'], bad: ['One more question each time.'], cost: 'Free (prompt only).' }
				}),
				js({
					id: 'G',
					name: 'Surprise review',
					why: 'Older topics come back without warning.',
					chat: ['Quick one from last week: lim (2x+1)/(x−3) as x → ∞?'],
					explain: { how: ['Now and then the tutor drops in an older topic.', 'Miss it and that unit’s level drops.'], good: ['Keeps old units alive before the exam.'], bad: ['Can feel off topic.'], cost: 'Small.' }
				}),
				js({
					id: 'H',
					name: 'Level 5: teach it back',
					why: 'After mastery, an edge case and explain it to CRAM.',
					chat: ['You’ve got it. Edge case: what happens at (5, 0)?', '> slope is undefined, vertical tangent'],
					explain: { how: ['Once a unit is mastered, CRAM offers a "level up".', 'A tricky edge case, then you explain the idea back.'], good: ['Matches "move up a level of complexity".'], bad: ['Extra time on units you already pass.'], cost: 'Small.' }
				}),
				js({
					id: 'I',
					name: 'Final mixed test',
					why: 'One question per part plus one that joins them.',
					chat: ['Unit test: 6 questions, one per part, one problem that uses them all.'],
					explain: { how: ['A unit only counts as done after a mixed test.', 'One question per part, plus one problem that joins them.', 'You get your weakest spots after it.'], good: ['Like the real exam.'], bad: ['Longer end of unit.'], cost: 'Small (checkpoint generator).' }
				}),
				js({
					id: 'J',
					name: 'Mistake memory',
					why: 'CRAM remembers what you got wrong and starts from there.',
					chat: ['Last time you dropped the y′ on y² terms. Watch for it here.'],
					explain: { how: ['After a session CRAM saves a short list of your misunderstandings per unit.', 'The next session starts from that list.'], good: ['No repeating the same mistake.'], bad: ['A wrong note could stick; you can delete it.'], cost: 'Small to medium.' }
				}),
				js({
					id: 'K',
					name: 'No flattery',
					why: '"Not quite: why would…" instead of "Great try!".',
					chat: ['> y′ = x/y', 'Not quite. Check the sign: what happens to 2x when you move it across?'],
					explain: { how: ['The tutor never praises a wrong or vague answer.', 'It names the gap instead.'], good: ['Honest feedback, less fluff.'], bad: ['Can feel blunt.'], cost: 'Free (prompt only).' }
				}),
				js({
					id: 'L',
					name: 'Devil’s advocate',
					why: 'Even when you’re right: "are you sure? what about…"',
					chat: ['> y′ = −x/y', 'Are you sure? What about at y = 0?'],
					explain: { how: ['Sometimes after a right answer the tutor pushes back.', 'You defend it, so the answer holds under pressure.'], good: ['Builds real confidence.'], bad: ['Annoying if it happens too often.'], cost: 'Free (prompt only).' }
				})
			]
		}
	]
};

export default section;
