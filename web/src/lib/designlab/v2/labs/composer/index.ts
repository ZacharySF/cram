// Chat box: the message box at the foot of the dock, part by part. Each question changes one part of today's box and
// leaves the rest as it ships, on the dock at its real width over the sky.
import type { LabOption, LabQuestion, LabSection } from '../../types.ts';
import Scene, { type Pane } from './Scene.svelte';
import { ASK, LONG, type BoxState, type Spec } from './spec.ts';

/** one side dock: a reply above the box, the box as `state` says */
const dock = (state: BoxState = {}): Pane[] => [{ chat: 'reply', rows: [{ state }] }];
/** one side dock, no chat: the box in two states, labelled */
const pair = (a: [string, BoxState], b: [string, BoxState]): Pane[] => [{ chat: 'none', rows: [{ label: a[0], state: a[1] }, { label: b[0], state: b[1] }] }];

const DOCK = { width: 460, height: 290 };
const PAIR = { width: 460, height: 300 };

/** Options of one question: each changes `part` of the box; the first one carries the look switcher. */
function options<K extends keyof Spec>(
	part: K,
	panes: Pane[],
	list: [name: string, value: Spec[K], why: string, extra?: { recommended?: boolean; panes?: Pane[] }][]
): LabOption[] {
	return list.map(([name, value, why, extra], i) => ({
		id: String.fromCharCode(65 + i),
		name,
		why,
		recommended: extra?.recommended,
		preview: Scene,
		props: { spec: { [part]: value }, panes: extra?.panes ?? panes, switcher: i === 0 }
	}));
}

const typing: BoxState = { text: ASK, focus: true };

