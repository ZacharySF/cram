/*
 * Finding your way on a unit page: going to one of its places (a part of the notes, the notes, the cards) with a brief
 * flash so the eye lands on it, and following which place is in view as the page (its `.screen`) scrolls. A folded
 * part opens as the click that goes to it comes down the page (NotesBody), so it is open by the time `goTo` measures.
 */
import { reducedMotion } from '#lib/dx/dither.ts';

/** Scrolls the page to `#id` and flashes it once it is there; false when it isn't on the page. */
export function goTo(id: string): boolean {
	const el = document.getElementById(id);
	if (!el) return false;
	const flash = () =>
		el.animate([{ outline: '2px solid var(--dx-accent)', outlineOffset: '6px' }, { outline: '2px solid transparent', outlineOffset: '6px' }], { duration: 1600, easing: 'ease-out' });
	const scroller = el.closest<HTMLElement>('.screen') ?? document.scrollingElement;
	const from = scroller?.scrollTop;
	scroller?.addEventListener('scrollend', flash, { once: true });
	// a long way goes at once (a smooth scroll down long notes takes seconds); a short one glides
	const far = Math.abs(el.getBoundingClientRect().top) > 1.5 * innerHeight;
	el.scrollIntoView({ block: 'start', behavior: far || reducedMotion() ? 'instant' : 'smooth' });
	// a smooth scroll is under way by the second frame: still where it was means it was already there
	requestAnimationFrame(() =>
		requestAnimationFrame(() => {
			if (scroller?.scrollTop !== from) return;
			scroller?.removeEventListener('scrollend', flash);
			flash();
		})
	);
	return true;
}

/** A plain click on an `<a href="#…">` goes there in place (`goTo`); a modified click is left to the browser. */
export function jump(e: MouseEvent & { currentTarget: HTMLAnchorElement }) {
	if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
	if (goTo(decodeURIComponent(e.currentTarget.hash.slice(1)))) e.preventDefault();
}

/**
 * Follows the place in view in the page around `from`: the last of `selector` whose top has passed 120px under the
 * top of the page's scroller (`null` above the first). Calls `on` now and as the page scrolls; returns the stop.
 */
export function watchPlace(from: HTMLElement, selector: string, on: (id: string | null) => void): () => void {
	const scroller = from.closest<HTMLElement>('.screen');
	if (!scroller) return () => {};
	const look = () => {
		const line = scroller.getBoundingClientRect().top + 120;
		let at: string | null = null;
		for (const el of scroller.querySelectorAll<HTMLElement>(selector)) if (el.getBoundingClientRect().top <= line) at = el.id;
		on(at);
	};
	look();
	scroller.addEventListener('scroll', look, { passive: true });
	return () => scroller.removeEventListener('scroll', look);
}
