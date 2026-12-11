/**
 * The Cat tutor easter egg: click the CRAM mark nine times within four seconds (nine lives), or type `meow` anywhere
 * outside a text field. The same again turns it off. While it is on the accent turns through the rainbow (theme's
 * `spinRainbow`) and every tutor chat opens on the cat's stage (CatStage.svelte, via `ui.dock.stage`). Finding it
 * once leaves a switch in Look and in the palette.
 */
import { reducedMotion } from '#lib/dx/dither.ts';
import { theme } from '#lib/dx/theme.svelte.ts';
import { ui } from '#lib/ui.svelte.ts';
import { confetti } from './confetti.ts';

const LIVES = 9;
const WITHIN_MS = 4000;
const WORD = 'meow';

let taps: number[] = [];
let typed = '';

/** Turns the Cat tutor on (confetti, a meow) or off. */
export function toggleCat(on = !theme.cat): void {
	theme.setCat(on);
	if (on) {
		if (!reducedMotion()) confetti();
		ui.say('Meow. Cat tutor is on. Find it again to turn it off.');
	} else {
		ui.dock.stage = null;
		ui.say('Cat tutor is off. Tutors are back in the dock.');
	}
}

/** A click on the CRAM mark: the ninth within four seconds toggles the cat. */
export function catTap(): void {
	const now = performance.now();
	taps = [...taps.filter((t) => now - t < WITHIN_MS), now];
	if (taps.length < LIVES) return;
	taps = [];
	toggleCat();
}

/** A key pressed anywhere: typing `meow` outside a text field toggles the cat. */
export function catKey(e: KeyboardEvent): void {
	if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
	const t = e.target as HTMLElement | null;
	if (t && (t.isContentEditable || t.closest('input, textarea, select, [contenteditable]'))) {
		typed = '';
		return;
	}
	typed = (typed + e.key.toLowerCase()).slice(-WORD.length);
	if (typed !== WORD) return;
	typed = '';
	toggleCat();
}
