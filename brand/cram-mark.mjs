// Generated from cram-mark.js by tools/gen5.mjs; edit that file.
/*
 * CRAM mark: the reference implementation.
 *
 * One file draws the mark everywhere: the <cram-mark> element and drawMark() for <canvas> (any devicePixelRatio), and
 * the SVG writers the static and animated files are generated from (tools/gen5.mjs). Nothing else knows the geometry.
 *
 * The mark: a heavy C whose lower jaw dissolves in ordered Bayer dither, coral → apricot → sky, with the exam as a
 * solid dot in its mouth. Variant "tile" is the same mark in light on a coral rounded tile.
 *
 * Dither rules (the app's, web/src/lib/dx/dither.ts): gapless square cells on the DEVICE pixel grid, lit where the
 * density beats the 8×8 Bayer threshold of that cell, masked by the vector C so the silhouette stays smooth. The cell
 * pitch depends on the device size (1 px up to 111, 2 px to 319, 4 px to 899, 8 px above). Three drawings are tuned
 * for their size: 64 units (64 device px and up), 32 (32 to 63) and 16 (below 32); the 16 snaps the fade to
 * solid / checkerboard / sparse.
 *
 * Colours: a scheme, or `stops` (three colours, solid C to the end of the dissolve) and `dot` (the exam) in place of the
 * scheme's, so the app can draw the mark in its theme (the element's `stops` and `dot` properties; drawMark's and
 * svgMark's `stops` and `dot` options).
 *
 * Animation (progress p from 0 to 1, about 850 ms): a front runs along the C with an ease-out, cells switching on in
 * Bayer order around it; the jaw first lands denser and in coral, then resolves to its final density and Dusk colours;
 * then the dot lands in the mouth with a small overshoot. Reduced motion shows the last frame.
 *
 * Works as a classic <script> (window.CramMark, and defines <cram-mark>), as CommonJS, and as an ES module through
 * cram-mark.mjs (generated from this file).
 */
