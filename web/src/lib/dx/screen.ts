/** A full-window element's size in device px and the screen scale it was measured at. */
export type ScreenSize = { W: number; H: number; ratio: number };

type Box = { inlineSize: number; blockSize: number };
type Entry = { contentBoxSize: readonly Box[]; devicePixelContentBoxSize?: readonly Box[] };
type Watched = 'content-box' | 'device-pixel-content-box';
type Observer = { observe(el: Element, options: { box: Watched }): void; disconnect(): void };
export type ObserverCtor = new (seen: (entries: Entry[]) => void) => Observer;

/** `css` in device px at `ratio`: the device box where it is reported and agrees with the ratio (an emulated ratio can leave it behind). */
export function deviceSize(css: Box, dev: Box | undefined, ratio: number): { W: number; H: number } {
	const W = dev && Math.abs(dev.inlineSize - css.inlineSize * ratio) < 2 ? dev.inlineSize : Math.round(css.inlineSize * ratio);
	const H = dev && Math.abs(dev.blockSize - css.blockSize * ratio) < 2 ? dev.blockSize : Math.round(css.blockSize * ratio);
	return { W, H };
}

/**
 * Calls `onSize` with `el`'s size in device px and the screen scale whenever they change; returns the stop. Zooming
 * the page changes the scale and the CSS size but not the device size, and moving the window to a screen with
 * another scale changes the device size but not the CSS size; an observer reports only its own box, so one watches
 * each.
 */
export function watchScreenSize(
	el: Element,
	onSize: (s: ScreenSize) => void,
	RO: ObserverCtor = ResizeObserver as unknown as ObserverCtor,
	scale: () => number = () => devicePixelRatio || 1
): () => void {
	let last: ScreenSize | null = null;
	const seen = ([e]: Entry[]) => {
		const ratio = scale();
		const { W, H } = deviceSize(e.contentBoxSize[0], e.devicePixelContentBoxSize?.[0], ratio);
		if (last && last.W === W && last.H === H && last.ratio === ratio) return;
		onSize((last = { W, H, ratio }));
	};
	const watching = (['content-box', 'device-pixel-content-box'] as const).map((box) => {
		const ro = new RO(seen);
		ro.observe(el, { box });
		return ro;
	});
	return () => watching.forEach((ro) => ro.disconnect());
}
