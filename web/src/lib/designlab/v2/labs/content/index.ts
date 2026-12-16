// Notes, questions & textbook voice: how notes are written and shown, how harder questions are made and climbed,
// and how the tutor takes on a textbook's voice. Research: /tmp/cram-research/notes-voice.md and questions.md.
import type { LabSection } from '../../types.ts';
import Diagram from './Diagram.svelte';
import Feature from './Feature.svelte';
import Ladder from './Ladder.svelte';
import LikeThis from './LikeThis.svelte';
import Path from './Path.svelte';
import UnitNotes from './UnitNotes.svelte';

const d = (steps: string[], mark = -1) => ({ diagram: Diagram, props: { steps, mark } });

const section: LabSection = {
	id: 'content',
	title: 'Notes, questions & textbook voice',
	blurb: 'What notes say and look like, harder questions, levels, and the book’s voice.',
	order: 2,
	questions: [
		{
			id: 'notes-system',
			title: 'How should notes be written?',
			ask: 'Pick how CRAM writes each unit’s notes.',
			layout: 'wide',
			options: [
				{
					id: 'A',
					name: 'Three separate write-ups',
					why: 'Detailed, Summary and Interactive each written on their own; quickest to build.',
					...d(['unit pages', 'write ×3', 'Detailed · Summary · Interactive'], 1),
					explain: {
						how: ['You open a unit’s notes and pick a form.', 'CRAM reads the unit’s pages and writes that form.', 'Each form is written and saved separately.'],
						good: ['Closest to what CRAM does today; ships soonest.'],
						bad: ['Reads the book three times.', 'Summary and Detailed can disagree.', 'Nothing checks every goal is covered.'],
						cost: 'About 25¢ for Detailed plus 20¢ per other form; 3–6 min each.'
					}
				},
				{
					id: 'B',
					name: 'From every page, then checked',
					why: 'Detailed is written once from every cited page and checked; the other forms come from it.',
					recommended: true,
					...d(['map the book', 'read every page', 'Detailed', 'check', 'Summary · Interactive'], 3),
					explain: {
						how: [
							'Once per book, CRAM maps which PDF page is which printed page and where sections start.',
							'Per unit it reads every cited page and writes one part per goal, a page link on each claim.',
							'A script checks every goal has a part and every quote is on its page; misses get one fix.',
							'Summary is Detailed shortened; Interactive is the same notes with reveals and checks.'
						],
						good: ['Detailed and from the book, as you asked.', 'A “Covers 3/3 goals” line you can trust.', 'The page map fixes page guessing for the tutor too.'],
						bad: ['Scanned PDFs or books without page numbers fall back to today’s notes.'],
						cost: 'About 30¢ a unit plus 3¢ for Summary; 4–7 min. All of MATH 151 ≈ $5.'
					}
				},
				{
					id: 'C',
					name: 'Notes for the whole book',
					why: 'Chapter-by-chapter notes made in the background; units point into them.',
					...d(['whole book', 'section notes', 'chapter overviews', 'units link in']),
					explain: {
						how: ['After you add a book, CRAM writes notes per section in the background.', 'It rolls sections up into chapter overviews.', 'Each unit links to the sections it covers.'],
						good: ['The whole book condensed, beyond your units.'],
						bad: ['Pays for chapters not on the exam.', 'Detail gets lost when sections merge.', 'Goes stale when units change.'],
						cost: '$3–6 per book for the exam chapters; 1–3 hours.'
					}
				},
				{
					id: 'D',
					name: 'The book itself, annotated',
					why: 'No new notes: the textbook pages with highlights and margin notes.',
					...d(['unit’s pages', 'highlights', 'margin notes + a check']),
					explain: {
						how: ['The reader opens at the unit’s pages.', 'Key sentences are highlighted, with short margin notes and a check per page.', '“Just the key parts” hides the rest.'],
						good: ['Most faithful: you read the real book.'],
						bad: ['Not concise: about 14 pages per unit.', 'Slow on a phone.'],
						cost: 'About 10¢ a unit; 2–3 min.'
					}
				},
				{
					id: 'E',
					name: 'Collect, then fill gaps',
					why: 'Gathers what the tutor already taught you, then fills the missing goals.',
					...d(['lessons + cards + misses', 'fill gaps from the book', 'your notes'], 1),
					explain: {
						how: ['CRAM gathers your lessons, worked examples, cards and misses for the unit.', 'A writer fills each goal nothing covers yet, from the book.'],
						good: ['Cheap; grows as you study.'],
						bad: ['Empty before your first lesson, so no help if you don’t chat.', 'Pieces sound different.'],
						cost: '5–15¢ a unit; 1–3 min.'
					}
				},
				{
					id: 'F',
					name: 'Building blocks, many views',
					why: 'Notes stored as blocks and shown as notes, Cornell, formula sheet or print.',
					...d(['blocks: rule · steps · example · trap · check', 'Notes · Cornell · Formulas · Print'], 0),
					explain: {
						how: ['The writer produces labelled blocks: definition, steps, example, trap, check, formula.', 'CRAM checks each block.', 'You switch views: Notes, Cornell, Formulas, Print.'],
						good: ['Many layouts from one write.'],
						bad: ['More for the writer to get wrong.', 'Harder to edit by hand.'],
						cost: 'Like B to write (about 30¢); views free; the longest to build.'
					}
				}
			]
		},
		{
			id: 'unit-layout',
			title: 'How should notes look on a unit page?',
			ask: 'Pick the unit page; the Detailed / Summary / Interactive switch works in each.',
			layout: 'full',
			canvas: { width: 1400, height: 900 },
			options: [
				{ id: 'A', name: 'Notes, then cards', why: 'Today’s page with a notes block on top; switch at its corner.', preview: UnitNotes, props: { layout: 'stack' } },
				{ id: 'B', name: 'Outline beside', why: 'Parts and goals listed on the left; jump anywhere.', preview: UnitNotes, props: { layout: 'outline' } },
				{ id: 'C', name: 'Fold-out lines', why: 'One line per part; click a line to open it in place.', preview: UnitNotes, props: { layout: 'fold' } },
				{ id: 'D', name: 'Book margins', why: 'Page numbers in the margin like Stewart; Quiz me stays on top.', preview: UnitNotes, props: { layout: 'margin' } },
				{ id: 'E', name: 'Cards beside', why: 'Departs from “notes above”: cards and Quiz me in a right column.', preview: UnitNotes, props: { layout: 'split' } }
			]
		},
		{
			id: 'interactive',
			title: 'Which interactive-notes features?',
			ask: 'Pick every feature Interactive notes should have.',
			multi: true,
			canvas: { width: 420, height: 300 },
			options: [
				{ id: 'A', name: 'Step-by-step examples', why: 'Reveal a worked example one step at a time.', recommended: true, preview: Feature, props: { f: 'steps' } },
				{ id: 'B', name: 'Finish the example', why: 'The next example hides its last step for you.', preview: Feature, props: { f: 'faded' } },
				{ id: 'C', name: 'Check yourself', why: 'A hidden question after each part; one tap to a card.', preview: Feature, props: { f: 'check' } },
				{ id: 'D', name: 'Hide key terms', why: 'Key words become blanks you tap to reveal.', preview: Feature, props: { f: 'cloze' } },
				{ id: 'E', name: 'More / less in place', why: 'A summary line opens into the detailed version where it is.', preview: Feature, props: { f: 'dial' } },
				{ id: 'F', name: 'Ask about a sentence', why: 'Select a sentence, chat about just that.', preview: Feature, props: { f: 'ask' } },
				{ id: 'G', name: 'Card from a sentence', why: 'Select a sentence, make a card that keeps its page.', preview: Feature, props: { f: 'card' } },
				{ id: 'H', name: 'Figures you can move', why: 'Drag a slider and watch the math change.', preview: Feature, props: { f: 'figure' } },
				{ id: 'I', name: 'Predict the output', why: 'C++: guess what prints, then see.', preview: Feature, props: { f: 'predict' } },
				{ id: 'J', name: 'Spot the error', why: 'Tap the step where a wrong solution breaks.', preview: Feature, props: { f: 'spot' } },
				{ id: 'K', name: 'Page peek', why: 'Tap a page number to see the quote on its page.', preview: Feature, props: { f: 'peek' } },
				{ id: 'L', name: 'Steps in order', why: 'Tap a method’s steps in the right order.', preview: Feature, props: { f: 'order' } },
				{ id: 'M', name: 'Got it / Shaky', why: 'Mark a part shaky and the plan comes back to it.', preview: Feature, props: { f: 'sure' } },
				{ id: 'N', name: 'Your highlights', why: 'Highlight sentences; kept when notes are rewritten.', preview: Feature, props: { f: 'marks' } },
				{ id: 'O', name: 'Print with blanks', why: 'Answers hidden on paper, listed on the last page.', preview: Feature, props: { f: 'print' } },
				{ id: 'P', name: 'Explain it back', why: 'Type it in your words; CRAM checks the key points.', preview: Feature, props: { f: 'explain' } }
			]
		},
		{
			id: 'generation',
			title: 'How should new, harder questions be made?',
			ask: 'Pick one, or several to mix.',
			multi: true,
			layout: 'wide',
			options: [
				{
					id: 'A',
					name: 'Today’s writer plus a level',
					why: 'Tell the current quiz writer your level; nothing else changes.',
					...d(['your level + recent questions', 'writer', 'quiz']),
					explain: {
						how: ['The quiz writer gets your level and your recent questions.', 'It writes the questions in one go.', 'Nothing checks the answers.'],
						good: ['Smallest to build (2–3 days).'],
						bad: ['Reworded repeats pass as “new”.', 'Wrong answer keys get through (about 1 in 8).', '“Harder” means whatever the AI thinks.'],
						cost: 'Cheapest: a fraction of a call per question.'
					}
				},
				{
					id: 'B',
					name: 'Templates, fresh numbers',
					why: 'Copy the shape of book and exam problems, swap the numbers, compute the answer.',
					...d(['exam problem', 'template', 'new numbers', 'computed answer'], 3),
					explain: {
						how: ['Once per book or exam, CRAM turns problems into templates with blanks.', 'It fills the blanks with new numbers.', 'CRAM computes the answer itself, so the key is right.'],
						good: ['Answer keys are always right.', 'Instant and free once templates exist.'],
						bad: ['Feels like the same question with new numbers.', 'Mostly math; poor for C++ and concept questions.'],
						cost: 'Almost free per question; 2–3 weeks to build.'
					}
				},
				{
					id: 'C',
					name: 'Combine two units',
					why: 'One bigger problem that needs this unit and one you already know.',
					...d(['this unit + one you know', 'write', 'second AI solves', 'agree?'], 0),
					explain: {
						how: ['CRAM picks this unit plus a related unit you already know.', 'It writes one problem that needs both.', 'A second AI solves it without the answer; both must agree.', 'A miss shows which unit’s step failed.'],
						good: ['Really new, harder-on-purpose problems.'],
						bad: ['Combinations can feel forced.', 'Only one kind of “harder”.'],
						cost: '2–3 AI calls, 1–2 min a question; about a week to build.'
					}
				},
				{
					id: 'D',
					name: 'Write, double-check, rate',
					why: 'Each new question is solved separately and rated before you see it.',
					...d(['write', 'second AI solves blind', 'critic', 'bank'], 1),
					explain: {
						how: ['A writer drafts 2–3 questions.', 'A second AI solves each without the answer; if they disagree it’s thrown out.', 'A critic checks the wrong choices are really wrong and the question is new.', 'Kept questions go in a bank, rated as you answer.'],
						good: ['Answer keys you can trust.'],
						bad: ['Slow if made on the spot.', 'No planned climb in difficulty.'],
						cost: '3–5 calls, 1–3 min per kept question; 1.5–2 weeks to build.'
					}
				},
				{
					id: 'E',
					name: 'Like your past exam',
					why: 'Learn what your past exams ask and write new ones the same way.',
					...d(['past exam', 'recipe: topics · kinds · steps', 'new questions'], 1),
					explain: {
						how: ['CRAM reads your past exams into a recipe: topics, kinds, steps, points.', 'A mock exam follows that recipe.', 'Each question has new content with the same demand.', 'It’s compared with the exam so it isn’t a copy.'],
						good: ['The most exam-like practice.'],
						bad: ['Can drift too close to the originals.', 'Few past exams to learn from.'],
						cost: '1.5–3 calls per question; about a week to build.'
					}
				},
				{
					id: 'F',
					name: 'Checked bank you climb',
					why: 'Twins, combos and exam-style questions, all double-checked, served level by level.',
					recommended: true,
					...d(['seen list', 'twin · combo · exam style', 'second AI solves', 'new?', 'your level'], 2),
					explain: {
						how: [
							'CRAM remembers every question you’ve seen, so “new” really is new.',
							'Three makers: a twin of one you missed, a combo with another unit, an exam-style one.',
							'A second AI solves each without the answer; any disagreement throws it out.',
							'Spares are made in the background, so “New one like this” is instant.'
						],
						good: ['New, checked, and harder on purpose.', 'You and the tutor use the same button.', 'Ships in three steps; step 1 is the button.'],
						bad: ['The biggest build.'],
						cost: '2–3 calls per question, made ahead; 3–4 weeks in three steps.'
					}
				},
				{
					id: 'G',
					name: 'You write one, CRAM checks it',
					why: 'An add-on: CRAM solves your question, flags problems, makes more like it.',
					...d(['your question', 'CRAM solves', 'critique', 'twins'], 2),
					explain: {
						how: ['You write or photograph a question.', 'CRAM solves it and checks your key (“I get 12, you wrote 14”).', 'It says which level it tests and adds it to your bank.', '“Make more like this” turns it into twins.'],
						good: ['Writing questions teaches more than answering them.'],
						bad: ['You may rarely use it.', 'Needs D or F underneath.'],
						cost: 'About 2 calls a question; 3–5 days on top of F.'
					}
				}
			]
		},
		{
			id: 'level-look',
			title: 'How should your level show?',
			ask: 'Pick how the level looks on the unit page and after a quiz; “Fix” works.',
			layout: 'wide',
			canvas: { width: 1200, height: 500 },
			options: [
				{ id: 'A', name: 'One line', why: 'Level and what’s next in one line of text.', recommended: true, preview: Ladder, props: { look: 'line' } },
				{ id: 'B', name: 'Five squares', why: 'The current square fills as you fix mistakes.', preview: Ladder, props: { look: 'squares' } },
				{ id: 'C', name: 'Staircase', why: 'Five rising steps; you see how far is left.', preview: Ladder, props: { look: 'stairs' } },
				{ id: 'D', name: 'Checklist', why: 'The two things needed to move up, ticked off; misses listed.', preview: Ladder, props: { look: 'checklist' } },
				{ id: 'E', name: 'Big level + bar', why: 'A pixel “L2” and a dithered bar to the next level.', preview: Ladder, props: { look: 'meter' } }
			]
		},
		{
			id: 'level-up',
			title: 'When do you move up a level?',
			ask: 'Pick the rule; Move up anyway and Stay here exist in every option.',
			layout: 'wide',
			options: [
				{
					id: 'A',
					name: 'Mostly right + mistakes fixed',
					why: '3 of your last 4 right, and a fresh version of each miss answered right.',
					recommended: true,
					...d(['3 of last 4 right', 'each miss → new twin right', 'next level'], 1),
					explain: {
						how: [
							'CRAM counts your first tries at this level everywhere: quizzes, tutor, review.',
							'You need 3 of your last 4 right.',
							'Each miss comes back as a new twin (new numbers or setting) you must get right first try.',
							'Sure-but-wrong misses get one more twin a day later.'
						],
						good: ['Moving up means your mistakes are really fixed.', 'A new twin can’t be answered from memory.'],
						bad: ['Can take a while if you keep missing twins.'],
						cost: 'A few extra questions per level.'
					}
				},
				{
					id: 'B',
					name: 'Pass a quiz',
					why: 'Score 80% or more on one quiz at this level.',
					...d(['quiz at your level', '≥ 80%', 'next level'], 1),
					explain: {
						how: ['You take a quiz at your level.', '80% or more moves you up.', 'Below that you stay and try another quiz.'],
						good: ['Simple and familiar.'],
						bad: ['Mistakes can stay unfixed.', 'One lucky quiz moves you up.'],
						cost: 'Nothing extra.'
					}
				},
				{
					id: 'C',
					name: 'Streak',
					why: 'Get 5 in a row right at this level.',
					...d(['right', 'right', 'right', 'right', 'right', 'next level']),
					explain: {
						how: ['Each right answer at this level adds to a streak.', 'A miss resets it to zero.', '5 in a row moves you up.'],
						good: ['Easy to understand; feels like a game.'],
						bad: ['One slip resets everything.', 'Doesn’t make you fix the miss.'],
						cost: 'Nothing extra.'
					}
				},
				{
					id: 'D',
					name: 'Hidden rating',
					why: 'A score rises with right answers; each level is a score range.',
					...d(['your rating vs question rating', 'answer', 'rating moves', 'crosses a band?'], 3),
					explain: {
						how: ['You and every question get a rating, like chess.', 'Getting hard questions right raises yours more.', 'Crossing into the next range moves you up.'],
						good: ['Smooth; adapts to you.'],
						bad: ['Hard to see why you moved.', 'Needs many answers before it settles.'],
						cost: 'Nothing extra to use; more to build.'
					}
				},
				{
					id: 'E',
					name: 'You decide',
					why: 'CRAM only suggests; you press Move up.',
					...d(['CRAM: “ready for Level 3”', 'you press Move up'], 1),
					explain: {
						how: ['CRAM shows how you’re doing at this level.', 'When it thinks you’re ready it says so in one line.', 'You move up when you want.'],
						good: ['Full control.'],
						bad: ['Easy to move up too early, or to forget.'],
						cost: 'Nothing extra.'
					}
				}
			]
		},
		{
			id: 'like-this',
			title: 'Where does “New one like this” go?',
			ask: 'Pick where the button sits; try it in each.',
			layout: 'wide',
			canvas: { width: 1100, height: 460 },
			options: [
				{ id: 'A', name: 'Under the feedback', why: 'Same level / Harder right after you answer.', recommended: true, preview: LikeThis, props: { place: 'under' } },
				{ id: 'B', name: 'In a ⋯ menu', why: 'Tucked away on each question; less clutter.', preview: LikeThis, props: { place: 'menu' } },
				{ id: 'C', name: 'On each result row', why: 'After the quiz, beside every question.', preview: LikeThis, props: { place: 'results' } },
				{ id: 'D', name: 'In the tutor chat', why: 'Under the tutor’s correction; the tutor uses the same tool.', preview: LikeThis, props: { place: 'tutor' } }
			]
		},
		{
			id: 'voice',
			title: 'How should the textbook voice work?',
			ask: 'Pick how the tutor and notes take on a book’s way of writing.',
			layout: 'wide',
			options: [
				{
					id: 'A',
					name: 'Voice card from the book',
					why: 'CRAM reads samples of the book and writes a short style card you can edit.',
					recommended: true,
					...d(['book samples', 'voice card (you can edit)', 'tutor · notes · quizzes'], 1),
					explain: {
						how: [
							'You pick a book and turn on Voice.',
							'CRAM reads 15–20 sample pages.',
							'It writes a short card: symbols, how examples are laid out, tone, the book’s names for rules.',
							'Tutor and notes follow it; switches turn it off per place (Tutor, Notes, Quizzes).'
						],
						good: ['Exactly “talk like this book”.', 'You can read and fix what it learned.', 'Includes the book’s notation.'],
						bad: ['The card can come out too generic.', 'Your learning settings still win on teaching order.'],
						cost: 'About 10¢ once; a tiny bit extra per message.'
					}
				},
				{
					id: 'B',
					name: 'Passages as samples',
					why: 'Each write shows the AI 1–2 short passages from the unit’s pages as a style sample.',
					...d(['unit’s pages', '1–2 passages', 'writer'], 1),
					explain: {
						how: ['When notes or a reply are written, CRAM picks 1–2 short paragraphs from this unit’s pages.', 'They’re labelled “style sample, don’t copy”.', 'The writer matches their manner.'],
						good: ['Matches the exact chapter.', 'Nothing to manage.'],
						bad: ['More risk of copying the book’s words.', 'Sometimes picks an exercise, not prose.'],
						cost: 'Free in notes; a bit more per tutor message.'
					}
				},
				{
					id: 'C',
					name: 'Notation only',
					why: 'Use the book’s symbols and names; no attempt at tone.',
					...d(['book', 'symbol table', 'every agent'], 1),
					explain: {
						how: ['CRAM pulls a table of symbols and names from the book.', 'Every agent must use it.'],
						good: ['Cheap and safe.', 'No mixing y′ and dy/dx styles.'],
						bad: ['Doesn’t sound like the book.'],
						cost: 'About 5¢ once.'
					}
				},
				{
					id: 'D',
					name: 'Presets + custom',
					why: 'Pick Textbook, Lecture, Plain or Concise, or make one from a book.',
					...d(['Textbook · Lecture · Plain · Concise · from a book', 'tutor']),
					explain: {
						how: ['A Voice picker on each course and on You.', 'Presets: Textbook, Lecture, Plain, Concise.', '“From a book” works like the voice card.'],
						good: ['Quick switching between styles.'],
						bad: ['More settings; overlaps your learning settings.'],
						cost: 'Like the voice card for custom ones.'
					}
				},
				{
					id: 'E',
					name: 'Checked style',
					why: 'A judge compares each write with the card and asks for a rewrite if it drifted.',
					...d(['write', 'judge vs card', 'rewrite if drifted'], 1),
					explain: {
						how: ['Writes as with the voice card.', 'A second AI compares it with the card.', 'If it drifted, it’s rewritten.'],
						good: ['Catches drift in long chats.'],
						bad: ['AI judges are poor at judging style.', '30–60% slower and costlier.'],
						cost: '+30–60% per write.'
					}
				}
			]
		},
		{
			id: 'path',
			title: 'The notes-then-quiz path (his friend’s way)',
			ask: 'Read the notes, Quiz me, fix mistakes, next level: click through each.',
			layout: 'full',
			canvas: { width: 1400, height: 900 },
			options: [
				{ id: 'A', name: 'One long page', why: 'Quiz, fixes and the next level open under the notes.', preview: Path, props: { flow: 'scroll' } },
				{ id: 'B', name: 'Four steps', why: 'Notes → Quiz → Fix → Level 3 across the top; one screen each.', preview: Path, props: { flow: 'steps' } },
				{ id: 'C', name: 'Notes stay beside', why: 'The quiz on the right; the notes stay readable on the left.', preview: Path, props: { flow: 'side' } },
				{ id: 'D', name: 'Quiz sheet', why: 'The quiz slides up over the notes; close it to read again.', preview: Path, props: { flow: 'sheet' } }
			]
		}
	]
};

export default section;
