/*
 * What one chat-box mock is made of. Every question varies one part; the rest stay as the box ships today, so two
 * options of a question differ only in what the question asks about.
 */

/** The box's shape and frame. */
export type Frame = 'rect' | 'pill' | 'underline' | 'card' | 'dither' | 'terminal' | 'split' | 'glass' | 'sheet' | 'brackets' | 'well' | 'chamfer';
/** How Send looks. */
export type SendStyle = 'key' | 'solid' | 'circle' | 'arrow' | 'text' | 'rise' | 'morph' | 'hidden' | 'ink' | 'keycap' | 'strip' | 'pixel';
/** Where picture, effort, mic and send sit. */
export type Layout = 'today' | 'inline' | 'deck' | 'micout' | 'under' | 'merged' | 'reveal' | 'rail' | 'plus' | 'above';
export type EffortStyle = 'text' | 'seg' | 'gauge' | 'dots' | 'menu' | 'auto' | 'meter' | 'cycle' | 'slider';
/** What changes while you type. */
export type Focus = 'border' | 'glow' | 'ring' | 'caret' | 'sky' | 'none' | 'rise' | 'lift' | 'ticks' | 'sweep';
/** How the box says who answers. */
export type Who = 'placeholder' | 'chip' | 'colour' | 'avatar' | 'prompts' | 'to' | 'legend' | 'line';
/** Long text, pictures and the locked box. */
export type Grow = 'today' | 'inside' | 'fade' | 'sheet' | 'deck' | 'column';
export type MicStyle = 'today' | 'inside' | 'wave' | 'round' | 'hold' | 'level' | 'ghost' | 'merged';

export type Spec = { frame: Frame; send: SendStyle; layout: Layout; effort: EffortStyle; focus: Focus; who: Who; grow: Grow; mic: MicStyle };

export const TODAY: Spec = { frame: 'rect', send: 'key', layout: 'today', effort: 'text', focus: 'border', who: 'placeholder', grow: 'today', mic: 'today' };

export type Level = 'low' | 'medium' | 'normal' | 'extraHigh' | 'max';
export const LEVELS: Level[] = ['low', 'medium', 'normal', 'extraHigh', 'max'];
export const LEVEL_LABEL: Record<Level, string> = { low: 'Low', medium: 'Medium', normal: 'Normal', extraHigh: 'Extra high', max: 'Max' };
export const LEVEL_SHORT: Record<Level, string> = { low: 'Low', medium: 'Med', normal: 'Normal', extraHigh: 'High', max: 'Max' };

export type Role = 'guide' | 'tutor' | 'builder';
export const ROLES: Role[] = ['guide', 'tutor', 'builder'];
export const ROLE_NAME: Record<Role, string> = { guide: 'Guide', tutor: 'Tutor', builder: 'Builder' };
/** each role's own hue, for the option that colours the box by who answers */
export const ROLE_HUE: Record<Role, number> = { guide: 190, tutor: 310, builder: 58 };

/** How a box starts out; in "Look closer" it is live from there. */
export type BoxState = {
	text?: string;
	/** drawn as if focused (a picture can't hold focus) */
	focus?: boolean;
	listening?: boolean;
	pictures?: number;
	/** "Answer the question above first" */
	locked?: boolean;
	/** the agent is answering: Stop shows */
	working?: boolean;
	effort?: Level;
	/** the effort popover or the ⋯ / + menu is open */
	open?: boolean;
};

/** A spot in the box a control can sit in. */
export type Slot = 'lead' | 'trail' | 'deckL' | 'deckR' | 'underL' | 'underR' | 'out' | 'above' | 'menu' | 'legend' | 'bar' | 'none';
export type Places = { attach: Slot; effort: Slot; mic: Slot; send: Slot; merged: boolean; deck: 'always' | 'focus' | 'never' };

const LAYOUTS: Record<Layout, Omit<Places, 'merged' | 'deck'> & { deck?: Places['deck'] }> = {
	today: { attach: 'lead', effort: 'underL', mic: 'underR', send: 'trail' },
	inline: { attach: 'lead', effort: 'trail', mic: 'trail', send: 'trail' },
	deck: { attach: 'deckL', effort: 'deckL', mic: 'deckR', send: 'deckR', deck: 'always' },
	micout: { attach: 'lead', effort: 'underL', mic: 'out', send: 'trail' },
	under: { attach: 'underL', effort: 'underL', mic: 'underR', send: 'underR' },
	merged: { attach: 'lead', effort: 'underL', mic: 'none', send: 'trail' },
	reveal: { attach: 'deckL', effort: 'deckL', mic: 'deckR', send: 'trail', deck: 'focus' },
	rail: { attach: 'lead', effort: 'legend', mic: 'lead', send: 'trail' },
	plus: { attach: 'menu', effort: 'menu', mic: 'menu', send: 'trail' },
	above: { attach: 'above', effort: 'above', mic: 'above', send: 'trail' }
};

/** Where each control goes: the layout first, then what a frame, send, mic or effort style insists on. */
export function place(s: Spec): Places {
	const layout: Layout = s.frame === 'sheet' ? 'reveal' : s.grow === 'deck' ? 'deck' : s.layout;
	const p: Places = { deck: 'never', merged: false, ...LAYOUTS[layout] };
	if (s.layout === 'merged' || s.send === 'morph' || s.mic === 'merged') {
		p.merged = true;
		p.mic = 'none';
	}
	if (s.mic === 'inside') p.mic = 'trail';
	if (s.mic === 'round') p.mic = 'out';
	if (s.mic === 'hold') p.mic = 'bar';
	if (s.effort === 'cycle') p.effort = 'trail';
	return p;
}

export const ASK = 'why do we multiply in the chain rule?';
export const LONG =
	'ok so for sin(x²) I get cos(x²) but the answer key says 2x·cos(x²). where does the 2x come from? is it because the inside is x² and its derivative is 2x, so every time the outside changes the inside scales it again? and would it be the same for e^(3x)?';
export const HEARD = ['so for the', 'second one', 'do I multiply', 'by the inside', 'again'];
