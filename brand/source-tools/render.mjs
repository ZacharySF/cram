// Renders every option (and the current wordmark) to PNG in headless Chromium, then one review sheet per option.
// Run after gen.mjs: node tools/render.mjs        (round 1: options/, sheets/, current/)
//            after gen2.mjs: node tools/render.mjs 2  (round 2, study map variants: options-2/, sheets-2/)
//   <dir>/<slug>/png/mark-{16,32}.png   from mark-16.svg (the favicon drawing)
//   <dir>/<slug>/png/mark-{64,512}.png  from mark.svg (the master)
//   <dir>/<slug>/png/mark-light-*.png   the same for light grounds, when the mark has no tile (mark-light.svg)
//   <dir>/<slug>/png/lockup-{dark,light}.png  128 px tall, transparent
//   <sheets>/<slug>.png, and sheets/current.png in round 1
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './browser.mjs';
import { OPTIONS, P } from './gen.mjs';
import { OPTIONS2 } from './gen2.mjs';

const ROUND2 = process.argv[2] === '2';
const SET = ROUND2 ? { list: OPTIONS2, dir: 'options-2', sheets: 'sheets-2' } : { list: OPTIONS, dir: 'options', sheets: 'sheets' };

const ROOT = path.resolve(import.meta.dirname, '..');
const TMP = fs.mkdtempSync('/tmp/cram-logo-');
const url = (p) => 'file://' + path.join(ROOT, p);
const svgSize = (file) => { const m = fs.readFileSync(path.join(ROOT, file), 'utf8').match(/viewBox="0 0 (\d+) (\d+)"/); return [+m[1], +m[2]]; };

const browser = await launch();
const page = await browser.newPage();

async function png(svg, w, h, out) {
	const f = path.join(TMP, 'one.html');
	fs.writeFileSync(f, `<!doctype html><style>html,body{margin:0;background:transparent}img{display:block}</style><img src="${url(svg)}" width=${w} height=${h}>`);
	await page.setViewportSize({ width: w, height: h });
	await page.goto('file://' + f);
	fs.mkdirSync(path.dirname(path.join(ROOT, out)), { recursive: true });
	await page.screenshot({ path: path.join(ROOT, out), omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } });
}

const css = `
@font-face { font-family: 'Geist Pixel'; src: url(${url('tools/fonts/geist-pixel-latin-400-normal.woff2')}); }
@font-face { font-family: 'Geist Mono'; src: url(${url('tools/fonts/geist-mono-latin-wght-normal.woff2')}); font-weight: 100 900; }
@font-face { font-family: 'Hanken Grotesk'; src: url(${url('tools/fonts/hanken-grotesk-latin-wght-normal.woff2')}); font-weight: 100 900; }
* { box-sizing: border-box; }
html, body { margin: 0; background: ${P.ground}; }
body { width: 960px; padding: 32px; color: ${P.ink}; font: 15px/1.45 'Hanken Grotesk', sans-serif; display: grid; gap: 20px; }
h1 { margin: 0; font: 400 30px/1 'Geist Pixel'; letter-spacing: 0.02em; }
header p { margin: 8px 0 0; color: oklch(0.8 0.012 255); max-width: 70ch; }
.lab { font: 11px/1 'Geist Mono', monospace; color: oklch(0.68 0.017 255); letter-spacing: 0.02em; }
.pane { border: 1px solid oklch(0.9 0.028 255 / 0.12); background: oklch(0.12 0.014 255); padding: 20px; display: grid; gap: 12px; align-content: start; min-width: 0; }
.pane.light { background: ${P.paper}; border-color: oklch(0.3 0.02 255 / 0.14); }
.pane.light .lab { color: oklch(0.45 0.02 255); }
.top { display: grid; grid-template-columns: 360px minmax(0, 1fr); gap: 20px; }
.hero { padding: 0; display: grid; place-items: center; height: 360px; }
.hero img { width: 320px; height: 320px; }
.locks { display: grid; gap: 20px; grid-template-rows: 1fr 1fr; }
.locks .pane { place-content: center start; }
.sizes { display: flex; gap: 20px; align-items: end; }
.sizes figure { margin: 0; display: grid; gap: 8px; justify-items: start; }
.px { image-rendering: pixelated; }
.row2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 20px; }
.tabs { display: flex; gap: 2px; padding: 8px 8px 0; background: oklch(0.2 0.01 255); }
.tab { display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 14px; font: 13px 'Hanken Grotesk'; color: oklch(0.75 0.01 255); min-width: 150px; }
.tab.on { background: oklch(0.27 0.012 255); color: oklch(0.95 0.005 255); }
.tabs.light { background: oklch(0.88 0.004 255); }
.tabs.light .tab { color: oklch(0.4 0.01 255); }
.tabs.light .tab.on { background: oklch(0.985 0.002 255); color: oklch(0.2 0.01 255); }
.tab i { width: 16px; height: 16px; background: oklch(0.55 0.01 255); display: block; }
.browser { padding: 0; overflow: hidden; }
.browser .lab { padding: 0 20px 16px; }
`;

