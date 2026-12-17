// The public face of CRAM: the share page, the about page, and the calm "removed" / "not here" pages.
// Dusk palette and lab tokens from web/src/lib/dx; the only gradient is an ordered Bayer dither drawn on canvas.

import type { LiveMeta } from './store';
// the app's own encoder, so the page and the app's share sheet draw the same code
import { encode, qrPath } from '../../web/src/lib/qr';

const GITHUB = 'https://github.com/nunera/cram';
/** The desktop app's `cram://` handler, and the server a `cram` started from a terminal runs. */
const APP_IMPORT = 'cram://import';
const LOCAL_IMPORT = 'http://127.0.0.1:7357/import';
const LOCAL_FRIENDS = 'http://127.0.0.1:7357/friends';

const esc = (s: string) =>
	s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/** Server-side fallback in UTC; the page script rewrites `<time data-local>` in the reader's own time zone. */
function time(ms: number): string {
	const d = new Date(ms);
	const text = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(d);
	return `<time datetime="${d.toISOString()}" data-local>${text}</time>`;
}

function size(bytes: number): string {
	if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const CSS = `
@font-face { font-family: 'Geist Pixel'; font-display: swap; src: url(/fonts/geist-pixel-latin-400-normal.woff2) format('woff2');
	unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; }
@font-face { font-family: 'Geist Pixel'; font-display: swap; src: url(/fonts/geist-pixel-latin-ext-400-normal.woff2) format('woff2');
	unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; }
@font-face { font-family: 'Geist Mono'; font-weight: 100 900; font-display: swap; src: url(/fonts/geist-mono-latin-wght-normal.woff2) format('woff2');
	unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; }
@font-face { font-family: 'Geist Mono'; font-weight: 100 900; font-display: swap; src: url(/fonts/geist-mono-latin-ext-wght-normal.woff2) format('woff2');
	unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; }
@font-face { font-family: 'Hanken Grotesk'; font-weight: 100 900; font-display: swap; src: url(/fonts/hanken-grotesk-latin-wght-normal.woff2) format('woff2');
	unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD; }
@font-face { font-family: 'Hanken Grotesk'; font-weight: 100 900; font-display: swap; src: url(/fonts/hanken-grotesk-latin-ext-wght-normal.woff2) format('woff2');
	unicode-range: U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF; }

:root {
	--h: 255; --c: 0.014;
	--ground: oklch(0.07 calc(var(--c) * 0.9) var(--h));
	--pane: oklch(0.12 var(--c) var(--h) / 0.92);
	--sunk: oklch(0.09 var(--c) var(--h) / 0.92);
	--line: oklch(0.9 calc(var(--c) * 2) var(--h) / 0.09);
	--line-2: oklch(0.9 calc(var(--c) * 2) var(--h) / 0.18);
	--line-3: oklch(0.9 calc(var(--c) * 2) var(--h) / 0.32);
	--ink: oklch(0.95 calc(var(--c) * 0.6) var(--h));
	--ink-2: oklch(0.82 var(--c) var(--h));
	--ink-3: oklch(0.68 calc(var(--c) * 1.2) var(--h));
	--a1: oklch(0.72 0.15 32); --a2: oklch(0.83 0.11 68); --a3: oklch(0.78 0.09 228);
	--accent-ink: oklch(0.85 0.09 45);
	--sans: 'Hanken Grotesk', system-ui, sans-serif;
	--mono: 'Geist Mono', ui-monospace, monospace;
	--pixel: 'Geist Pixel', 'Geist Mono', monospace;
	--ease: cubic-bezier(0.16, 1, 0.3, 1);
	--tap: 44px;
	color-scheme: dark;
}
*, *::before, *::after { box-sizing: border-box; }
html { background: var(--ground); -webkit-text-size-adjust: 100%; }
body {
	margin: 0; min-block-size: 100dvh; color: var(--ink); font-family: var(--sans); font-size: 16px; line-height: 1.55;
	font-feature-settings: 'ss01', 'cv11'; -webkit-font-smoothing: antialiased; overflow-x: hidden;
}
::selection { background: color-mix(in oklch, var(--a1) 38%, transparent); color: inherit; }
:focus-visible { outline: 1px solid var(--accent-ink); outline-offset: 2px; }
a { color: var(--accent-ink); text-decoration: none; }
a:hover { text-decoration: underline dotted; text-underline-offset: 0.25em; }
h1, h2, p, ol, ul, dl, dd, blockquote, figure { margin: 0; padding: 0; }

canvas.field { position: fixed; inset: 0; inline-size: 100vw; block-size: 100dvh; z-index: -1; pointer-events: none; }
.wrap { inline-size: min(1120px, 100% - 40px); margin-inline: auto; }

.top { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-block: 22px; }
.mark { display: inline-flex; line-height: 0; }
.mark img { display: block; block-size: 30px; inline-size: auto; }
.mark:hover { text-decoration: none; opacity: 0.85; }
.quiet { font-family: var(--mono); font-size: 12.5px; color: var(--ink-3); }
.quiet a { color: var(--ink-2); }
.quiet a:hover { color: var(--accent-ink); }

.mono { font-family: var(--mono); font-size: 12.5px; letter-spacing: 0; }
.faint { color: var(--ink-3); }
.soft { color: var(--ink-2); }
.num { font-variant-numeric: tabular-nums; }

.pane { background: var(--pane); border: 1px solid var(--line); }

/* the title block */
.head { padding-block: clamp(28px, 6vw, 72px) 28px; display: grid; gap: 14px; }
.title {
	font-family: var(--pixel); font-weight: 400; line-height: 1.02; letter-spacing: 0; color: var(--ink);
	font-size: clamp(40px, 7.4vw, 92px); text-wrap: balance; overflow-wrap: anywhere; max-inline-size: 18ch;
}
.title.long { font-size: clamp(32px, 5vw, 64px); max-inline-size: 24ch; }
.subject { font-size: clamp(18px, 2.2vw, 24px); font-weight: 500; color: var(--ink-2); text-wrap: balance; }
.byline { display: flex; flex-wrap: wrap; gap: 6px 18px; align-items: center; }
.byline b { color: var(--ink); font-weight: 500; }
.exam { display: inline-flex; align-items: center; gap: 8px; min-block-size: 26px; padding: 0 9px; border: 1px solid color-mix(in oklch, var(--a1) 55%, transparent); color: var(--accent-ink); }
.exam i { inline-size: 6px; block-size: 6px; background: var(--a1); }

/* the memory band: signature dither, seeded by the share id */
.band { position: relative; block-size: clamp(84px, 12vw, 132px); border-block: 1px solid var(--line); }
.band canvas { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; }
.caption { display: flex; justify-content: space-between; gap: 16px; padding-block: 10px 0; }

/* body grid */
.grid { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 18px; padding-block: 28px 18px; align-items: start; }
.main { display: grid; gap: 26px; padding: clamp(20px, 3vw, 32px); }
.note { display: grid; gap: 8px; }
.note p { font-size: 17px; color: var(--ink); white-space: pre-line; overflow-wrap: anywhere; max-inline-size: 60ch; }

.actions { display: flex; flex-wrap: wrap; gap: 10px; }
.btn {
	display: inline-flex; align-items: center; justify-content: center; gap: 10px; min-block-size: var(--tap); padding: 0 20px;
	font-family: var(--mono); font-size: 14px; font-weight: 500; border: 1px solid var(--line-3); border-radius: 4px; color: var(--ink);
	background: transparent; cursor: pointer;
	transition: background-color 160ms var(--ease), border-color 160ms var(--ease), color 160ms var(--ease);
}
.btn:hover { text-decoration: none; border-color: var(--ink-2); background: var(--line); }
.btn.primary { background: var(--ink); color: var(--ground); border-color: var(--ink); }
.btn.primary:hover { background: var(--accent-ink); border-color: var(--accent-ink); color: var(--ground); }
.btn svg { inline-size: 16px; block-size: 16px; flex: none; }
.hint { font-size: 14px; color: var(--ink-3); max-inline-size: 58ch; }

.counts { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); border: 1px solid var(--line); }
.counts div { padding: 12px 14px; display: flex; flex-direction: column; gap: 2px; }
.counts div + div { border-inline-start: 1px solid var(--line); }
.counts dd { font-family: var(--pixel); font-size: 26px; line-height: 1.1; color: var(--ink); }
.counts dt { font-family: var(--mono); font-size: 11.5px; color: var(--ink-3); order: 2; }
.counts .zero dd { color: var(--ink-3); }

.modules { padding: clamp(20px, 3vw, 28px); display: grid; gap: 14px; }
.modules h2, .get h2 { font-family: var(--mono); font-size: 12.5px; font-weight: 400; color: var(--ink-3); }
.modules ol { list-style: none; display: grid; }
.modules li { display: grid; grid-template-columns: 2.4em 1fr; gap: 10px; padding-block: 11px; border-block-start: 1px solid var(--line); align-items: baseline; }
.modules li:first-child { border-block-start: 0; padding-block-start: 0; }
.modules li span:first-child { font-family: var(--mono); font-size: 12px; color: var(--ink-3); }
.modules li span:last-child { font-weight: 500; overflow-wrap: anywhere; }
.modules .none { color: var(--ink-3); font-size: 14.5px; }

.side { display: grid; gap: 18px; }
.qr { padding: 18px; display: flex; align-items: center; gap: 18px; }
.qr svg { inline-size: 132px; block-size: 132px; flex: none; }
.qr p { color: var(--ink-2); font-size: 15px; }
.get { padding: clamp(20px, 3vw, 28px); display: grid; gap: 10px; }
.get p { color: var(--ink-2); font-size: 15px; }

.foot { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px 24px; padding-block: 10px 40px; }

/* about */
.hero { padding-block: clamp(40px, 9vw, 110px) 34px; display: grid; gap: 18px; }
.word { margin: 0; line-height: 0; }
.word img { display: block; block-size: clamp(64px, 13vw, 150px); inline-size: auto; max-inline-size: 100%; }
.tag { font-size: clamp(22px, 3vw, 34px); font-weight: 500; color: var(--ink); text-wrap: balance; }
.prose { display: grid; gap: 14px; padding: clamp(20px, 3vw, 32px); }
.prose h2 { font-size: 19px; font-weight: 600; }
.prose p, .prose li { color: var(--ink-2); max-inline-size: 62ch; }
.prose ul { list-style: none; display: grid; gap: 6px; }
.prose li { padding-inline-start: 18px; position: relative; }
.prose li::before { content: ''; position: absolute; inset-inline-start: 2px; inset-block-start: 0.62em; inline-size: 6px; block-size: 6px; background: var(--a2); }
.prose li.no::before { background: none; border: 1px solid var(--ink-3); }

/* removed / not found */
.message { min-block-size: calc(100dvh - 160px); display: grid; place-items: center; padding-block: 40px; }
.message .pane { inline-size: min(560px, 100%); padding: clamp(24px, 5vw, 40px); display: grid; gap: 16px; }
.message h1 { font-family: var(--pixel); font-weight: 400; font-size: clamp(30px, 6vw, 44px); line-height: 1.05; text-wrap: balance; }
.message p { color: var(--ink-2); }
.message .band { block-size: 72px; border: 0; margin-block: 4px; }

/* the code form on /link */
.codeform { display: grid; gap: 12px; }
.codeform label { font-family: var(--mono); font-size: 12.5px; color: var(--ink-3); }
.codeform .row { display: flex; flex-wrap: wrap; gap: 10px; }
.codeform input {
	flex: 1 1 14ch; min-inline-size: 0; min-block-size: var(--tap); padding: 0 14px; border: 1px solid var(--line-3); border-radius: 4px;
	background: var(--sunk); color: var(--ink); font-family: var(--pixel); font-size: 26px; letter-spacing: 3px; text-transform: uppercase;
}
.codeform input:focus-visible { outline: 1px solid var(--accent-ink); outline-offset: 2px; border-color: var(--ink-2); }
.codeform button { cursor: pointer; border-radius: 4px; }
.error { color: var(--accent-ink); }
.bigcode { font-family: var(--pixel); font-size: clamp(30px, 8vw, 44px); letter-spacing: 3px; color: var(--ink); }

@media (max-width: 860px) {
	.grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 560px) {
	.wrap { inline-size: calc(100% - 28px); }
	.counts { grid-template-columns: repeat(3, minmax(0, 1fr)); }
	.counts div + div { border-inline-start: 0; }
	.counts div:nth-child(n + 4) { border-block-start: 1px solid var(--line); }
	.counts div:not(:nth-child(3n + 1)) { border-inline-start: 1px solid var(--line); }
	.actions .btn { flex: 1 1 100%; }
	.caption span:last-child { display: none; }
}
@media (prefers-reduced-motion: reduce) {
	*, *::before, *::after { transition-duration: 0s !important; animation-duration: 0s !important; }
}
`;

// 8×8 Bayer, as in web/src/lib/dx/dither.ts. `field`: the faint dot ground. `band`: recall decaying between
// reviews, dithered coral → apricot → sky, revealed once by a dither dissolve (instant under reduced motion).
const SCRIPT = `
(() => {
	const B = (() => { let m = [[0]]; for (let n = 1; n < 8; n *= 2) { const x = Array.from({ length: n * 2 }, () => Array(n * 2).fill(0)); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = m[i][j] * 4; x[i][j] = v; x[i][j + n] = v + 2; x[i + n][j] = v + 3; x[i + n][j + n] = v + 1; } m = x; } return m.flat(); })();
	const thr = (x, y) => (B[(y & 7) * 8 + (x & 7)] + 0.5) / 64;
	const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
	const seeded = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

	function size(c) {
		const r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
		c.width = Math.max(1, Math.round(r.width * d)); c.height = Math.max(1, Math.round(r.height * d));
		const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
		return { g, w: r.width, h: r.height };
	}

	function field(c) {
		const { g, w, h } = size(c), p = 4;
		g.fillStyle = 'rgba(150,160,190,.2)';
		for (let y = 0; y * p < h; y++) for (let x = 0; x * p < w; x++) {
			const u = x * p / w, v = y * p / h;
			if (0.04 + 0.1 * u * v > thr(x, y)) g.fillRect(x * p, y * p, p - 1, p - 1);
		}
	}

	function band(c) {
		const rnd = seeded(c.dataset.seed || 'cram');
		// data-fade: one review, then no more (a removed share gets no updates): recall just fades out.
		const fade = c.dataset.fade === '1';
		const reviews = [0]; let gap = 0.035 + rnd() * 0.02;
		while (!fade && reviews[reviews.length - 1] + gap < 0.93) { reviews.push(reviews[reviews.length - 1] + gap); gap *= 1.55 + rnd() * 0.5; }
		const rec = (t) => { let k = 0; for (let i = 0; i < reviews.length; i++) if (t >= reviews[i]) k = i; const s = fade ? 0.13 : 0.04 * Math.pow(1.9, k); return Math.pow(1 + (19 / 81) * (t - reviews[k]) / s, -0.5); };
		const exam = c.dataset.exam === '1';
		const { g, w, h } = size(c), p = 3, top = 10, floor = h;
		const yOf = (r) => floor - (r - 0.62) / 0.38 * (floor - top);
		const cols = Math.ceil(w / p), cells = [];
		for (let x = 0; x < cols; x++) {
			const t = x / cols, y0 = Math.max(top, yOf(Math.max(0.62, rec(t))));
			for (let y = Math.floor(y0 / p); y * p < floor; y++) {
				const v = (y * p - y0) / (floor - y0);
				if (0.95 - v * 0.9 > thr(x, y)) cells.push(x, y);
			}
		}
		const a = [css('--a1'), css('--a2'), css('--a3')];
		const draw = (k) => {
			g.clearRect(0, 0, w, h);
			const grad = g.createLinearGradient(0, 0, w, 0);
			grad.addColorStop(0, a[0]); grad.addColorStop(0.55, a[1]); grad.addColorStop(1, a[2]);
			g.fillStyle = grad;
			for (let i = 0; i < cells.length; i += 2) {
				const x = cells[i], y = cells[i + 1];
				if (k >= 1 || k * 1.35 > (x / cols) * 0.8 + thr(x + 3, y + 5) * 0.35) g.fillRect(x * p, y * p, p, p);
			}
			g.strokeStyle = 'rgba(238,240,244,.85)'; g.lineWidth = 1.25; g.beginPath();
			const end = Math.min(1, k * 1.2);
			for (let x = 0; x <= w * end; x += 1) { const y = Math.max(top, yOf(Math.max(0.62, rec(x / w)))); x ? g.lineTo(x, y) : g.moveTo(x, y); }
			g.stroke();
			g.setLineDash([4, 5]); g.strokeStyle = 'rgba(238,240,244,.55)'; g.lineWidth = 1;
			g.beginPath(); g.moveTo(0, yOf(0.9) + 0.5); g.lineTo(w, yOf(0.9) + 0.5); g.stroke(); g.setLineDash([]);
			g.fillStyle = '#eef0f4';
			for (const r of reviews.slice(1)) if (r <= end) { g.beginPath(); g.arc(r * w, yOf(1), 2.6, 0, 7); g.fill(); }
			if (exam && k >= 1) { g.fillStyle = a[0]; g.fillRect(w - 2, 0, 2, h); }
		};
		if (still || c.dataset.drawn) return draw(1);
		c.dataset.drawn = '1';
		const t0 = performance.now(), dur = 1100;
		const step = (now) => { const k = Math.min(1, (now - t0) / dur); draw(1 - Math.pow(1 - k, 3)); if (k < 1) requestAnimationFrame(step); };
		requestAnimationFrame(step);
	}

	const paint = () => document.querySelectorAll('canvas[data-dither]').forEach((c) => (c.dataset.dither === 'band' ? band : field)(c));
	let queued = 0;
	addEventListener('resize', () => { cancelAnimationFrame(queued); queued = requestAnimationFrame(paint); });
	paint();

	const day = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
	document.querySelectorAll('time[data-local]').forEach((t) => { t.textContent = day.format(new Date(t.dateTime)); });
})();
`;

const ICON_OPEN = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" aria-hidden="true"><path d="M6 3H3v10h10v-3M9 3h4v4M13 3 7.5 8.5"/></svg>`;
const ICON_DOWN = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" aria-hidden="true"><path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M3 13.5h10"/></svg>`;

interface Head {
	origin: string;
	path: string;
	title: string;
	description: string;
}

function page(head: Head, body: string, nonce: string): string {
	const url = `${head.origin}${head.path}`;
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(head.title)}</title>
<meta name="description" content="${esc(head.description)}">
<meta name="theme-color" content="#05070b">
<meta property="og:type" content="website">
<meta property="og:site_name" content="CRAM">
<meta property="og:title" content="${esc(head.title)}">
<meta property="og:description" content="${esc(head.description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(head.origin)}/og.png">
<meta property="og:image:width" content="2400">
<meta property="og:image:height" content="1040">
<meta property="og:image:alt" content="CRAM: Learn it once. Keep it until the exam.">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${esc(url)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/geist-pixel-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/hanken-grotesk-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<style nonce="${nonce}">${CSS}</style>
</head>
<body>
<canvas class="field" data-dither="field" aria-hidden="true"></canvas>
${body}
<script nonce="${nonce}">${SCRIPT}</script>
</body>
</html>`;
}

