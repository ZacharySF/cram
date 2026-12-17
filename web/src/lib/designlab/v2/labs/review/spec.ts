/*
 * One review screen as the mocks draw it: the frame of the card (`look`) and each part's style. Every question changes
 * one part of today's card (TODAY); the whole-card looks set them all at once.
 */

/** the card's frame on the sky */
export type Look = 'today' | 'calm' | 'bare' | 'dither' | 'paper' | 'compact' | 'split' | 'prompt' | 'number' | 'index';
/** how a multiple-choice card's choices are drawn */
export type ChoiceStyle = 'bullets' | 'tiles' | 'rows' | 'grid' | 'pills' | 'radio' | 'numbered' | 'lift';
/** how you say how sure you are, before the card turns */
export type SureStyle = 'squares' | 'chips' | 'dots' | 'bar' | 'numbers' | 'after' | 'gauge' | 'reveal';
/** the question's type size: today's, a step smaller and calmer, small (the compact card) */
export type Size = 'big' | 'calm' | 'small';
/** what the line above the question says, and where */
export type Meta = 'today' | 'chip' | 'bottom' | 'gone' | 'progress';
/** the card's back */
export type BackStyle = 'today' | 'big' | 'marked' | 'versus' | 'margin' | 'steps';
/** the grade keys under the card */
export type KeyStyle = 'today' | 'row' | 'tinted' | 'words' | 'slide' | 'two';

export type Spec = {
	look: Look;
	choices: ChoiceStyle;
	sure: SureStyle;
	size: Size;
	/** the meta line and the labels in the app's pixel font */
	pixel: boolean;
	/** maths a notch smaller than the words around it */
	math: boolean;
	/** the card's words centred */
	centre: boolean;
	meta: Meta;
	back: BackStyle;
	keys: KeyStyle;
	/** drawn turned over, after a pick (`picked`) and a how sure (`sure`) */
	revealed: boolean;
	picked: number | null;
	sureAt: number | null;
};

export const TODAY: Spec = {
	look: 'today',
	choices: 'bullets',
	sure: 'squares',
	size: 'big',
	pixel: false,
	math: false,
	centre: false,
	meta: 'today',
	back: 'today',
	keys: 'today',
	revealed: false,
	picked: null,
	sureAt: null
};

/** a card turned over: you picked C (the sign slip) and were fairly sure */
export const TURNED: Partial<Spec> = { revealed: true, picked: 2, sureAt: 7 };

/** Choices you can pick (by click or 1–4) in every style but today's plain list. */
export const pickable = (s: ChoiceStyle) => s !== 'bullets';
