// Rounds 3 and 4: renders every option to PNG in headless Chromium and draws one review sheet per option.
// Run after gen3.mjs: node tools/render3.mjs [slug…]          (options-3/, sheets-3/, both wordmarks)
//     after gen4.mjs: node tools/render3.mjs --r4 [slug…]     (options-4/, sheets-4/, Geist Bold only, motion frames)
//   <dir>/<slug>/png/mark{,-light}-{512,128,64}.png   from the per-size masters
//   <dir>/<slug>/png/mark-16{,-light}-{16,32}.png     from the 16-unit drawing
//   <dir>/<slug>/png/app-icon-{512,128,64,48}.png
//   <sheets>/<slug>.png
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './browser.mjs';
import { P } from './gen.mjs';
import { OPTIONS3 } from './gen3.mjs';
import { OPTIONS4 } from './gen4.mjs';

const R4 = process.argv.includes('--r4');
const SET = R4 ? { list: OPTIONS4, dir: 'options-4', sheets: 'sheets-4', words: ['geist'] } : { list: OPTIONS3, dir: 'options-3', sheets: 'sheets-3', words: ['pixel', 'geist'] };

const ROOT = path.resolve(import.meta.dirname, '..');
const TMP = fs.mkdtempSync('/tmp/cram-logo-3-');
const url = (p) => 'file://' + path.join(ROOT, p);
const browser = await launch();
const page = await browser.newPage();

