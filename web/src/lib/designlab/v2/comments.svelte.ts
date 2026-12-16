/*
 * Commenting in the design lab, on screen: whether Comment mode is on, and the one pin being written or edited. A
 * saved pin goes through the answers store like any click (answers.ts does the changing).
 */
import { addPin, editComment, fraction, removeComment } from './answers.ts';
import { lab } from './store.svelte.ts';

/** Where a pin can go: an option's preview, or its explanation when it has none, in its card or in "Look closer". */
export type Surface = 'card' | 'closer';

/** The pin being written: new (`index` null) or comment `index` of the answer, with the words so far. */
export type Draft = { key: string; option: string; surface: Surface; x: number; y: number; index: number | null; text: string; was: string };

class Commenting {
	on = $state(false);
	draft = $state<Draft | null>(null);

	/** Starts writing a pin at a click inside `board` (a `[data-pinboard]` element). */
	start(board: HTMLElement, clientX: number, clientY: number) {
		const { key, option, surface } = board.dataset;
		if (!key || !option || (surface !== 'card' && surface !== 'closer')) return;
		const { x, y } = fraction(board.getBoundingClientRect(), clientX, clientY);
		this.open({ key, option, surface, x, y, index: null, text: '', was: '' });
	}

	/** Opens `d`, keeping whatever was being written before. */
	open(d: Draft) {
		this.save();
		this.draft = d;
	}

	/** Keeps the pin being written (an empty new pin is no pin; emptying an old one deletes it) and closes it. */
	save() {
		const d = this.draft;
		if (!d) return;
		this.draft = null;
		if (d.index === null) {
			if (d.text.trim()) lab.answer(d.key, (a, at) => addPin(a, d.option, d.x, d.y, d.text, at));
		} else if (d.text.trim() !== d.was) {
			const index = d.index;
			lab.answer(d.key, (a, at) => editComment(a, index, d.text, at));
		}
	}

	cancel() {
		this.draft = null;
	}

	/** Deletes the pin being edited. */
	remove() {
		const d = this.draft;
		this.draft = null;
		if (d?.index != null) {
			const index = d.index;
			lab.answer(d.key, (a, at) => removeComment(a, index, at));
		}
	}
}

export const commenting = new Commenting();

/**
 * The pin board under a click at (`clientX`, `clientY`), looked for inside `scope`: the last one drawn there wins, so
 * "Look closer" beats the cards behind it.
 */
export function boardAt(scope: ParentNode, clientX: number, clientY: number): HTMLElement | undefined {
	return [...scope.querySelectorAll<HTMLElement>('[data-pinboard]')].findLast((b) => {
		const r = b.getBoundingClientRect();
		return r.width > 0 && clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
	});
}
