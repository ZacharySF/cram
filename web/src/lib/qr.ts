/**
 * A QR code encoder for share links (ISO/IEC 18004): byte mode (UTF-8), error correction level M, versions 1–10
 * (up to 213 bytes, far more than a share URL needs), the mask chosen by the standard's penalty score. No
 * dependencies, so the share service's page draws the same code (share/src/pages.ts imports this file).
 */

/** A QR code: `size` × `size` modules, row by row, `true` for dark. */
export interface Qr {
	version: number;
	size: number;
	mask: number;
	modules: boolean[][];
}

/** Error correction codewords per block and number of blocks at level M, by version (index 0 unused). */
const ECC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
export const MAX_VERSION = 10;
/** Level M in the format information (L 01, M 00, Q 11, H 10). */
const LEVEL_M = 0;

/** Modules left for data and error correction once the function patterns are drawn. */
function rawModules(v: number): number {
	let n = (16 * v + 128) * v + 64;
	if (v >= 2) {
		const align = Math.floor(v / 7) + 2;
		n -= (25 * align - 10) * align - 55;
		if (v >= 7) n -= 36;
	}
	return n;
}

const dataCodewords = (v: number) => Math.floor(rawModules(v) / 8) - ECC_PER_BLOCK[v] * BLOCKS[v];

/** Bytes a version holds in byte mode (4-bit mode, 8- or 16-bit count). */
export function capacity(v: number): number {
	return Math.floor((dataCodewords(v) * 8 - 4 - (v < 10 ? 8 : 16)) / 8);
}

// ── GF(256) with the QR polynomial x^8 + x^4 + x^3 + x^2 + 1

function gfMul(x: number, y: number): number {
	let z = 0;
	for (let i = 7; i >= 0; i--) {
		z = (z << 1) ^ ((z >>> 7) * 0x11d);
		z ^= ((y >>> i) & 1) * x;
	}
	return z;
}

/** The Reed–Solomon generator of `degree`, highest coefficient (1) dropped. */
function generator(degree: number): number[] {
	const g = new Array<number>(degree).fill(0);
	g[degree - 1] = 1;
	let root = 1;
	for (let i = 0; i < degree; i++) {
		for (let j = 0; j < degree; j++) {
			g[j] = gfMul(g[j], root);
			if (j + 1 < degree) g[j] ^= g[j + 1];
		}
		root = gfMul(root, 2);
	}
	return g;
}

function remainder(data: number[], gen: number[]): number[] {
	const out = new Array<number>(gen.length).fill(0);
	for (const b of data) {
		const factor = b ^ out.shift()!;
		out.push(0);
		gen.forEach((c, i) => (out[i] ^= gfMul(c, factor)));
	}
	return out;
}

/** Data codewords split into blocks, each with its error correction, interleaved. */
function codewords(data: number[], v: number): number[] {
	const blocks = BLOCKS[v];
	const ecc = ECC_PER_BLOCK[v];
	const total = Math.floor(rawModules(v) / 8);
	const short = blocks - (total % blocks);
	const shortLen = Math.floor(total / blocks) - ecc;
	const gen = generator(ecc);
	const split: { data: number[]; ecc: number[] }[] = [];
	for (let i = 0, k = 0; i < blocks; i++) {
		const len = shortLen + (i < short ? 0 : 1);
		const d = data.slice(k, k + len);
		k += len;
		split.push({ data: d, ecc: remainder(d, gen) });
	}
	const out: number[] = [];
	for (let i = 0; i <= shortLen; i++) for (const b of split) if (i < b.data.length) out.push(b.data[i]);
	for (let i = 0; i < ecc; i++) for (const b of split) out.push(b.ecc[i]);
	return out;
}

/** The data codewords for `bytes` at version `v`: mode, count, bytes, terminator, padding. */
function dataBits(bytes: Uint8Array, v: number): number[] {
	const bits: number[] = [];
	const put = (value: number, len: number) => {
		for (let i = len - 1; i >= 0; i--) bits.push((value >>> i) & 1);
	};
	put(0b0100, 4);
	put(bytes.length, v < 10 ? 8 : 16);
	for (const b of bytes) put(b, 8);
	const room = dataCodewords(v) * 8;
	put(0, Math.min(4, room - bits.length));
	put(0, (8 - (bits.length % 8)) % 8);
	for (let pad = 0xec; bits.length < room; pad ^= 0xec ^ 0x11) put(pad, 8);
	const out: number[] = [];
	for (let i = 0; i < bits.length; i += 8) out.push(bits.slice(i, i + 8).reduce((n, b) => (n << 1) | b, 0));
	return out;
}