const questions: LabQuestion[] = [
	{
		id: 'box',
		title: 'The box',
		ask: 'Which shape and frame should the box have?',
		canvas: DOCK,
		options: options('frame', dock(), [
			['Rectangle (today)', 'rect', 'Thin frame, square corners; the line turns your chat colour when you type.'],
			['Pill', 'pill', 'Fully rounded ends, a round Send.'],
			['Underline only', 'underline', 'No box: the words sit on one line, like writing on paper.'],
			['Floating card', 'card', 'A raised card with a soft glow in your chat colour.', { recommended: true }],
			['Dithered frame', 'dither', 'The frame drawn in dots, like CRAM’s fills.'],
			['Terminal line', 'terminal', 'A full-width line with a › prompt, in mono.'],
			['Two-tone', 'split', 'Words on the dark well; Send on a tinted tray at the right.'],
			['Glass', 'glass', 'A see-through pane with a lit top edge.'],
			['Grows into a sheet', 'sheet', 'A slim line until you click; then a tall sheet across the dock.', { panes: dock({ focus: true, text: ASK }) }],
			['Corner brackets', 'brackets', 'Only the four corners are drawn; they reach further while you type.'],
			['Sunken well', 'well', 'No frame: a box pressed into the dock.'],
			['Cut corners', 'chamfer', 'Corners cut off at 45°, a little like a game panel.']
		])
	},
	{
		id: 'send',
		title: 'Send button',
		ask: 'Which Send button do you want?',
		canvas: PAIR,
		options: options('send', pair(['Empty', {}], ['Typed', typing]), [
			['Today', 'key', 'Grey key, chat colour once you type; its pale arrow is hard to see.'],
			['Chat colour, dark arrow', 'solid', 'Today’s key with a dark, heavier arrow that reads on the colour.', { recommended: true }],
			['Circle', 'circle', 'A round button, outlined until there’s text.'],
			['Arrow only', 'arrow', 'No button shape: the arrow lights up in your chat colour.'],
			['“Send ⏎” words', 'text', 'Says what it does, and that Enter does it too.'],
			['Fills as you type', 'rise', 'Your chat colour rises through it in dots, solid after a sentence.'],
			['Mic turns into Send', 'morph', 'One button: a mic while the box is empty, Send once you type.'],
			['Hidden until there’s text', 'hidden', 'Nothing at the edge until you type.'],
			['White key', 'ink', 'Light key with a dark arrow, like CRAM’s other main buttons.'],
			['Enter keycap', 'keycap', 'A small ⏎ key that presses down.'],
			['Whole right edge', 'strip', 'A tall strip down the box’s right side.'],
			['Pixel arrow', 'pixel', 'A pixel-drawn arrow, like CRAM’s pixel titles.']
		])
	},
	{
		id: 'controls',
		title: 'Where the buttons go',
		ask: 'Where should picture, effort, mic and Send sit?',
		layout: 'wide',
		canvas: { width: 1280, height: 300 },
		options: options(
			'layout',
			[
				{ label: 'Side dock', chat: 'reply', rows: [{}] },
				{ label: 'Full screen · typing', width: 'full', chat: 'reply', rows: [{ state: typing }] }
			],
			[
				['Today', 'today', 'Picture and Send in the box; effort and mic on a row under it.'],
				['All in one row', 'inline', 'Everything inside the box, on the line you type on.'],
				['Toolbar inside, under the words', 'deck', 'Words on top; picture and effort left, mic and Send right, inside the box.', { recommended: true }],
				['Mic outside', 'micout', 'Send in the box; a big mic of its own beside it.'],
				['All under the box', 'under', 'The box is only for words; every button sits on the row under it.'],
				['Mic and Send in one', 'merged', 'One button at the right: mic while empty, Send once you type.'],
				['Toolbar on click', 'reveal', 'Only words and Send until you click in; then the toolbar opens.'],
				['Buttons left, effort in the edge', 'rail', 'Picture and mic at the left, effort written into the top edge.'],
				['A + menu', 'plus', 'One + at the left holds picture, mic and effort.'],
				['Toolbar above', 'above', 'A slim row over the box; the box only has Send.']
			]
		)
	},
	{
		id: 'effort',
		title: 'Effort',
		ask: 'How should the effort setting show?',
		canvas: DOCK,
		options: options('effort', dock(), [
			['Today', 'text', '“Effort: Normal” in small words under the box; click to change.'],
			['Five-way switch', 'seg', 'All five levels in a row; click one.'],
			['Gauge button', 'gauge', 'Just a gauge, its needle at the level; click for the list.', { panes: dock({ open: true }) }],
			['Dots', 'dots', 'Five little squares, filled up to the level.'],
			['In a ⋯ menu', 'menu', 'Out of sight behind ⋯ until you want it.', { panes: dock({ open: true }) }],
			['Only when not Normal', 'auto', 'Nothing at Normal (a faint gauge on hover); a chip once you change it.', { recommended: true, panes: dock({ effort: 'extraHigh' }) }],
			['Dither meter', 'meter', 'A five-step meter that gets denser per level; click to step up.'],
			['Word in the box', 'cycle', 'A small tag inside the box; click to step through the levels.'],
			['Slider', 'slider', 'A tiny slider under the box.']
		])
	},
	{
		id: 'focus',
		title: 'While you type',
		ask: 'What should change on the box while you type?',
		canvas: PAIR,
		options: options('focus', pair(['At rest', {}], ['Typing', typing]), [
			['Chat-colour line (today)', 'border', 'The frame turns your chat colour.'],
			['Soft glow', 'glow', 'A blurred glow of your chat colour around the box.'],
			['Dotted halo', 'ring', 'A ring of dither dots around the box.'],
			['Caret only', 'caret', 'The box stays; the cursor becomes a glowing block.'],
			['The sky lights up', 'sky', 'Dots of your chat colour brighten the dock behind the box.'],
			['Nothing', 'none', 'No change at all; the cursor is enough.'],
			['Colour rises from the bottom', 'rise', 'Your chat colour rises in dots from the box’s foot, like CRAM’s selected tabs.', { recommended: true }],
			['A shade brighter', 'lift', 'No colour: the box gets a step lighter.'],
			['Corner ticks', 'ticks', 'Four small corners in your chat colour.'],
			['A sweep of light', 'sweep', 'One spark runs around the edge when you click in, then rests.']
		])
	},
	{
		id: 'who',
		title: 'Who you’re talking to',
		ask: 'How should the box show who will answer?',
		canvas: DOCK,
		options: options('who', dock(), [
			['Placeholder only (today)', 'placeholder', '“Ask the guide…” and nothing else.'],
			['Role chip', 'chip', 'A small “Guide” chip in the box; click to switch.'],
			['Role colour', 'colour', 'Each role has its own colour on the box’s edge and cursor.'],
			['Pixel avatar', 'avatar', 'A tiny pixel icon of the role at the left.'],
			['Suggestions above', 'prompts', 'A few things to ask above the box; they go once you type.'],
			['“To:” line', 'to', 'A “To Guide ▾” line over the box, like an email.'],
			['Name in the edge', 'legend', 'The role’s name written into the top edge.', { recommended: true }],
			['Under the box', 'line', 'Role and course on the row under the box.']
		])
	},
	{
		id: 'grow',
		title: 'Long messages, pictures, locked',
		ask: 'How should a long message with pictures look, and the box while a question waits?',
		layout: 'wide',
		canvas: { width: 944, height: 420 },
		options: options(
			'grow',
			[
				{ label: 'Long, two pictures', chat: 'reply', rows: [{ state: { text: LONG, pictures: 2, focus: true } }] },
				{ label: 'Question waiting', chat: 'question', rows: [{ state: { locked: true } }] }
			],
			[
				['Today', 'today', 'Pictures above the box; it grows then scrolls; locked, it fades and dashes.'],
				['Pictures inside', 'inside', 'Pictures inside the box’s top; locked, it points up at the question.', { recommended: true }],
				['Short box, file chips', 'fade', 'Four lines at most, fading at the top; locked, it folds to one line.'],
				['Grows into a sheet', 'sheet', 'Past a few lines it becomes a tall sheet; locked, the question lights up.'],
				['Toolbar stays at the bottom', 'deck', 'Words grow above a fixed toolbar holding the pictures; locked, dotted over.'],
				['Never locked', 'column', 'Pictures in a column at the left; while a question waits you can still ask about it.']
			]
		)
	},
	{
		id: 'mic',
		title: 'The mic',
		ask: 'How should the mic button look, and the box while it listens?',
		canvas: PAIR,
		options: options('mic', pair(['At rest', {}], ['Listening', { listening: true }]), [
			['Today', 'today', 'A key under Send; listening, its ring swells and “Listening 0:04” shows.'],
			['In the box', 'inside', 'Beside Send; listening, the box itself pulses.'],
			['Wave in the box', 'wave', 'Listening, a live wave of your voice runs across the box.', { recommended: true }],
			['Round, beside the box', 'round', 'A round mic; listening, dotted rings spread from it.'],
			['Hold to talk', 'hold', 'A wide bar under the box: hold Space, or tap.'],
			['Fills with your voice', 'level', 'The key fills from the bottom as loud as you speak.'],
			['Words appear faint', 'ghost', 'Words show pale until they’re sure; a small clock in the corner.'],
			['Shares Send’s button', 'merged', 'A mic in Send’s place while empty; Stop while it listens.']
		])
	}
];

const section: LabSection = {
	id: 'composer',
	title: 'Chat box',
	blurb: 'The box you type to the agents in, at the foot of the dock.',
	order: 5,
	questions
};

export default section;