async function png(svg, size, out) {
	const f = path.join(TMP, 'one.html');
	fs.writeFileSync(f, `<!doctype html><style>html,body{margin:0;background:transparent}img{display:block}</style><img src="${url(svg)}" width=${size} height=${size}>`);
	await page.setViewportSize({ width: size, height: size });
	await page.goto('file://' + f);
	fs.mkdirSync(path.dirname(path.join(ROOT, out)), { recursive: true });
	await page.screenshot({ path: path.join(ROOT, out), omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
}

const css = `
@font-face { font-family: 'Geist Pixel'; src: url(${url('tools/fonts/geist-pixel-latin-400-normal.woff2')}); }
@font-face { font-family: 'Geist Mono'; src: url(${url('tools/fonts/geist-mono-latin-wght-normal.woff2')}); font-weight: 100 900; }
@font-face { font-family: 'Hanken Grotesk'; src: url(${url('tools/fonts/hanken-grotesk-latin-wght-normal.woff2')}); font-weight: 100 900; }
@font-face { font-family: 'Geist'; src: url(${url('tools/fonts/geist-latin-wght-normal.woff2')}); font-weight: 100 900; }
* { box-sizing: border-box; }
html, body { margin: 0; background: ${P.ground}; }
body { width: 960px; padding: 32px; color: ${P.ink}; font: 15px/1.45 'Hanken Grotesk', sans-serif; display: grid; gap: 16px; }
h1 { margin: 0; font: 600 30px/1 'Geist'; letter-spacing: -0.02em; }
header p { margin: 8px 0 0; color: oklch(0.8 0.012 255); max-width: 70ch; }
.lab { font: 11px/1 'Geist Mono', monospace; color: oklch(0.68 0.017 255); letter-spacing: 0.02em; }
.pane { border: 1px solid oklch(0.9 0.028 255 / 0.12); background: oklch(0.12 0.014 255); padding: 18px; display: grid; gap: 12px; align-content: start; min-width: 0; }
.pane.light { background: ${P.paper}; border-color: oklch(0.3 0.02 255 / 0.14); }
.pane.light .lab { color: oklch(0.45 0.02 255); }
.top { display: grid; grid-template-columns: 514px minmax(0, 1fr); gap: 16px; }
.hero { padding: 0; display: grid; place-items: center; height: 514px; }
.quad { display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; gap: 16px; }
.quad .pane { place-content: center; justify-items: center; }
.sizes { display: flex; gap: 24px; align-items: end; }
.sizes figure, .dock figure { margin: 0; display: grid; gap: 8px; justify-items: start; }
.px { image-rendering: pixelated; }
.row2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 16px; }
.row3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16px; }
.lock img { display: block; }
.tabs { display: flex; gap: 2px; padding: 8px 8px 0; background: oklch(0.2 0.01 255); }
.tab { display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 10px; font: 13px 'Hanken Grotesk'; color: oklch(0.75 0.01 255); white-space: nowrap; }
.tab.on { background: oklch(0.27 0.012 255); color: oklch(0.95 0.005 255); }
.tabs.light { background: oklch(0.88 0.004 255); }
.tabs.light .tab { color: oklch(0.4 0.01 255); }
.tabs.light .tab.on { background: oklch(0.985 0.002 255); color: oklch(0.2 0.01 255); }
.tab i { width: 16px; height: 16px; background: oklch(0.55 0.01 255); display: block; border-radius: 3px; }
.browser { padding: 0; overflow: hidden; }
.browser .lab { padding: 0 18px 16px; }
.dock { display: flex; gap: 10px; align-items: end; padding: 10px 12px; border-radius: 16px; background: oklch(0.3 0.01 255 / 0.6); width: max-content; }
.dock i { display: block; width: 48px; height: 48px; border-radius: 11px; background: oklch(0.45 0.01 255); }
`;

function sheet(o) {
	const d = (f) => url(`${SET.dir}/${o.slug}/${f}`);
	const sizes = (light) => {
		const s = light ? '-light' : '';
		return `<div class="pane ${light ? 'light' : ''}"><span class="lab">${light ? 'Light ground' : 'Dark ground'} · actual size (32 and 16 use the 16 px drawing), then enlarged</span><div class="sizes">
			<figure><img src="${d(`png/mark${s}-128.png`)}" width=128 height=128><span class="lab">128</span></figure>
			<figure><img src="${d(`png/mark${s}-64.png`)}" width=64 height=64><span class="lab">64</span></figure>
			<figure><img src="${d(`png/mark-16${s}-32.png`)}" width=32 height=32><span class="lab">32</span></figure>
			<figure><img src="${d(`png/mark-16${s}-16.png`)}" width=16 height=16><span class="lab">16</span></figure>
			<figure><img class="px" src="${d(`png/mark-16${s}-32.png`)}" width=128 height=128><span class="lab">32 ×4</span></figure>
			<figure><img class="px" src="${d(`png/mark-16${s}-16.png`)}" width=128 height=128><span class="lab">16 ×8</span></figure>
		</div></div>`;
	};
	const lock = (w, g) => `<div class="pane lock ${g === 'light' ? 'light' : ''}"><span class="lab">${w === 'pixel' ? 'a · Geist Pixel wordmark' : 'b · Geist Bold wordmark'}</span><img src="${d(`lockup-${w}-${g}-64.svg`)}" height=64></div>`;
	const tab = (light) => `<div class="pane browser ${light ? 'light' : ''}"><div class="tabs ${light ? 'light' : ''}"><div class="tab on"><img src="${d(`png/mark-16${light ? '-light' : ''}-16.png`)}" width=16 height=16>CRAM · MATH 251</div><div class="tab"><i></i>Canvas</div></div><span></span><span class="lab">Browser tab, 16 px</span></div>`;
	return `<!doctype html><meta charset="utf-8"><style>${css}</style>
	<header><h1>${o.name}</h1><p>${o.line}</p></header>
	<div class="top">
		<div class="pane hero"><img src="${d('mark-512.svg')}" width=512 height=512></div>
		<div class="quad">
			<div class="pane light"><img src="${d('mark-light-128.svg')}" width=128 height=128><span class="lab">Light ground colours</span></div>
			<div class="pane"><img src="${d('app-icon-128.svg')}" width=128 height=128><span class="lab">App icon</span></div>
			<div class="pane"><img src="${d('mark-mono-white-128.svg')}" width=128 height=128><span class="lab">Mono white</span></div>
			<div class="pane light"><img src="${d('mark-mono-ink-128.svg')}" width=128 height=128><span class="lab">Mono ink</span></div>
		</div>
	</div>
	${sizes(false)}${sizes(true)}
	<div class="row2">${SET.words.flatMap((w) => [lock(w, 'dark'), lock(w, 'light')]).join('')}</div>
	<div class="row3">${tab(false)}${tab(true)}<div class="pane"><div class="dock"><i></i><figure><img src="${d('app-icon-48.svg')}" width=48 height=48></figure><i></i><i></i></div><span class="lab">Dock, 48 px</span></div></div>
	${o.frames ? `<div class="pane"><span class="lab">Animating in · four still frames at 128 px</span><div class="sizes">${o.frames.map((_, i) => `<figure><img src="${d(`frame-${i + 1}-128.svg`)}" width=128 height=128><span class="lab">${['30%', '55%', '80%', 'done'][i]}</span></figure>`).join('')}</div></div>` : ''}`;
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

const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
for (const o of SET.list) {
	if (only.length && !only.includes(o.slug)) continue;
	const d = `${SET.dir}/${o.slug}`;
	for (const s of ['', '-light']) {
		for (const z of [512, 128, 64]) await png(`${d}/mark${s}-${z}.svg`, z, `${d}/png/mark${s}-${z}.png`);
		for (const z of [16, 32]) await png(`${d}/mark-16${s}.svg`, z, `${d}/png/mark-16${s}-${z}.png`);
	}
	for (const z of [512, 128, 64, 48]) await png(`${d}/app-icon-${z}.svg`, z, `${d}/png/app-icon-${z}.png`);
	await shoot(sheet(o), `${SET.sheets}/${o.slug}.png`);
	console.log('rendered', o.slug);
}
await browser.close();
fs.rmSync(TMP, { recursive: true });
