/** The 4 × 4 Bayer matrix: cell i lights once the level passes its threshold. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** A CSS mask `url(…)` with `level` of the 16 cells lit, one cell per 2 px: tile it over a colour for ordered dither. */
export function bayer(level: number): string {
	let cells = '';
	BAYER.forEach((t, i) => {
		if (t < level) cells += `<rect x='${i % 4}' y='${i >> 2}' width='1' height='1'/>`;
	});
	const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='4' height='4' shape-rendering='crispEdges'>${cells}</svg>`;
	return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** `--d2` … `--d14`: the dither densities as CSS variables, for a mock root's `style`. */
export const DITHER_VARS = [2, 4, 6, 8, 10, 12, 14].map((l) => `--d${l}: ${bayer(l)}`).join('; ');
