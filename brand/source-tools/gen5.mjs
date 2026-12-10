// Final: every static and animated file of the CRAM mark, generated from the reference renderer
// (final/assets/cram-mark.js) so the files, the canvas and the app all draw the same pixels.
// Run: node tools/gen5.mjs, then node tools/render5.mjs (PNGs, favicon.ico, videos), then node tools/check5.mjs.
//
// final/assets/
//   mark/cram-mark-<scheme>-<512|256|128|64|32|16>.svg       the mark; 32 and 16 are their own drawings
//   tile/cram-tile-<scheme>-<…>.svg                            the alternative: the mark on a coral tile
//   animated/cram-<mark|tile>-animated-<px>.svg, -replay-256.svg  SMIL; plays once, the replay one again on hover
//   icons/…                                                    app icons, macOS, maskable PWA, Apple touch
//   lockups/cram-lockup-<horizontal|stacked>-<dark|light>[-tile]-<px>.svg   Geist Bold wordmark, outlined
//   favicon.svg, favicon-tile.svg                              16 px drawings, switch with prefers-color-scheme
//   cram-mark.mjs                                              the renderer as an ES module (for the app)
//   site.webmanifest                                           a PWA manifest using the icons
import fs from 'node:fs';
import path from 'node:path';
import { WORDMARKS, word } from './gen3.mjs';