function sheet({ name, line, big, bigPx, lockDark, lockLight, lockH, s16, s32, s64, l16 = s16, l32 = s32, l64 = s64 }) {
	const sizes = (bg) => {
		const [a, b, c] = bg === 'light' ? [l16, l32, l64] : [s16, s32, s64];
		return `
		<div class="pane ${bg}">
			<span class="lab">${bg === 'light' ? 'Light ground' : 'Dark ground'} · actual size, then enlarged</span>
			<div class="sizes">
				<figure>${c ? `<img src="${c}" width=64 height=64>` : '<span style="width:64px;height:64px"></span>'}<span class="lab">64</span></figure>
				<figure><img src="${b}" width=32 height=32><span class="lab">32</span></figure>
				<figure><img src="${a}" width=16 height=16><span class="lab">16</span></figure>
				<figure><img class="px" src="${b}" width=96 height=96><span class="lab">32 ×3</span></figure>
				<figure><img class="px" src="${a}" width=96 height=96><span class="lab">16 ×6</span></figure>
			</div>
		</div>`;
	};
	const tabs = (bg) => `<div class="pane browser ${bg}"><div class="tabs ${bg}"><div class="tab on"><img src="${bg === 'light' ? l16 : s16}" width=16 height=16>CRAM · MATH 251</div><div class="tab"><i></i>Canvas</div></div><span></span><span class="lab">Browser tab, 16 px favicon</span></div>`;
	return `<!doctype html><meta charset="utf-8"><style>${css}</style>
	<header><h1>${name}</h1><p>${line}</p></header>
	<div class="top">
		<div class="pane hero"><img ${bigPx ? 'class="px"' : ''} src="${big}"></div>
		<div class="locks">
			<div class="pane"><span class="lab">With wordmark · dark ground</span><img src="${lockDark}" height=${lockH}></div>
			<div class="pane light"><span class="lab">With wordmark · light ground</span><img src="${lockLight}" height=${lockH}></div>
		</div>
	</div>
	<div class="row2">${sizes('')}${sizes('light')}</div>
	<div class="row2">${tabs('')}${tabs('light')}</div>`;
}

async function shoot(html, out) {
	const f = path.join(TMP, 'sheet.html');
	fs.writeFileSync(f, html);
	await page.setViewportSize({ width: 960, height: 800 });
	await page.goto('file://' + f);
	await page.evaluate(() => document.fonts.ready);
	fs.mkdirSync(path.dirname(path.join(ROOT, out)), { recursive: true });
	await page.screenshot({ path: path.join(ROOT, out), fullPage: true });
}

for (const o of SET.list) {
	const d = `${SET.dir}/${o.slug}`;
	const marks = async (suffix) => {
		await png(`${d}/mark-16${suffix}.svg`, 16, 16, `${d}/png/mark${suffix}-16.png`);
		await png(`${d}/mark-16${suffix}.svg`, 32, 32, `${d}/png/mark${suffix}-32.png`);
		await png(`${d}/mark${suffix}.svg`, 64, 64, `${d}/png/mark${suffix}-64.png`);
		await png(`${d}/mark${suffix}.svg`, 512, 512, `${d}/png/mark${suffix}-512.png`);
	};
	await marks('');
	const light = fs.existsSync(path.join(ROOT, `${d}/mark-light.svg`));
	if (light) await marks('-light');
	for (const t of ['dark', 'light']) { const [w, h] = svgSize(`${d}/lockup-${t}.svg`); await png(`${d}/lockup-${t}.svg`, (w * 128) / h, 128, `${d}/png/lockup-${t}.png`); }
	const L = light ? '-light' : '';
	await shoot(sheet({
		name: o.name, line: o.line, big: url(`${d}/mark.svg`), lockDark: url(`${d}/lockup-dark.svg`), lockLight: url(`${d}/lockup-light.svg`), lockH: 96,
		s16: url(`${d}/png/mark-16.png`), s32: url(`${d}/png/mark-32.png`), s64: url(`${d}/png/mark-64.png`),
		l16: url(`${d}/png/mark${L}-16.png`), l32: url(`${d}/png/mark${L}-32.png`), l64: url(`${d}/png/mark${L}-64.png`)
	}), `${SET.sheets}/${o.slug}.png`);
	console.log('rendered', o.slug);
}

if (!ROUND2) {
// the current look: the pixel wordmark alone, and today's favicon
await png('current/favicon.svg', 16, 16, 'current/png/favicon-16.png');
await png('current/favicon.svg', 32, 32, 'current/png/favicon-32.png');
await png('current/favicon.svg', 64, 64, 'current/png/favicon-64.png');
for (const t of ['dark', 'light']) { const [w, h] = svgSize(`current/wordmark-${t}.svg`); await png(`current/wordmark-${t}.svg`, (w * 76) / h, 76, `current/png/wordmark-${t}.png`); }
await shoot(sheet({
	name: 'Current', line: 'Today: the Geist Pixel CRAM wordmark on its own, and the 16 px favicon from web/static (a coral dot triangle). No mark.',
	big: url('current/favicon.svg'), bigPx: true, lockDark: url('current/wordmark-dark.svg'), lockLight: url('current/wordmark-light.svg'), lockH: 57,
	s16: url('current/png/favicon-16.png'), s32: url('current/png/favicon-32.png'), s64: url('current/png/favicon-64.png')
}), 'sheets/current.png');
console.log('rendered current');
}

await browser.close();
fs.rmSync(TMP, { recursive: true });