function html(head: Head, body: string, status = 200, cache = 'no-cache', formAction = "'none'"): Response {
	const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
	return new Response(page(head, body, nonce), {
		status,
		headers: {
			'Content-Type': 'text/html; charset=utf-8',
			'Cache-Control': cache,
			// connect-src 'self': Cloudflare's own zone scripts (bot check, analytics) report to /cdn-cgi on this origin.
			'Content-Security-Policy': `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; connect-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action ${formAction}; frame-ancestors 'none'`,
			'X-Content-Type-Options': 'nosniff',
			'Referrer-Policy': 'strict-origin-when-cross-origin',
		},
	});
}

const TOP = `<header class="wrap top"><a class="mark" href="/" aria-label="CRAM home"><img src="/cram-lockup.svg" width="156" height="46" alt="CRAM"></a><span class="quiet"><a href="${GITHUB}">Get CRAM</a></span></header>`;

export function sharePage(origin: string, id: string, meta: LiveMeta): Response {
	const m = meta.manifest;
	const pageUrl = `${origin}/s/${id}`;
	const open = `${APP_IMPORT}?share=${encodeURIComponent(pageUrl)}`;
	const openInBrowser = `${LOCAL_IMPORT}?share=${encodeURIComponent(pageUrl)}`;
	const author = m.author.trim();
	const subject = m.subject.trim();
	const note = m.note.trim();
	const exam = meta.exam;
	const c = m.counts;

	const description =
		note.slice(0, 200) ||
		[subject, `${plural(c.units, 'unit')} and ${plural(c.cards, 'card')}`, author && `shared by ${author}`].filter(Boolean).join(' · ') + '. Open it in CRAM.';

	const examChip = exam
		? `<span class="exam mono"><i aria-hidden="true"></i>${esc(exam.label || 'Exam')}${exam.at !== null ? ` · ${time(exam.at)}` : ''}</span>`
		: '';
	const count = (n: number, one: string, many?: string) =>
		`<div${n === 0 ? ' class="zero"' : ''}><dt>${esc(n === 1 ? one : (many ?? `${one}s`))}</dt><dd class="num">${n.toLocaleString('en-US')}</dd></div>`;
	const modules = m.modules.filter((x) => x.trim());
	const moduleList = modules.length
		? `<ol>${modules.map((name, i) => `<li><span class="num">${String(i + 1).padStart(2, '0')}</span><span>${esc(name)}</span></li>`).join('')}</ol>`
		: `<p class="none">This course isn't split into modules.</p>`;
	const sourcesNote =
		c.sources > 0 && !m.includes.sources ? `<p class="hint">Source files aren't included, only page references to them.</p>` : '';
	const who = author ? esc(author) : 'the sharer';
	// dark on light with the four-module quiet zone, whatever the palette: phones read it
	const qr = encode(pageUrl);
	const box = qr.size + 8;
	const qrCode = `<svg viewBox="-4 -4 ${box} ${box}" role="img" aria-label="QR code for ${esc(pageUrl)}" shape-rendering="crispEdges"><rect x="-4" y="-4" width="${box}" height="${box}" fill="#f8f8f8"/><path d="${qrPath(qr)}" fill="#151515"/></svg>`;

	const body = `${TOP}
<main class="wrap">
	<section class="head">
		<h1 class="title${m.title.length > 34 ? ' long' : ''}">${esc(m.title)}</h1>
		${subject ? `<p class="subject">${esc(subject)}</p>` : ''}
		<div class="byline mono soft">${author ? `<span>Shared by <b>${esc(author)}</b></span>` : ''}${examChip}</div>
	</section>
	<figure class="band" aria-hidden="true"><canvas data-dither="band" data-seed="${id}" data-exam="${exam?.at != null ? 1 : 0}"></canvas></figure>
	<p class="caption mono faint"><span>Reviews land right before you'd forget${exam?.at != null ? ', all the way to the exam' : ''}.</span><span>Your progress starts fresh.</span></p>
	<div class="grid">
		<section class="pane main" aria-label="About this course">
			${note ? `<div class="note"><span class="mono faint">A note from ${who}</span><p>${esc(note)}</p></div>` : ''}
			<div class="actions">
				<a class="btn primary" href="${esc(open)}">${ICON_OPEN}Open in CRAM</a>
				<a class="btn" href="/v1/shares/${id}/bundle" download>${ICON_DOWN}Download .cram</a>
			</div>
			<p class="hint">Open in CRAM opens the CRAM app on this computer. You get the map and cards with fresh progress; when ${who} publishes an update, it merges in without touching your progress or your own edits.</p>
			<p class="hint">Running CRAM in a browser instead? <a href="${esc(openInBrowser)}">Open it there</a></p>
			<dl class="counts">${count(c.units, 'unit')}${count(c.cards, 'card')}${count(c.quizzes, 'quiz', 'quizzes')}${count(c.sources, 'source')}${count(c.chats, 'chat')}</dl>
			${sourcesNote}
		</section>
		<div class="side">
			<section class="pane qr" aria-label="On your phone">${qrCode}<p>Scan to open this page on your phone.</p></section>
			<section class="pane modules"><h2>Modules</h2>${moduleList}</section>
			<section class="pane get">
				<h2>Don't have CRAM yet?</h2>
				<p>CRAM is a free study app that runs on your own computer. It builds a map of units, teaches each one, and schedules reviews right before you'd forget.</p>
				<p><a href="${GITHUB}">Get it on GitHub</a></p>
			</section>
		</div>
	</div>
	<footer class="foot mono faint"><span>Revision ${meta.revision} · updated ${time(meta.updatedAt)} · ${size(meta.bytes)}</span><span><a href="/">About CRAM sharing</a></span></footer>
</main>`;

	return html({ origin, path: `/s/${id}`, title: `${m.title} · CRAM`, description }, body);
}