await import('../final/assets/cram-mark.js');
const M = globalThis.CramMark;
const C = M.COLOURS;
const ROOT = path.resolve(import.meta.dirname, '..');
const A = path.join(ROOT, 'final/assets');
const put = (rel, body) => { const f = path.join(A, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, body); };
const doc = (w, h, body, title) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><title>${title}</title>${body}</svg>\n`;
const f3 = (v) => +v.toFixed(3);
for (const d of ['mark', 'tile', 'animated', 'icons', 'lockups']) fs.rmSync(path.join(A, d), { recursive: true, force: true });

const SCHEMES = ['dark', 'light', 'mono-white', 'mono-ink'];
export const MARK_SIZES = [512, 256, 128, 64, 32, 16];
for (const variant of ['mark', 'tile'])
	for (const scheme of SCHEMES) for (const px of MARK_SIZES) put(`${variant}/cram-${variant}-${scheme}-${px}.svg`, M.svgMark({ variant, scheme, px }));

// ── animated ──
for (const px of [512, 256, 128]) put(`animated/cram-mark-animated-${px}.svg`, M.svgAnimated({ variant: 'mark', px }));
put('animated/cram-mark-replay-256.svg', M.svgAnimated({ variant: 'mark', px: 256, replay: true }));
for (const px of [512, 256]) put(`animated/cram-tile-animated-${px}.svg`, M.svgAnimated({ variant: 'tile', px }));
put('animated/cram-tile-replay-256.svg', M.svgAnimated({ variant: 'tile', px: 256, replay: true }));

// ── icons ──
let gid = 0;
/** A faint Bayer light from the top left, as cells on the icon's device pixels, clipped by `clip` (an SVG shape). */
function glow(x0, y0, S, clip) {
	if (S < 64) return '';
	const pitch = M.pitchFor(S), id = `gl${++gid}`;
	let d = '';
	for (let gy = 0; gy * pitch < S; gy++) for (let gx = 0; gx * pitch < S; gx++) {
		const u = (gx * pitch) / S, v = (gy * pitch) / S;
		if (0.62 - (u + v) * 0.62 > M.thr(gx, gy)) d += `M${x0 + gx * pitch} ${y0 + gy * pitch}h${pitch}v${pitch}h-${pitch}z`;
	}
	return `<clipPath id="${id}">${clip}</clipPath><path clip-path="url(#${id})" shape-rendering="crispEdges" fill="${M.oklch(0.215, 0.03, 258)}" d="${d}"/>`;
}
/** The mark centred in a box of S px at (x, y), `share` of the box wide, on whole pixels. */
function markIn(x, y, S, share) {
	const px = Math.round(S * share), o = Math.round((S - px) / 2);
	return M.svgBody({ variant: 'mark', px, ox: x + o, oy: y + o });
}
const shadow = (id) => `<filter id="${id}" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="${'{dy}'}" stdDeviation="${'{sd}'}" flood-color="#000" flood-opacity="0.32"/></filter>`;

const ICON_SIZES = [1024, 512, 256, 128, 64, 48, 32, 16];
for (const S of ICON_SIZES) {
	// the main app icon: ink-blue rounded square, lit from the top left, the mark at 80% (the whole square below 64)
	const r = f3(S * 0.225), tile = `<rect width="${S}" height="${S}" rx="${r}"/>`;
	put(`icons/cram-app-icon-${S}.svg`, doc(S, S, `<rect width="${S}" height="${S}" rx="${r}" fill="${C.tileBlue}"/>${glow(0, 0, S, tile)}${markIn(0, 0, S, S <= 48 ? 1 : 0.8)}`, `CRAM app icon, ${S} px`));
	// the alternative: the coral tile drawing is the icon
	put(`icons/cram-tile-app-icon-${S}.svg`, M.svgMark({ variant: 'tile', px: S }));
}
for (const S of [1024, 512, 256, 128, 64]) {
	// macOS: the body is 824/1024 of the canvas with a soft shadow, as in Apple's icon template
	const B = Math.round((S * 824) / 1024), o = Math.round((S - B) / 2), r = f3(B * 0.225), id = `sh${S}`;
	const sh = shadow(id).replace('{dy}', f3(S * 0.012)).replace('{sd}', f3(S * 0.014));
	const body = `<rect x="${o}" y="${o}" width="${B}" height="${B}" rx="${r}"/>`;
	put(`icons/cram-macos-${S}.svg`, doc(S, S, `<defs>${sh}</defs><g filter="url(#${id})"><rect x="${o}" y="${o}" width="${B}" height="${B}" rx="${r}" fill="${C.tileBlue}"/></g>${glow(o, o, B, body)}${markIn(o, o, B, 0.8)}`, `CRAM macOS icon, ${S} px`));
	put(`icons/cram-tile-macos-${S}.svg`, doc(S, S, `<defs>${sh}</defs><g filter="url(#${id})"><rect x="${o}" y="${o}" width="${B}" height="${B}" rx="${r}" fill="${C.coral}"/></g>${M.svgBody({ variant: 'tile', px: B, ox: o, oy: o, tile: false })}`, `CRAM macOS icon, coral tile, ${S} px`));
}
for (const S of [512, 192]) {
	// maskable PWA: full bleed, everything inside the central 80% circle (the safe zone)
	const sq = `<rect width="${S}" height="${S}"/>`;
	put(`icons/cram-maskable-${S}.svg`, doc(S, S, `<rect width="${S}" height="${S}" fill="${C.tileBlue}"/>${glow(0, 0, S, sq)}${markIn(0, 0, S, 0.66)}`, `CRAM maskable icon, ${S} px`));
	const px = Math.round(S * 0.9), o = Math.round((S - px) / 2);
	put(`icons/cram-tile-maskable-${S}.svg`, doc(S, S, `<rect width="${S}" height="${S}" fill="${C.coral}"/>${M.svgBody({ variant: 'tile', px, ox: o, oy: o, tile: false })}`, `CRAM maskable icon, coral tile, ${S} px`));
}
{
	// Apple touch icon: full bleed, no transparency; iOS rounds the corners itself
	const S = 180, sq = `<rect width="${S}" height="${S}"/>`;
	put('icons/apple-touch-icon.svg', doc(S, S, `<rect width="${S}" height="${S}" fill="${C.tileBlue}"/>${glow(0, 0, S, sq)}${markIn(0, 0, S, 0.78)}`, 'CRAM Apple touch icon'));
	put('icons/apple-touch-icon-tile.svg', doc(S, S, `<rect width="${S}" height="${S}" fill="${C.coral}"/>${M.svgBody({ variant: 'tile', px: S, tile: false })}`, 'CRAM Apple touch icon, coral tile'));
}

// ── favicons: the 16 px drawing, switching colours with the browser's scheme ──
function favicon(variant) {
	const dark = M.svgBody({ variant, scheme: 'dark', px: 16 }), light = M.svgBody({ variant, scheme: 'light', px: 16 });
	return doc(16, 16, `<style>.l{display:none}@media (prefers-color-scheme: light){.d{display:none}.l{display:inline}}</style><g class="d">${dark}</g><g class="l">${light}</g>`, 'CRAM');
}
put('favicon.svg', favicon('mark'));
put('favicon-tile.svg', favicon('tile'));

// ── lockups with the Geist Bold wordmark ──
const GEIST = WORDMARKS.geist;
// the mark's ink box in its 64-unit drawing (C left edge to dot right edge, C top to bottom)
const MB = (() => { const d = M.DRAWINGS.mark[64]; return { x0: d.C.cx - d.C.R - d.C.w / 2, x1: d.dot.x + d.dot.r, y0: d.C.cy - d.C.R - d.C.w / 2, y1: d.C.cy + d.C.R + d.C.w / 2 }; })();
function horizontal(variant, scheme, H) {
	const k = H / 64, ink = scheme === 'dark' ? C.ink : C.inkOnPaper, cap = Math.round(25 * k);
	if (variant === 'mark') {
		// cropped to the ink: the mark's box starts at x = 0, the wordmark follows after a gap of 12 units
		const ox = -Math.round(MB.x0 * k), oy = -Math.round(MB.y0 * k), h = Math.round((MB.y1 - MB.y0) * k);
		const x0 = Math.round((MB.x1 + 12) * k) + ox, base = Math.round(h / 2 + cap / 2);
		const w = word(GEIST.font, x0, base, cap, ink, GEIST.track);
		return doc(Math.ceil(x0 + w.width), h, M.svgBody({ variant, scheme, px: H, ox, oy }) + w.svg, `CRAM lockup, horizontal, ${scheme}`);
	}
	const x0 = Math.round(H * 1.22), base = Math.round(H / 2 + cap / 2), w = word(GEIST.font, x0, base, cap, ink, GEIST.track);
	return doc(Math.ceil(x0 + w.width), H, M.svgBody({ variant, scheme, px: H }) + w.svg, `CRAM lockup, horizontal, coral tile, ${scheme}`);
}
function stacked(variant, scheme, H) {
	const k = H / 64, ink = scheme === 'dark' ? C.ink : C.inkOnPaper, cap = Math.round(17 * k), gap = Math.round(11 * k);
	const probe = word(GEIST.font, 0, 0, cap, ink, GEIST.track), W = Math.ceil(Math.max(probe.width, H));
	let mark, bottom;
	if (variant === 'mark') {
		const cx = ((MB.x0 + MB.x1) / 2) * k, oy = -Math.round(MB.y0 * k);
		mark = M.svgBody({ variant, scheme, px: H, ox: Math.round(W / 2 - cx), oy });
		bottom = Math.round((MB.y1 - MB.y0) * k);
	} else {
		mark = M.svgBody({ variant, scheme, px: H, ox: Math.round((W - H) / 2), oy: 0 });
		bottom = H;
	}
	const base = bottom + gap + cap, w = word(GEIST.font, Math.round((W - probe.width) / 2), base, cap, ink, GEIST.track);
	return doc(W, base, mark + w.svg, `CRAM lockup, stacked${variant === 'tile' ? ', coral tile' : ''}, ${scheme}`);
}
for (const variant of ['mark', 'tile']) for (const scheme of ['dark', 'light']) {
	const sfx = `${scheme}${variant === 'tile' ? '-tile' : ''}`;
	for (const H of [64, 128]) put(`lockups/cram-lockup-horizontal-${sfx}-${H}.svg`, horizontal(variant, scheme, H));
	put(`lockups/cram-lockup-stacked-${sfx}-128.svg`, stacked(variant, scheme, 128));
}

// ── the renderer as an ES module, and a manifest ──
const src = fs.readFileSync(path.join(A, 'cram-mark.js'), 'utf8');
put('cram-mark.mjs', `// Generated from cram-mark.js by tools/gen5.mjs; edit that file.\n${src}\nexport default globalThis.CramMark;\n`);
put('site.webmanifest', JSON.stringify({
	name: 'CRAM', short_name: 'CRAM', background_color: C.ground, theme_color: C.ground, display: 'standalone',
	icons: [
		{ src: 'icons/cram-app-icon-512.png', sizes: '512x512', type: 'image/png' },
		{ src: 'icons/cram-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
		{ src: 'icons/cram-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' }
	]
}, null, '\t') + '\n');

console.log('wrote', fs.readdirSync(A, { recursive: true }).filter((f) => f.endsWith('.svg')).length, 'SVGs');
