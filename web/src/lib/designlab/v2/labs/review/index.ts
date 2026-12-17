// Review card: the flashcard on the Review page made to look better. Every preview is the Review page at desktop size
// on the sky with the app's own FlipCard, Markdown and maths, SureRail and ChoiceList, drawing his real MATH 151
// cards as they stood on Dec 17 (data.ts); the multiple-choice card from his screenshot comes first. One question
// changes one part of today's card at a time (spec.ts); the first sets them all at once.
import type { LabOption, LabSection } from '../../types.ts';
import Screen from './Screen.svelte';
import { TURNED, type Spec } from './spec.ts';

const SCREEN = { width: 1400, height: 900 };

/** options of a question, each one look of the screen */
const opts = (list: [string, string, string, Partial<Spec>, boolean?][], base: Partial<Spec> = {}): LabOption[] =>
	list.map(([id, name, why, props, recommended]) => ({ id, name, why, preview: Screen, props: { ...base, ...props }, ...(recommended ? { recommended } : {}) }));

const LIVE = '(Pick, say how sure, Space turns it, 1 or 2 grades: all work in Look closer.)';

const section: LabSection = {
	id: 'review',
	title: 'Review card',
	blurb: 'The flashcard on the Review page, made easier to scan and calmer to look at.',
	order: 9,
	questions: [
		{
			id: 'look',
			title: 'The whole card',
			ask: `Which front should a review card have? ${LIVE}`,
			layout: 'full',
			canvas: SCREEN,
			options: opts([
				['A', 'As today', 'The big card, the choices as a plain list in the question’s type.', {}],
				['B', 'Calm and centred', 'A narrower card with more air; choices as rows with keys; three how-sure chips.', { look: 'calm', choices: 'rows', sure: 'chips', size: 'calm', meta: 'chip', back: 'marked', keys: 'row' }, true],
				['C', 'Lettered tiles', 'A to D as four tiles across, each with its key; five dots for how sure.', { choices: 'tiles', sure: 'dots', size: 'calm', meta: 'progress', back: 'big', keys: 'row' }],
				['D', 'Two by two', 'The choices in a 2 × 2 grid; keys tinted by grade.', { choices: 'grid', sure: 'chips', size: 'calm', back: 'versus', keys: 'tinted' }],
				['E', 'No card, just the sky', 'The words straight on the sky, centred; radio rows; one smooth bar.', { look: 'bare', choices: 'radio', sure: 'bar', size: 'calm', centre: true, meta: 'chip', back: 'margin', keys: 'words' }],
				['F', 'Dithered frame', 'The card framed in your accent’s dots; choice cards that lift.', { look: 'dither', choices: 'lift', size: 'calm', pixel: true, back: 'marked', keys: 'tinted' }],
				['G', 'Paper', 'A light card like paper; numbered choices; 1–10 as numbers.', { look: 'paper', choices: 'numbered', sure: 'numbers', size: 'calm', meta: 'bottom', back: 'steps', keys: 'row' }],
				['H', 'Compact', 'A small card in the middle, the sky all round it.', { look: 'compact', choices: 'rows', sure: 'chips', size: 'small', meta: 'chip', back: 'marked', keys: 'row' }],
				['I', 'Question | choices', 'The question on the left, the choices and how sure on the right.', { look: 'split', choices: 'rows', sure: 'chips', size: 'calm', back: 'marked', keys: 'row' }],
				['J', 'Terminal', 'Mono type, a prompt and a cursor; [1]–[4] choices; 1–10 as numbers.', { look: 'prompt', choices: 'numbered', sure: 'numbers', size: 'calm', keys: 'words' }],
				['K', 'Big number', 'Which card of the twelve, huge in the pixel font, beside the question.', { look: 'number', choices: 'radio', sure: 'dots', size: 'calm', back: 'big', keys: 'row' }],
				['L', 'Index card', 'A ruled card with a margin line; numbered choices; two big keys.', { look: 'index', choices: 'numbered', sure: 'dots', size: 'calm', back: 'steps', keys: 'two' }]
			])
		},
		{
			id: 'choices',
			title: 'Choices',
			ask: 'How should the choices look? (Click one or press 1–4 in Look closer.)',
			layout: 'wide',
			canvas: SCREEN,
			options: opts([
				['A', 'Plain list', 'Today: bullets in the question’s big type; nothing to click.', { choices: 'bullets' }],
				['B', 'Lettered key tiles', 'A–D as four tiles across, key 1–4 in the corner.', { choices: 'tiles' }],
				['C', 'Rows with a key', 'Full-width rows, a key chip in front: the quizzes’ own choices.', { choices: 'rows' }, true],
				['D', 'Two by two', 'A 2 × 2 grid of boxes.', { choices: 'grid' }],
				['E', 'Pills', 'Rounded pills that wrap like words.', { choices: 'pills' }],
				['F', 'Radio rows', 'A ring and the words, a hairline between; no boxes.', { choices: 'radio' }],
				['G', 'Numbered in the accent', 'Big accent numbers, the words beside them.', { choices: 'numbered' }],
				['H', 'Cards that lift', 'Each choice a card that rises when you point at it.', { choices: 'lift' }]
			], { picked: 3 })
		},
		{
			id: 'sure',
			title: 'How sure',
			ask: 'How should you say how sure you are, still before the card turns?',
			layout: 'wide',
			canvas: SCREEN,
			options: opts([
				['A', 'Ten squares', 'Today: the 1–10 rail with Guess, Unsure and Sure under it.', { sure: 'squares' }],
				['B', 'Three chips', 'Guess, Unsure, Sure: the three things CRAM actually keeps.', { sure: 'chips' }, true],
				['C', 'Five dots', 'Five steps from Guess to Sure.', { sure: 'dots' }],
				['D', 'One smooth bar', 'Drag along a single bar.', { sure: 'bar' }],
				['E', '1 to 10', 'Ten numbered keys, gaps where the zones change.', { sure: 'numbers' }],
				['F', 'After you pick', 'Hidden until you’ve picked a choice, then the rail slides in.', { sure: 'after', picked: null, sureAt: null }],
				['G', 'Gauge at the side', 'A vertical gauge up the card’s right edge.', { sure: 'gauge' }],
				['H', 'How sure turns the card', 'No rail: Guess, Unsure or Sure are the keys that show the answer.', { sure: 'reveal' }]
			], { choices: 'rows', picked: 3, sureAt: 6 })
		},
		{
			id: 'type',
			title: 'Type',
			ask: 'Which type should the card use?',
			multi: true,
			layout: 'wide',
			canvas: SCREEN,
			options: opts([
				['A', 'As today', 'The question at 39px, the choices with it.', {}],
				['B', 'Smaller and calmer', 'The question at 30px.', { size: 'calm' }, true],
				['C', 'Pixel labels', 'The meta line and labels in the app’s pixel font; the question stays.', { pixel: true }],
				['D', 'Maths a notch smaller', 'Formulas a size under the words around them.', { math: true }],
				['E', 'Centred', 'The words centred on the card instead of left.', { centre: true }]
			])
		},
		{
			id: 'meta',
			title: 'The meta line',
			ask: 'What should the line above the question (“Limits at infinity · new”) become?',
			layout: 'wide',
			canvas: SCREEN,
			options: opts(
				[
					['A', 'As today', 'Small grey words over the question.', { meta: 'today' }],
					['B', 'A chip', 'The unit as a chip in your accent, why it’s here beside it.', { meta: 'chip' }, true],
					['C', 'At the bottom', 'Today’s line under everything; the question comes first.', { meta: 'bottom' }],
					['D', 'Gone', 'Nothing over the question.', { meta: 'gone' }],
					['E', '3 of 12', 'Where you are in the session instead, with a mark per card.', { meta: 'progress' }]
				],
				{ size: 'calm', choices: 'rows' }
			)
		},
		{
			id: 'back',
			title: 'The back',
			ask: 'What should the card show once it turns? (Here you picked C.)',
			multi: true,
			layout: 'wide',
			canvas: SCREEN,
			options: opts(
				[
					['A', 'As today', 'The question small, the answer, Why in full.', { back: 'today' }],
					['B', 'Answer big, Why folded', 'The right letter huge; Why opens on a click.', { back: 'big' }],
					['C', 'Marked in the list', 'The choices again, the right one solid, yours dashed.', { back: 'marked' }, true],
					['D', 'Yours beside the right one', 'Your pick and the right answer side by side.', { back: 'versus' }],
					['E', 'Why in the margin', 'The answer in front; Why as a short note on the right.', { back: 'margin' }],
					['F', 'Numbered steps', 'Why cut into numbered steps.', { back: 'steps' }]
				],
				{ ...TURNED, size: 'calm', choices: 'rows', keys: 'row' }
			)
		},
		{
			id: 'keys',
			title: 'Grade keys',
			ask: 'What should the grade keys look like? (Shown turned; grade to see the next card arrive.)',
			layout: 'wide',
			canvas: SCREEN,
			options: opts(
				[
					['A', 'As today', 'Four tall keys in a tray.', { keys: 'today' }],
					['B', 'One compact row', 'Four keys a line tall, the key beside each word.', { keys: 'row' }, true],
					['C', 'Tinted by grade', 'Each key’s dots in one of your theme’s colours.', { keys: 'tinted' }],
					['D', 'Just the words', 'Again, Good, Hard, Easy as words with tiny key hints.', { keys: 'words' }],
					['E', 'Only after the turn', 'No keys until the card has turned, then they slide up.', { keys: 'slide' }],
					['F', 'Two big, two small', 'Again and Good as keys; Hard and Easy as links under them.', { keys: 'two' }]
				],
				{ ...TURNED, size: 'calm', choices: 'rows', back: 'marked' }
			)
		}
	]
};

export default section;