/** Row/column centres of the alignment patterns. */
function alignment(v: number): number[] {
	if (v === 1) return [];
	const count = Math.floor(v / 7) + 2;
	const step = Math.floor((v * 8 + count * 3 + 5) / (count * 4 - 4)) * 2;
	const out = [6];
	for (let pos = v * 4 + 10; out.length < count; pos -= step) out.splice(1, 0, pos);
	return out;
}

/** Remainder of a BCH code: `value` shifted by the generator's degree, reduced by `poly`. */
function bch(value: number, poly: number, degree: number): number {
	let r = value << degree;
	for (let i = 31 - Math.clz32(r); i >= degree; i--) if ((r >>> i) & 1) r ^= poly << (i - degree);
	return (value << degree) | r;
}

const MASKS: ((r: number, c: number) => boolean)[] = [
	(r, c) => (r + c) % 2 === 0,
	(r) => r % 2 === 0,
	(_, c) => c % 3 === 0,
	(r, c) => (r + c) % 3 === 0,
	(r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
	(r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
	(r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
	(r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
];

class Grid {
	readonly size: number;
	readonly dark: boolean[][];
	readonly fixed: boolean[][];
	constructor(size: number) {
		this.size = size;
		this.dark = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
		this.fixed = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
	}
	set(r: number, c: number, dark: boolean) {
		this.dark[r][c] = dark;
		this.fixed[r][c] = true;
	}
}

function drawFunctionPatterns(g: Grid, v: number) {
	const n = g.size;
	for (let i = 0; i < n; i++) {
		g.set(6, i, i % 2 === 0);
		g.set(i, 6, i % 2 === 0);
	}
	for (const [r0, c0] of [
		[3, 3],
		[3, n - 4],
		[n - 4, 3]
	]) {
		for (let dr = -4; dr <= 4; dr++) {
			for (let dc = -4; dc <= 4; dc++) {
				const r = r0 + dr;
				const c = c0 + dc;
				if (r < 0 || r >= n || c < 0 || c >= n) continue;
				const d = Math.max(Math.abs(dr), Math.abs(dc));
				g.set(r, c, d !== 2 && d !== 4);
			}
		}
	}
	const centres = alignment(v);
	const last = centres.length - 1;
	centres.forEach((r, i) =>
		centres.forEach((c, j) => {
			// the three corners with finders have none
			if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
			for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) g.set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
		})
	);
	drawFormat(g, 0);
	if (v >= 7) {
		const bits = bch(v, 0x1f25, 12);
		for (let i = 0; i < 18; i++) {
			const dark = ((bits >>> i) & 1) === 1;
			const a = n - 11 + (i % 3);
			const b = Math.floor(i / 3);
			g.set(a, b, dark);
			g.set(b, a, dark);
		}
	}
}

/** The 15 format bits (level M, `mask`) in both copies, plus the always-dark module. */
function drawFormat(g: Grid, mask: number) {
	const n = g.size;
	const bits = bch((LEVEL_M << 3) | mask, 0x537, 10) ^ 0x5412;
	const bit = (i: number) => ((bits >>> i) & 1) === 1;
	for (let i = 0; i <= 5; i++) g.set(i, 8, bit(i));
	g.set(7, 8, bit(6));
	g.set(8, 8, bit(7));
	g.set(8, 7, bit(8));
	for (let i = 9; i < 15; i++) g.set(8, 14 - i, bit(i));
	for (let i = 0; i < 8; i++) g.set(8, n - 1 - i, bit(i));
	for (let i = 8; i < 15; i++) g.set(n - 15 + i, 8, bit(i));
	g.set(n - 8, 8, true);
}

/** Places the codeword bits in the two-column zigzag, right to left, skipping the timing column. */
function drawCodewords(g: Grid, data: number[]) {
	const n = g.size;
	let i = 0;
	for (let right = n - 1; right >= 1; right -= 2) {
		if (right === 6) right = 5;
		for (let vert = 0; vert < n; vert++) {
			for (let j = 0; j < 2; j++) {
				const c = right - j;
				const upward = ((right + 1) & 2) === 0;
				const r = upward ? n - 1 - vert : vert;
				if (g.fixed[r][c]) continue;
				if (i < data.length * 8) g.dark[r][c] = ((data[i >>> 3] >>> (7 - (i & 7))) & 1) === 1;
				i++;
			}
		}
	}
}

function applyMask(g: Grid, mask: number) {
	const f = MASKS[mask];
	for (let r = 0; r < g.size; r++) for (let c = 0; c < g.size; c++) if (!g.fixed[r][c] && f(r, c)) g.dark[r][c] = !g.dark[r][c];
}

/**
 * The standard's penalty, scored as Project Nayuki's reference generator does (encoders differ in how they read
 * the finder rule, so they can pick different masks; any mask scans): runs of five or more, 2×2 blocks, 1:1:3:1:1
 * finder-like runs (at any scale) with four light widths on one side, and dark/light imbalance.
 */
export function penalty(m: boolean[][]): number {
	const n = m.length;
	let score = 0;
	// the last seven run lengths, newest first; the light border outside the symbol counts toward the first and last
	const finders = (h: number[]) => {
		const w = h[1];
		const core = w > 0 && h[2] === w && h[3] === w * 3 && h[4] === w && h[5] === w;
		return (core && h[0] >= w * 4 && h[6] >= w ? 1 : 0) + (core && h[6] >= w * 4 && h[0] >= w ? 1 : 0);
	};
	const push = (run: number, h: number[]) => {
		h.pop();
		h.unshift(h[0] === 0 ? run + n : run);
	};
	const line = (get: (i: number) => boolean) => {
		const history = [0, 0, 0, 0, 0, 0, 0];
		let color = false;
		let run = 0;
		for (let i = 0; i < n; i++) {
			if (get(i) === color) {
				run++;
				if (run === 5) score += 3;
				else if (run > 5) score++;
			} else {
				push(run, history);
				if (!color) score += finders(history) * 40;
				color = get(i);
				run = 1;
			}
		}
		if (color) {
			push(run, history);
			run = 0;
		}
		push(run + n, history);
		score += finders(history) * 40;
	};
	for (let r = 0; r < n; r++) line((c) => m[r][c]);
	for (let c = 0; c < n; c++) line((r) => m[r][c]);
	for (let r = 0; r + 1 < n; r++) {
		for (let c = 0; c + 1 < n; c++) {
			const d = m[r][c];
			if (m[r][c + 1] === d && m[r + 1][c] === d && m[r + 1][c + 1] === d) score += 3;
		}
	}
	let dark = 0;
	for (const row of m) for (const x of row) if (x) dark++;
	const total = n * n;
	score += Math.ceil(Math.abs(dark * 20 - total * 10) / total - 1) * 10;
	return score;
}

/**
 * Encodes `text` (as UTF-8) in the smallest version 1–10 at level M. `mask` forces one of the eight masks; by
 * default the one with the lowest penalty is used (the first on a tie). Throws when the text doesn't fit.
 */
export function encode(text: string, mask?: number): Qr {
	const bytes = new TextEncoder().encode(text);
	let v = 1;
	while (v <= MAX_VERSION && capacity(v) < bytes.length) v++;
	if (v > MAX_VERSION) throw new RangeError(`Too long for a QR code here: ${bytes.length} bytes (at most ${capacity(MAX_VERSION)}).`);
	if (mask !== undefined && !(Number.isInteger(mask) && mask >= 0 && mask < 8)) throw new RangeError(`No mask ${mask}: masks are 0–7.`);
	const all = codewords(dataBits(bytes, v), v);
	const build = (k: number) => {
		const g = new Grid(v * 4 + 17);
		drawFunctionPatterns(g, v);
		drawCodewords(g, all);
		applyMask(g, k);
		drawFormat(g, k);
		return g;
	};
	let best = mask ?? 0;
	if (mask === undefined) {
		let lowest = Infinity;
		for (let k = 0; k < 8; k++) {
			const p = penalty(build(k).dark);
			if (p < lowest) {
				lowest = p;
				best = k;
			}
		}
	}
	const g = build(best);
	return { version: v, size: g.size, mask: best, modules: g.dark };
}

/** An SVG path of the dark modules, one unit per module (runs in a row merged), for a `0 0 size size` viewBox. */
export function qrPath(qr: Qr): string {
	let d = '';
	qr.modules.forEach((row, r) => {
		for (let c = 0; c < qr.size; c++) {
			if (!row[c]) continue;
			let end = c;
			while (end + 1 < qr.size && row[end + 1]) end++;
			d += `M${c} ${r}h${end - c + 1}v1h${-(end - c + 1)}z`;
			c = end;
		}
	});
	return d;
}