export function aboutPage(origin: string): Response {
	const body = `${TOP}
<main class="wrap">
	<section class="hero">
		<h1 class="word"><img src="/cram-lockup-large.svg" width="312" height="92" alt="CRAM"></h1>
		<p class="tag">Learn it once. Keep it until the exam.</p>
		<p class="mono faint">study maps · spaced repetition · agent tutors · checkpoint quizzes</p>
	</section>
	<figure class="band" aria-hidden="true"><canvas data-dither="band" data-seed="cram" data-exam="1"></canvas></figure>
	<p class="caption mono faint"><span>Each review lands right before you would forget.</span><span>exam</span></p>
	<div class="grid">
		<section class="pane prose">
			<h2>Course share links</h2>
			<p>This site holds courses shared from CRAM. If someone sent you a link, it opens a page here: press <b>Open in CRAM</b> to bring the course into CRAM on your computer, or download the <span class="mono">.cram</span> file to keep or pass on.</p>
			<p>When the person who shared it publishes an update, CRAM tells you and merges it in. Your progress and your own edits stay as they are.</p>
			<div class="actions"><a class="btn primary" href="${GITHUB}">Get CRAM on GitHub</a></div>
		</section>
		<section class="pane prose">
			<h2>What a share contains</h2>
			<ul>
				<li>The map: units, prerequisites and modules</li>
				<li>Every unit's cards</li>
				<li>Quizzes, chats and source files, only when the sharer includes them</li>
				<li class="no">Never anyone's progress: card memory, reviews and quiz answers stay on their computer</li>
			</ul>
		</section>
	</div>
	<footer class="foot mono faint"><span>Shares are unlisted: only people with the link can open one.</span><span><a href="${GITHUB}">github.com/nunera/cram</a></span></footer>
</main>`;
	return html(
		{ origin, path: '/', title: 'CRAM · course share links', description: 'Learn it once. Keep it until the exam. Open courses shared from CRAM, the study map with spaced repetition and agent tutors.' },
		body,
		200,
		'public, max-age=300',
	);
}

