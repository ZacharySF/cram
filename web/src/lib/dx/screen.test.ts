import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watchScreenSize, type ObserverCtor, type ScreenSize } from './screen.ts';

/**
 * A window the tests lay out by hand, with a stand-in ResizeObserver that behaves like the browser's: each
 * observation reports only when the size of the box it watches has changed since its last report.
 */
function screen(ratio: number) {
	const watching: { box: string; seen: (e: never) => void; last: string | null }[] = [];
	const RO = class {
		#seen: (e: never) => void;
		constructor(seen: (e: never) => void) {
			this.#seen = seen;
		}
		observe(_el: Element, { box }: { box: string }) {
			watching.push({ box, seen: this.#seen, last: null });
		}
		disconnect() {
			watching.length = 0;
		}
	} as unknown as ObserverCtor;
	const sizes: ScreenSize[] = [];
	const s = { ratio };
	const stop = watchScreenSize({} as Element, (x) => sizes.push(x), RO, () => s.ratio);
	/** lays the window out at `css` (CSS px) and `dev` (device px) */
	const layout = (css: [number, number], dev: [number, number]) => {
		for (const w of watching) {
			const key = String(w.box === 'content-box' ? css : dev);
			if (key === w.last) continue;
			w.last = key;
			w.seen([{ contentBoxSize: [{ inlineSize: css[0], blockSize: css[1] }], devicePixelContentBoxSize: [{ inlineSize: dev[0], blockSize: dev[1] }] }] as never);
		}
	};
	return { s, sizes, layout, stop };
}

test('zooming the page out re-measures the sky, though the window keeps its device size', () => {
	const { s, sizes, layout } = screen(1.4);
	layout([1097, 546], [1536, 764]);
	s.ratio = 0.7;
	layout([2194, 1092], [1536, 764]);
	assert.deepEqual(sizes.at(-1), { W: 1536, H: 764, ratio: 0.7 });
});

test('moving the window to a screen with another scale re-measures it, though its CSS size stays', () => {
	const { s, sizes, layout } = screen(1);
	layout([1400, 900], [1400, 900]);
	s.ratio = 2;
	layout([1400, 900], [2800, 1800]);
	assert.deepEqual(sizes.at(-1), { W: 2800, H: 1800, ratio: 2 });
});

test('a change both boxes report is measured once', () => {
	const { s, sizes, layout } = screen(1);
	layout([1400, 900], [1400, 900]);
	s.ratio = 1.25;
	layout([1120, 720], [1400, 900]);
	layout([1120, 720], [1400, 901]);
	assert.deepEqual(
		sizes.map((x) => x.ratio),
		[1, 1.25, 1.25]
	);
	assert.equal(new Set(sizes.map((x) => `${x.W}x${x.H}@${x.ratio}`)).size, sizes.length, 'no size reported twice in a row');
});

test('stopping disconnects every observer', () => {
	const { s, sizes, layout, stop } = screen(1);
	layout([1400, 900], [1400, 900]);
	stop();
	s.ratio = 2;
	layout([700, 450], [1400, 900]);
	assert.equal(sizes.length, 1);
});