(function (root) {
	'use strict';

	// ── colour ──
	function oklch(L, C, h) {
		const a = C * Math.cos((h * Math.PI) / 180), b = C * Math.sin((h * Math.PI) / 180);
		const l_ = L + 0.3963377774 * a + 0.2158037573 * b, m_ = L - 0.1055613458 * a - 0.0638541728 * b, s_ = L - 0.0894841775 * a - 1.291485548 * b;
		const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
		const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
		const enc = (v) => { v = Math.min(1, Math.max(0, v)); v = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055; return Math.round(v * 255).toString(16).padStart(2, '0'); };
		return '#' + lin.map(enc).join('');
	}
	const C = {
		ground: oklch(0.07, 0.012, 255), paper: oklch(0.965, 0.006, 255), tileBlue: oklch(0.17, 0.022, 258),
		ink: oklch(0.95, 0.008, 255), inkOnPaper: oklch(0.2, 0.03, 258),
		coral: oklch(0.72, 0.15, 32), apricot: oklch(0.83, 0.11, 68), sky: oklch(0.78, 0.09, 228),
		// the same hues, deeper, for light grounds
		coralD: oklch(0.64, 0.16, 32), apricotD: oklch(0.72, 0.13, 62), skyD: oklch(0.6, 0.1, 228),
		// pale Dusk, for the dissolve on the coral tile
		apricotP: oklch(0.94, 0.07, 72), skyP: oklch(0.92, 0.055, 228)
	};
	/** stops: the C from solid to the end of the dissolve; dot: the exam; tile: the tile (tile variant). */
	const SCHEMES = {
		mark: {
			dark: { stops: [C.coral, C.apricot, C.sky], dot: C.ink },
			light: { stops: [C.coralD, C.apricotD, C.skyD], dot: C.inkOnPaper },
			'mono-white': { stops: [C.ink, C.ink, C.ink], dot: C.ink },
			'mono-ink': { stops: [C.inkOnPaper, C.inkOnPaper, C.inkOnPaper], dot: C.inkOnPaper }
		},
		tile: {
			dark: { tile: C.coral, stops: [C.ink, C.apricotP, C.skyP], dot: C.ink },
			light: { tile: C.coralD, stops: [C.ink, C.apricotP, C.skyP], dot: C.ink },
			'mono-white': { tile: C.ink, stops: [C.ground, C.ground, C.ground], dot: C.ground },
			'mono-ink': { tile: C.inkOnPaper, stops: [C.paper, C.paper, C.paper], dot: C.paper }
		}
	};

	// ── the drawings, in their own units (n × n) ──
	// C: centre, radius and stroke; the C runs from the upper tip `top` (degrees, y down) the long way round to the lower
	// tip `bot`. The upper tip is round, the lower one is where the dither runs out. dot: the exam, in the mouth.
	const DRAWINGS = {
		mark: {
			64: { n: 64, C: { cx: 34, cy: 32, R: 18, w: 10, top: -50, bot: 50 }, dot: { x: 47.5, y: 32, r: 5.25 } },
			32: { n: 32, C: { cx: 16.75, cy: 16, R: 9, w: 5.5, top: -52, bot: 52 }, dot: { x: 24, y: 16, r: 2.75 } },
			16: { n: 16, C: { cx: 7.25, cy: 8, R: 4.75, w: 3, top: -56, bot: 56 }, dot: { x: 13, y: 8, r: 2 }, snap: true }
		},
		tile: {
			64: { n: 64, tile: 14, C: { cx: 33, cy: 32, R: 13, w: 7.5, top: -50, bot: 50 }, dot: { x: 43.75, y: 32, r: 4 } },
			32: { n: 32, tile: 7, C: { cx: 16.5, cy: 16, R: 6.5, w: 4, top: -52, bot: 52 }, dot: { x: 22, y: 16, r: 2 } },
			16: { n: 16, tile: 3.5, C: { cx: 7.25, cy: 8, R: 3.25, w: 2.25, top: -60, bot: 60 }, dot: { x: 12, y: 8, r: 2 }, snap: true }
		}
	};
	const drawingFor = (variant, px) => DRAWINGS[variant][px >= 56 ? 64 : px >= 24 ? 32 : 16];
	const pitchFor = (px) => (px >= 900 ? 8 : px >= 320 ? 4 : px >= 112 ? 2 : 1);

	// ── dither ──
	const BAYER = (() => {
		let m = [[0]];
		for (let n = 1; n < 8; n *= 2) {
			const x = Array.from({ length: n * 2 }, () => Array(n * 2).fill(0));
			for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = m[i][j] * 4; x[i][j] = v; x[i][j + n] = v + 2; x[i + n][j] = v + 3; x[i + n][j + n] = v + 1; }
			m = x;
		}
		return m.flat();
	})();
	const thr = (x, y) => (BAYER[(y & 7) * 8 + (x & 7)] + 0.5) / 64;
	const thr2 = (x, y) => thr(y + 3, x + 5); // decorrelated, for picking hues
	const clamp = (v) => Math.min(1, Math.max(0, v));
	const T0 = 0.55; // where the dissolve starts along the C
	const density = (t) => (t < T0 ? 1 : 1 - (t - T0) / (1 - T0));
	const snap = (d) => (d >= 0.8 ? 1 : d >= 0.42 ? 0.5 : d >= 0.14 ? 0.25 : 0);
	/** Which Dusk stop a cell takes: 0 coral (solid part), then apricot, then sky toward the end of the dissolve. */
	function stopOf(t, gx, gy) {
		const u = clamp((t - T0) / (1 - T0)) * 2, i = Math.min(1, Math.floor(u));
		return thr2(gx, gy) < u - i ? i + 1 : i;
	}
	/** Position along the C: 0 at the upper tip, 1 at the lower tip (past the tips it runs outside 0..1). */
	function tAt(g, x, y) {
		const span = 360 - (g.bot - g.top);
		const a = (Math.atan2(y - g.cy, x - g.cx) * 180) / Math.PI;
		let r = (((g.top - a) % 360) + 360) % 360;
		if (r > span + (360 - span) / 2) r -= 360;
		return r / span;
	}

	// ── timing ──
	const DURATION = 850; // ms at speed 1
	const DRAW = 0.6; // the share of the run the C takes to draw
	const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
	const easeOutInv = (y) => 1 - Math.pow(1 - clamp(y), 1 / 3);
	const DOT = { from: 0.6, to: 0.92 }; // the dot lands in this window
	function dotState(p) {
		const u = clamp((p - DOT.from) / (DOT.to - DOT.from));
		if (u <= 0) return { s: 0, dx: 1 };
		const c1 = 2.2, c3 = c1 + 1; // easeOutBack: a small overshoot
		const s = 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
		return { s, dx: 1 - easeOut(u * 1.15) };
	}

	// ── cells ──
	const cache = new Map();
	/** Every cell of the C for a mark drawn `px` device pixels wide, with its timing. Cached per variant and size. */
	function prepare(variant, px) {
		const key = variant + '@' + px;
		if (cache.has(key)) return cache.get(key);
		const d = drawingFor(variant, px), g = d.C, k = px / d.n, pitch = pitchFor(px);
		const cells = [];
		const lo = (v) => Math.floor((v * k) / pitch), hi = (v) => Math.ceil((v * k) / pitch);
		const reach = g.w / 2 + pitch / k;
		for (let gy = lo(g.cy - g.R - g.w); gy < hi(g.cy + g.R + g.w); gy++)
			for (let gx = lo(g.cx - g.R - g.w); gx < hi(g.cx + g.R + g.w); gx++) {
				const ux = ((gx + 0.5) * pitch) / k, uy = ((gy + 0.5) * pitch) / k;
				if (Math.abs(Math.hypot(ux - g.cx, uy - g.cy) - g.R) > reach) continue;
				const t0 = tAt(g, ux, uy);
				if (t0 < -0.2 || t0 > 1.08) continue; // the mouth
				const t = clamp(t0), th = thr(gx, gy);
				const dF = d.snap ? snap(density(t)) : density(t);
				const peak = Math.min(1, dF + (t > T0 ? 0.45 : 0));
				if (th >= peak) continue;
				const final = th < dF;
				// born when the front passes, in Bayer order within a short band
				const b = DRAW * easeOutInv(t * 0.86 + th * 0.14);
				const cell = { x: gx * pitch, y: gy * pitch, stop: final ? stopOf(t, gx, gy) : 0, b, e: 2, c: b };
				if (!final) cell.e = Math.min(0.96, b + 0.16 + (1 - th) * 0.14); // transient: part of the denser first pass
				else if (cell.stop > 0) cell.c = Math.min(0.95, b + 0.1 + thr2(gx, gy) * 0.16); // lands coral, resolves to Dusk
				cells.push(cell);
			}
		const out = { d, k, pitch, px, cells };
		cache.set(key, out);
		return out;
	}

	// ── geometry in device pixels ──
	const rad = (a) => (a * Math.PI) / 180;
	function arcPath(g, k, ox = 0, oy = 0) {
		const p = (a) => [ox + (g.cx + g.R * Math.cos(rad(a))) * k, oy + (g.cy + g.R * Math.sin(rad(a))) * k];
		const [x0, y0] = p(g.top), [x1, y1] = p(g.bot);
		const f = (v) => +v.toFixed(3);
		return `M${f(x0)} ${f(y0)}A${f(g.R * k)} ${f(g.R * k)} 0 1 0 ${f(x1)} ${f(y1)}`;
	}
	const capAt = (g, k, ox = 0, oy = 0) => [ox + (g.cx + g.R * Math.cos(rad(g.top))) * k, oy + (g.cy + g.R * Math.sin(rad(g.top))) * k, (g.w / 2) * k];

	/** A scheme with `stops` (three colours) and `dot` in place of its own where given. */
	const withColours = (S, stops, dot) => ({ ...S, ...(stops && stops.length === 3 ? { stops } : {}), ...(dot ? { dot } : {}) });

	// ═════════════════ canvas ═════════════════
	const newCanvas = (w, h) => {
		if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
		const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
	};
	const layers = new Map();
	function layerFor(variant, px) {
		const key = variant + '@' + px;
		if (layers.has(key)) return layers.get(key);
		const { d, k } = prepare(variant, px), g = d.C;
		const mask = newCanvas(px, px), m = mask.getContext('2d');
		m.lineWidth = g.w * k; m.lineCap = 'butt'; m.strokeStyle = '#fff'; m.fillStyle = '#fff';
		m.beginPath(); m.arc(g.cx * k, g.cy * k, g.R * k, rad(g.top), rad(g.bot), true); m.stroke();
		const [cx, cy, cr] = capAt(g, k); m.beginPath(); m.arc(cx, cy, cr, 0, Math.PI * 2); m.fill();
		const out = { mask, cells: newCanvas(px, px) };
		layers.set(key, out);
		return out;
	}
	/**
	 * Draw the mark into `ctx` at (x, y) device pixels, `px` device pixels wide, at progress `p` (1 = at rest).
	 * x, y and px are rounded so every cell lands on whole device pixels.
	 */
	function drawMark(ctx, { variant = 'mark', scheme = 'dark', px, x = 0, y = 0, p = 1, tile = true, stops, dot }) {
		px = Math.round(px); x = Math.round(x); y = Math.round(y);
		const S = withColours(SCHEMES[variant][scheme], stops, dot), prep = prepare(variant, px), { d, k, pitch } = prep, L = layerFor(variant, px);
		if (variant === 'tile' && tile) {
			ctx.fillStyle = S.tile;
			ctx.beginPath();
			ctx.roundRect ? ctx.roundRect(x, y, px, px, d.tile * k) : ctx.rect(x, y, px, px);
			ctx.fill();
		}
		const lc = L.cells.getContext('2d');
		lc.globalCompositeOperation = 'source-over';
		lc.clearRect(0, 0, px, px);
		for (let s = 0; s < 3; s++) {
			lc.fillStyle = S.stops[s];
			for (const c of prep.cells) {
				if (p < c.b || p >= c.e) continue;
				if ((p >= c.c ? c.stop : 0) === s) lc.fillRect(c.x, c.y, pitch, pitch);
			}
		}
		lc.globalCompositeOperation = 'destination-in';
		lc.drawImage(L.mask, 0, 0);
		ctx.drawImage(L.cells, x, y);
		const { s, dx } = dotState(p);
		if (s > 0) {
			const o = d.dot;
			ctx.fillStyle = S.dot;
			ctx.beginPath();
			ctx.arc(x + (o.x + dx * o.r * 1.4) * k, y + o.y * k, o.r * k * s, 0, Math.PI * 2);
			ctx.fill();
		}
	}

	// ═════════════════ SVG ═════════════════
	let uid = 0;
	const f3 = (v) => +v.toFixed(3);
	function maskDef(id, d, k, ox, oy) {
		const g = d.C, [cx, cy, cr] = capAt(g, k, ox, oy);
		return `<mask id="${id}" maskUnits="userSpaceOnUse" x="${ox - 2}" y="${oy - 2}" width="${d.n * k + 4}" height="${d.n * k + 4}">` +
			`<path d="${arcPath(g, k, ox, oy)}" fill="none" stroke="#fff" stroke-width="${f3(g.w * k)}"/><circle cx="${f3(cx)}" cy="${f3(cy)}" r="${f3(cr)}" fill="#fff"/></mask>`;
	}
	const cellD = (cs, pitch, ox, oy) => cs.map((c) => `M${c.x + ox} ${c.y + oy}h${pitch}v${pitch}h-${pitch}z`).join('');
	/**
	 * The mark at rest (or at progress p) as SVG elements in device pixel coordinates, drawn `px` wide at (ox, oy).
	 * `tile: false` leaves out the tile of the tile variant (for full-bleed icons).
	 */
	function svgBody({ variant = 'mark', scheme = 'dark', px, ox = 0, oy = 0, p = 1, tile = true, stops, dot }) {
		const S = withColours(SCHEMES[variant][scheme], stops, dot), prep = prepare(variant, px), { d, k, pitch } = prep, id = 'cm' + ++uid;
		let out = '';
		if (variant === 'tile' && tile) out += `<rect x="${ox}" y="${oy}" width="${px}" height="${px}" rx="${f3(d.tile * k)}" fill="${S.tile}"/>`;
		const groups = [[], [], []];
		for (const c of prep.cells) if (p >= c.b && p < c.e) groups[p >= c.c ? c.stop : 0].push(c);
		out += `<defs>${maskDef(id, d, k, ox, oy)}</defs><g mask="url(#${id})" shape-rendering="crispEdges">` +
			groups.map((cs, s) => (cs.length ? `<path fill="${S.stops[s]}" d="${cellD(cs, pitch, ox, oy)}"/>` : '')).join('') + '</g>';
		const { s, dx } = dotState(p);
		if (s > 0) out += `<circle cx="${f3(ox + (d.dot.x + dx * d.dot.r * 1.4) * k)}" cy="${f3(oy + d.dot.y * k)}" r="${f3(d.dot.r * k * s)}" fill="${S.dot}"/>`;
		return out;
	}
	const doc = (w, h, body, title) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><title>${title}</title>${body}</svg>\n`;
	/** A static mark file, `px` device pixels square. Show it at px CSS pixels (or a whole multiple). */
	const svgMark = (o) => doc(o.px, o.px, svgBody(o), `CRAM, ${o.variant || 'mark'}, ${o.scheme || 'dark'}, ${o.px} px`);

	/**
	 * The animated mark as a self-contained SVG (SMIL): plays once on load, then rests. With `replay: true` it also
	 * replays whenever the pointer enters it (works where the SVG gets pointer events: opened directly, inline, or in
	 * <object>; an <img> plays it once). Cell timings are quantised to 60 fps frames.
	 */
	function svgAnimated({ variant = 'mark', scheme = 'dark', px, duration = DURATION, replay = false }) {
		const S = SCHEMES[variant][scheme], prep = prepare(variant, px), { d, k, pitch } = prep, id = 'cm' + ++uid;
		const fr = (p) => Math.round((p * duration * 60) / 1000); // frame index
		const sec = (n) => `${+(n / 60).toFixed(4)}s`;
		const at = (n) => (replay ? `${sec(n)};hit.mouseenter+${sec(n)}` : sec(n));
		const runs = new Map(); // "stop|born|ends" → cells
		const add = (s, b, e, c) => { const key = `${s}|${b}|${e}`; (runs.get(key) || runs.set(key, []).get(key)).push(c); };
		for (const c of prep.cells) {
			const b = fr(c.b), e = c.e < 2 ? fr(c.e) : -1, ch = fr(c.c);
			if (c.stop > 0 && ch > b) { add(0, b, ch, c); add(c.stop, ch, e, c); }
			else add(c.stop, b, e, c);
		}
		const sets = (b, e) => (replay ? `<set attributeName="visibility" to="hidden" begin="hit.mouseenter"/>` : '') +
			`<set attributeName="visibility" to="visible" begin="${at(b)}" fill="freeze"/>` +
			(e >= 0 ? `<set attributeName="visibility" to="hidden" begin="${at(e)}" fill="freeze"/>` : '');
		let paths = '';
		for (const [key, cs] of [...runs].sort((a, b) => +a[0].split('|')[1] - +b[0].split('|')[1])) {
			const [s, b, e] = key.split('|').map(Number);
			paths += `<path fill="${S.stops[s]}" visibility="hidden" d="${cellD(cs, pitch, 0, 0)}">${sets(b, e)}</path>`;
		}
		let out = '';
		if (variant === 'tile') out += `<rect width="${px}" height="${px}" rx="${f3(d.tile * k)}" fill="${S.tile}"/>`;
		out += `<defs>${maskDef(id, d, k, 0, 0)}</defs><g mask="url(#${id})" shape-rendering="crispEdges">${paths}</g>`;
		// the dot: slides in from the right while it scales up through a small overshoot
		const o = d.dot, b0 = fr(DOT.from), dur = `${+((DOT.to - DOT.from) * duration / 1000).toFixed(3)}s`, off = f3(o.r * 1.4 * k);
		const reset = (type, v) => (replay ? `<animateTransform attributeName="transform" type="${type}" from="${v}" to="${v}" begin="hit.mouseenter" dur="${sec(b0)}"/>` : '');
		out += `<g transform="translate(${f3(o.x * k)} ${f3(o.y * k)})"><g transform="translate(${off} 0)">` + reset('translate', `${off} 0`) +
			`<animateTransform attributeName="transform" type="translate" values="${off} 0;0 0" keyTimes="0;1" calcMode="spline" keySplines="0.2 0.8 0.25 1" begin="${at(b0)}" dur="${dur}" fill="freeze"/>` +
			`<circle r="${f3(o.r * k)}" fill="${S.dot}" transform="scale(0)">` + reset('scale', '0') +
			`<animateTransform attributeName="transform" type="scale" values="0;1.12;1" keyTimes="0;0.62;1" calcMode="spline" keySplines="0.3 0 0.2 1;0.4 0 0.4 1" begin="${at(b0)}" dur="${dur}" fill="freeze"/></circle></g></g>`;
		if (replay) out += `<rect id="hit" width="${px}" height="${px}" fill="#000" fill-opacity="0"/>`;
		return doc(px, px, out, `CRAM, ${variant}, ${scheme}, animated${replay ? ', replays on hover' : ''}`);
	}

	const CramMark = { oklch, COLOURS: C, SCHEMES, DRAWINGS, DURATION, drawingFor, pitchFor, thr, prepare, dotState, drawMark, svgBody, svgMark, svgAnimated };

	// ═════════════════ <cram-mark> ═════════════════
	// <cram-mark size="64" variant="mark|tile" scheme="dark|light|mono-white|mono-ink" animate replay="hover|click"
	//            duration="850">: draws at the device pixel ratio (and redraws when it changes); `animate` plays once
	// when it first scrolls into view; reduced motion shows the last frame. el.play() replays; el.progress = p freezes.
	if (typeof HTMLElement !== 'undefined' && typeof customElements !== 'undefined' && !customElements.get('cram-mark')) {
		const reduced = () => root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
		class CramMarkElement extends HTMLElement {
			static get observedAttributes() { return ['size', 'variant', 'scheme', 'duration']; }
			constructor() {
				super();
				this.canvas = document.createElement('canvas');
				this.canvas.setAttribute('aria-hidden', 'true');
				this.p = 1; this.raf = 0; this.speed = 1; this.reducedMotion = null; this.colours = null; this.dotColour = null;
			}
			connectedCallback() {
				if (!this.canvas.isConnected) this.append(this.canvas);
				this.style.display ||= 'inline-block';
				this.style.lineHeight = '0';
				if (!this.hasAttribute('role')) { this.setAttribute('role', 'img'); this.setAttribute('aria-label', this.getAttribute('label') || 'CRAM'); }
				this.watchDpr();
				const r = this.getAttribute('replay');
				if (r) this.addEventListener(r === 'click' ? 'click' : 'pointerenter', () => this.play());
				if (this.hasAttribute('animate') && !this.isReduced()) {
					this.p = 0;
					const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); this.play(); } });
					io.observe(this);
				}
				this.draw();
			}
			disconnectedCallback() { cancelAnimationFrame(this.raf); this.mq && this.mq.removeEventListener('change', this.onDpr); }
			attributeChangedCallback() { if (this.isConnected) this.draw(); }
			isReduced() { return this.reducedMotion ?? reduced(); }
			watchDpr() {
				this.mq && this.mq.removeEventListener('change', this.onDpr);
				this.onDpr = () => { this.watchDpr(); this.draw(); };
				this.mq = root.matchMedia(`(resolution: ${root.devicePixelRatio || 1}dppx)`);
				this.mq.addEventListener('change', this.onDpr);
			}
			/** Three colours in place of the scheme's (solid C to the end of the dissolve); null keeps the scheme's. */
			get stops() { return this.colours; }
			set stops(v) { this.colours = v; if (this.isConnected) this.draw(); }
			/** The exam dot's colour in place of the scheme's; null keeps the scheme's. */
			get dot() { return this.dotColour; }
			set dot(v) { this.dotColour = v; if (this.isConnected) this.draw(); }
			get progress() { return this.p; }
			set progress(p) { cancelAnimationFrame(this.raf); this.p = p; this.draw(); }
			/** Play from the start; resolves when it rests. */
			play() {
				cancelAnimationFrame(this.raf);
				if (this.isReduced()) { this.p = 1; this.draw(); return Promise.resolve(); }
				const dur = (+this.getAttribute('duration') || DURATION) / this.speed;
				return new Promise((done) => {
					let t0 = null;
					const step = (now) => {
						t0 ??= now;
						this.p = Math.min(1, (now - t0) / dur);
						this.draw();
						if (this.p < 1) this.raf = requestAnimationFrame(step); else done();
					};
					this.p = 0; this.draw();
					this.raf = requestAnimationFrame(step);
				});
			}
			draw() {
				const size = +this.getAttribute('size') || 64, dpr = root.devicePixelRatio || 1, px = Math.round(size * dpr);
				const c = this.canvas;
				if (c.width !== px) { c.width = px; c.height = px; }
				c.style.width = c.style.height = `${px / dpr}px`;
				const ctx = c.getContext('2d');
				ctx.clearRect(0, 0, px, px);
				drawMark(ctx, { variant: this.getAttribute('variant') || 'mark', scheme: this.getAttribute('scheme') || 'dark', px, p: this.p, stops: this.colours, dot: this.dotColour });
			}
		}
		customElements.define('cram-mark', CramMarkElement);
	}

	root.CramMark = CramMark;
	if (typeof module !== 'undefined' && module.exports) module.exports = CramMark;
})(typeof globalThis !== 'undefined' ? globalThis : this);

export default globalThis.CramMark;