function message(origin: string, path: string, title: string, text: string, status: number): Response {
	const body = `${TOP}
<main class="wrap message">
	<section class="pane">
		<h1>${title}</h1>
		<figure class="band" aria-hidden="true"><canvas data-dither="band" data-seed="${status}" data-fade="1"></canvas></figure>
		${text}
		<p class="mono"><a href="/">About CRAM sharing</a> · <a href="${GITHUB}">Get CRAM</a></p>
	</section>
</main>`;
	return html({ origin, path, title: `${title} · CRAM`, description: 'Course share links for CRAM.' }, body, status);
}

export function removedPage(origin: string, id: string): Response {
	return message(
		origin,
		`/s/${id}`,
		'This share was removed',
		`<p>The person who shared this course took the link down.</p><p>If you already imported it, your copy is still in CRAM with all your progress. It just won't get updates.</p>`,
		410,
	);
}

export function notFoundPage(origin: string, path: string): Response {
	return message(
		origin,
		path,
		'Nothing at this link',
		`<p>There's no shared course here. Check that the whole link was copied: share links end in <span class="mono">/s/</span> and ten letters and digits.</p>`,
		404,
	);
}

/** Sign-in can't finish (expired, reused, cancelled at Google, or no verified email). */
export function signInFailedPage(origin: string, text: string): Response {
	return message(origin, '/v1/auth/google/callback', 'Sign-in didn\'t finish', `<p>${esc(text)}</p>`, 400);
}

