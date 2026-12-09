// Final: checks the demo page and the renderer in headless Chromium, writing screenshots to final/_check/.
// - full-page screenshots at 1440×900 and 390×844 (DPR 1 and 2), plus the hero mid-animation
// - console errors, broken images, horizontal overflow
// - smoothness of a replay: rAF frame intervals, long tasks, layout shift
// - pixel alignment: every dither cell of a <cram-mark> is a solid square on the device grid, at DPR 1 and 2
// Run: node tools/check5.mjs
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './browser.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'final/_check');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.join(ROOT, 'final/index.html');
const browser = await launch();
const report = {};

for (const [name, vp, dpr] of [['desktop', { width: 1440, height: 900 }, 1], ['desktop-2x', { width: 1440, height: 900 }, 2], ['phone', { width: 390, height: 844 }, 2], ['phone-1x', { width: 390, height: 844 }, 1]]) {
	const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: dpr, isMobile: name.startsWith('phone'), hasTouch: name.startsWith('phone') });
	const page = await ctx.newPage();
	const errors = [];
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	await page.addInitScript(() => {
		window.__cls = 0; window.__long = [];
		new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true });
		new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true });
	});
	await page.goto(URL);
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(1300); // the hero plays once on load

	const r = { errors };
	r.overflowX = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
	r.brokenImages = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.getAttribute('src')));
	await page.screenshot({ path: path.join(OUT, `${name}-top.png`) });

	// a replay, measured: frame intervals while it runs, long tasks and layout shift
	r.replay = await page.evaluate(async () => {
		const cls0 = window.__cls, long0 = window.__long.length;
		const marks = [...document.querySelectorAll('.hero-mark')];
		const times = [];
		let on = true;
		const tick = (t) => { times.push(t); if (on) requestAnimationFrame(tick); };
		requestAnimationFrame(tick);
		const t0 = performance.now();
		document.getElementById('replay').click();
		await Promise.all(marks.map((m) => new Promise((ok) => { const w = () => (m.progress >= 1 ? ok() : requestAnimationFrame(w)); requestAnimationFrame(w); })));
		on = false;
		const d = times.slice(1).map((t, i) => t - times[i]);
		const sorted = [...d].sort((a, b) => a - b);
		return {
			ms: Math.round(performance.now() - t0), frames: d.length,
			medianMs: +sorted[Math.floor(d.length / 2)].toFixed(2), p95Ms: +sorted[Math.floor(d.length * 0.95)].toFixed(2), maxMs: +sorted.at(-1).toFixed(2),
			over20ms: d.filter((x) => x > 20).length, cls: +(window.__cls - cls0).toFixed(4), longTasks: window.__long.slice(long0)
		};
	});
	// mid-animation still of the hero
	await page.evaluate(() => document.querySelectorAll('.hero-mark').forEach((m) => (m.progress = 0.5)));
	await page.locator('.hero').screenshot({ path: path.join(OUT, `${name}-hero-mid.png`) });
	await page.evaluate(() => document.querySelectorAll('.hero-mark').forEach((m) => (m.progress = 1)));

	// pixel alignment: in the cell layer every pitch × pitch block is one solid colour or empty, away from the mask edge
	r.cells = await page.evaluate(() => {
		const out = {};
		for (const [variant, size] of [['mark', 320], ['tile', 200], ['mark', 64], ['mark', 16]]) {
			const px = Math.round(size * devicePixelRatio), prep = CramMark.prepare(variant, px), pitch = prep.pitch, d = prep.d, k = prep.k;
			const c = document.createElement('canvas'); c.width = c.height = px;
			const g = c.getContext('2d');
			CramMark.drawMark(g, { variant, px, tile: false });
			const data = g.getImageData(0, 0, px, px).data;
			let blocks = 0, mixed = 0;
			for (const cell of prep.cells) {
				if (cell.e < 2) continue; // transient: part of the denser first pass, gone at rest
				const cx = (cell.x + pitch / 2) / k, cy = (cell.y + pitch / 2) / k;
				const dist = Math.abs(Math.hypot(cx - d.C.cx, cy - d.C.cy) - d.C.R);
				if (dist > d.C.w / 2 - pitch / k - 0.5 / k) continue; // near the vector edge the mask cuts cells on purpose
				const t = (((d.C.top - Math.atan2(cy - d.C.cy, cx - d.C.cx) * 180 / Math.PI) % 360) + 360) % 360;
				if (t > 360 - (d.C.bot - d.C.top) - 4) continue; // past either tip, cut by the mask
				blocks++;
				const i0 = (cell.y * px + cell.x) * 4;
				for (let y = 0; y < pitch; y++) for (let x = 0; x < pitch; x++) {
					const i = ((cell.y + y) * px + cell.x + x) * 4;
					if (data[i + 3] !== 255 || data[i] !== data[i0] || data[i + 1] !== data[i0 + 1] || data[i + 2] !== data[i0 + 2]) { mixed++; x = y = pitch; }
				}
			}
			out[`${variant}@${size}css`] = { devicePx: px, pitch, interiorCells: blocks, nonSolidCells: mixed };
		}
		return out;
	});
	r.cls = await page.evaluate(() => +window.__cls.toFixed(4));
	// scroll through once so lazy embeds (<object>, video) load, then back to the top
	await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.8) { scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 60)); } scrollTo({ top: 0, behavior: 'instant' }); });
	await page.waitForTimeout(600);
	await page.screenshot({ path: path.join(OUT, `${name}-full.png`), fullPage: true });
	report[name] = r;
	await ctx.close();
}

// the SMIL file, sampled while it plays
{
	const page = await browser.newPage({ viewport: { width: 256, height: 256 } });
	await page.goto('file://' + path.join(ROOT, 'final/assets/animated/cram-mark-animated-256.svg'));
	const t0 = Date.now();
	for (const ms of [120, 300, 480, 620, 760, 1000]) { await page.waitForTimeout(Math.max(0, ms - (Date.now() - t0))); await page.screenshot({ path: path.join(OUT, `smil-${ms}.png`) }); }
	await page.close();
}
await browser.close();
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 1));
