/**
 * How CRAM's panes sit over the sky on this device: Transparency (how much of the sky shows through them) and Blur
 * (how much the sky behind them is blurred). Both are saved with the look and reach the CSS as two variables on the
 * root, `--dx-see` and `--dx-backdrop`, which lab.css turns into every pane's fill and frost (`glassVars`).
 *
 * The panes are made at different see-throughs: most at 0.92, Home's courses at 0.72 so the field shows, the dock
 * solid so a chat reads. One slider moves them all together: its usual setting keeps each exactly as made, the bottom
 * makes them all solid, the top makes them all equally clear (`CLEAREST`). Below and above the usual are two halves,
 * so `--dx-see` runs -1 (solid) through 0 (as made) to 1 (clearest).
 */

/** Transparency, in percent of the way from solid to the clearest; the usual is a quarter of the way. */
export const TRANSPARENCY = { min: 0, max: 100, step: 5, default: 25 } as const;
/** Blur, the radius in CSS pixels: none to frosted. */
export const BLUR = { min: 0, max: 20, step: 1, default: 0 } as const;

/**
 * The fill's opacity of every pane at the top of the slider. Over the brightest patch of the sky (Saturn's dither,
 * about 60% white) the secondary ink keeps 5:1 and the faint labels 3:1; any clearer and they don't.
 */
export const CLEAREST = 0.55;

/** The slider's level as `--dx-see`: -1 solid, 0 as made, 1 clearest. */
export function see(level: number): number {
	const { min, max, default: usual } = TRANSPARENCY;
	return level <= usual ? (level - usual) / (usual - min) : (level - usual) / (max - usual);
}

/** A pane made at opacity `made` at `--dx-see` `s`: what lab.css works out for its fill. */
export function paneAlpha(made: number, s: number): number {
	return made + (1 - made) * Math.max(0, -s) - (made - CLEAREST) * Math.max(0, s);
}

/** The transparency in use: the one chosen here, else solid when the system asks for less transparency, else the usual. */
export function transparencyNow(chosen: number | null, systemLess: boolean): number {
	return chosen ?? (systemLess ? TRANSPARENCY.min : TRANSPARENCY.default);
}

/** The root's variables for a transparency level and a blur. Solid panes hide the sky, so nothing is blurred behind them. */
export function glassVars(level: number, blur: number): string {
	const s = see(level);
	return `--dx-see: ${s}; --dx-backdrop: ${blur > 0 && s > -1 ? `blur(${blur}px)` : 'none'}`;
}

const onto = (v: number, r: { min: number; max: number; step: number }) => Math.min(r.max, Math.max(r.min, r.min + Math.round((v - r.min) / r.step) * r.step));
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Reads what was saved: a transparency chosen here (null: none yet) and the blur, each pulled onto its slider. */
export function readGlass(saved: { transparency?: unknown; blur?: unknown }): { transparency: number | null; blur: number } {
	return {
		transparency: finite(saved.transparency) ? onto(saved.transparency, TRANSPARENCY) : null,
		blur: finite(saved.blur) ? onto(saved.blur, BLUR) : BLUR.default
	};
}