/** Google said yes: the CRAM that showed the code picks the sign-in up on its own. */
export function signedInPage(origin: string, email: string): Response {
	return message(
		origin,
		'/v1/auth/google/callback',
		'You\'re signed in',
		`<p>Signed in as <b>${esc(email)}</b>. Go back to CRAM: it finishes on its own in a few seconds. You can close this tab.</p>`,
		200,
	);
}

/**
 * `/link`: type the code CRAM shows. The code is never taken from the address, so a link someone sends can't sign
 * you into their CRAM.
 */
export function linkPage(origin: string, error = '', status = 200): Response {
	const body = `${TOP}
<main class="wrap message">
	<section class="pane">
		<h1>Sign in to CRAM</h1>
		<p>Type the code CRAM is showing you right now. Then choose your Google account; CRAM signs in on its own.</p>
		<form class="codeform" method="post" action="/link">
			<label for="code">Code from CRAM</label>
			<div class="row">
				<input id="code" name="code" required autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text" maxlength="12" placeholder="ABCD-EFGH" autofocus${error ? ' aria-describedby="why" aria-invalid="true"' : ''}>
				<button class="btn primary" type="submit">Continue</button>
			</div>
			${error ? `<p class="error" id="why" role="alert">${esc(error)}</p>` : ''}
		</form>
		<p class="hint">Only use a code from a CRAM you opened yourself. If someone sent you a code, don't type it: it would sign them in as you.</p>
		<p class="mono"><a href="/privacy">What an account keeps</a> · <a href="/">About CRAM</a></p>
	</section>
</main>`;
	return html({ origin, path: '/link', title: 'Sign in · CRAM', description: 'Sign in to CRAM with the code it shows.' }, body, status, 'no-store', "'self'");
}

