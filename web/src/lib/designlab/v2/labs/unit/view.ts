/*
 * Whether a mock is drawn as a picture (an option card: about 45 of them on the page at once) or live (Look closer).
 * A picture shows only the first screen, so it draws only the first parts of the notes; the long notes, with their
 * maths and figures, are drawn in full only where they can be scrolled.
 */
import { getContext, setContext } from 'svelte';

export type View = { full: boolean };

const KEY = Symbol('unit-lab-view');

export function setView(v: View): void {
	setContext(KEY, v);
}

export function getView(): View {
	return getContext<View | undefined>(KEY) ?? { full: true };
}
