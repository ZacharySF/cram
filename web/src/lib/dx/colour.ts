/**
 * Just enough OKLab (Björn Ottosson's matrices) for the colour picker: a hex from `<input type=color>` to its oklch
 * hue, and an oklch colour back to the nearest hex inside sRGB, so the picker can show the hue that is in use.
 */

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

/** The oklch hue (degrees) of a `#rrggbb` colour; null for a grey, which has none. */
export function hexHue(hex: string): number | null {
	const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex.trim());
	if (!m) return null;
	const [r, g, b] = [m[1], m[2], m[3]].map((x) => toLinear(parseInt(x, 16) / 255));
	const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
	const md = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
	const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
	const A = 1.9779984951 * l - 2.428592205 * md + 0.4505937099 * s;
	const B = 0.0259040371 * l + 0.7827717662 * md - 0.808675766 * s;
	if (Math.hypot(A, B) < 0.02) return null;
	return Math.round((((Math.atan2(B, A) * 180) / Math.PI + 360) % 360) * 10) / 10;
}

/** linear sRGB of an oklch colour; channels may fall outside 0–1 */
function linear(l: number, c: number, h: number): [number, number, number] {
	const a = c * Math.cos((h * Math.PI) / 180);
	const b = c * Math.sin((h * Math.PI) / 180);
	const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
	return [
		4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
		-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
		-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S
	];
}

/** An oklch colour as `#rrggbb`, its chroma lowered until it fits sRGB (lightness and hue kept). */
export function oklchHex(l: number, c: number, h: number): string {
	const fits = (cc: number) => linear(l, cc, h).every((v) => v >= -0.0001 && v <= 1.0001);
	let lo = 0;
	let hi = c;
	if (!fits(c)) {
		for (let i = 0; i < 20; i++) {
			const mid = (lo + hi) / 2;
			if (fits(mid)) lo = mid;
			else hi = mid;
		}
		c = lo;
	}
	return `#${linear(l, c, h)
		.map((v) => Math.round(toGamma(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, '0'))
		.join('')}`;
}

/** An `oklch(l c h)` colour's relative luminance (WCAG), its chroma lowered into sRGB first as the browser does. */
function luminance(oklch: string): number {
	const m = /oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(oklch);
	if (!m) throw new Error(`not an oklch colour: ${oklch}`);
	const hex = oklchHex(+m[1], +m[2], +m[3]);
	const [r, g, b] = [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The WCAG contrast ratio of two `oklch(…)` colours, 1 to 21. */
export function contrast(a: string, b: string): number {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}