/** `/f/<code>`: a friend invite. Says nothing about who made it; the code works in CRAM under Friends. */
export function invitePage(origin: string, code: string): Response {
	return message(
		origin,
		`/f/${code}`,
		'A friend invite',
		`<p>Someone invited you to be friends on CRAM. In CRAM, open <b>Friends</b>, choose <b>Got a code?</b> and type:</p>
		<p class="bigcode">${esc(code)}</p>
		<p class="hint">Codes work once and last a week. Friends can send each other courses and see the ones shared with friends.</p>
		<p><a class="btn" href="${esc(`${LOCAL_FRIENDS}?invite=${encodeURIComponent(code)}`)}">Open in CRAM in this browser</a></p>`,
		200,
	);
}

/** `/privacy`: everything the service keeps, in plain words. */
export function privacyPage(origin: string): Response {
	const body = `${TOP}
<main class="wrap">
	<section class="head"><h1 class="title long">What CRAM keeps here</h1></section>
	<div class="grid">
		<section class="pane prose">
			<h2>Without an account</h2>
			<p>CRAM works fully on your own computer. Nothing leaves it unless you publish a course or sign in.</p>
			<h2>Published courses</h2>
			<ul>
				<li>The course you chose to share: units, cards, and quizzes, chats, source files and web links only when you tick them</li>
				<li>The last 5 revisions; deleting the share removes them</li>
				<li class="no">Never your progress: reviews, card memory and quiz answers stay on your computer</li>
			</ul>
		</section>
		<section class="pane prose">
			<h2>With an account (optional)</h2>
			<ul>
				<li>From Google: your Google id, email, name and photo</li>
				<li>What you add: school, major, a profile photo (stored without its location or camera details)</li>
				<li>Courses you list on your profile, with who may see each</li>
				<li>Friends, requests, blocks, invites and courses friends sent you</li>
				<li>Sign-in sessions: one ends after 30 days unused or 180 days at most</li>
				<li class="no">Your email is never shown to anyone. People can find you by it only if you turn that on</li>
			</ul>
			<p>Delete my account (in CRAM, Settings › Account) removes all of it at once. Signing out on a computer ends that computer's session.</p>
		</section>
	</div>
	<footer class="foot mono faint"><span><a href="/">About CRAM sharing</a></span><span><a href="${GITHUB}">github.com/nunera/cram</a></span></footer>
</main>`;
	return html({ origin, path: '/privacy', title: 'Privacy · CRAM', description: 'What the CRAM share service keeps, with and without an account.' }, body, 200, 'public, max-age=300');
}
