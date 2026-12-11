<script lang="ts">
	import { untrack } from 'svelte';
	import Lock from '@lucide/svelte/icons/lock';
	import Maximize from '@lucide/svelte/icons/maximize';
	import ZoomIn from '@lucide/svelte/icons/zoom-in';
	import ZoomOut from '@lucide/svelte/icons/zoom-out';
	import Pin from '@lucide/svelte/icons/pin';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { dissolve, reducedMotion } from '#lib/dx/dither.ts';
	import { ink, theme } from '#lib/dx/theme.svelte.ts';
	import { api } from '#lib/api/client.ts';
	import { message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Familiarity, Prereq, Unit, UnitStatus } from '#lib/api/bindings.ts';
	import { LEVEL_WORD, isOpen } from '#lib/priming.ts';
	import { ROLE_LABEL, STATUS_WORD } from '#lib/model.ts';
	import { pct } from '#lib/format.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { CHAT_R, NODE_H, NODE_W, computeLayout, edgePath, rankLayout } from './layout.ts';
	import { VIEW_PAD, fitAllView, hiddenAbove, startView, topTy } from './view.ts';
	import { glowSweep, moduleHues } from './hues.ts';
	import { paintGlows, rgbOf, type GlowFrame } from './glow.ts';

	/**
	 * The unit map: a layered DAG flowing top→bottom (what unlocks first on top, arrows point down to what it unlocks),
	 * modules as soft glows in the palette's hues with an ordered dither through them, chats as small round nodes
	 * tethered under their units. Scroll or drag the ground to pan, zoom with Ctrl+wheel, pinch, or the buttons; Fit
	 * frames it. Click a unit to open it, Shift-click to select several, drag to pin it, double-click to unpin,
	 * Shift-drag from one unit to another to add a prerequisite. Edges are focusable: Delete removes one. `cover` is how
	 * much of the map's right side the open unit's panel hides, so opening a unit there brings it into view.
	 */
	let { store, open, cover = 0, onopen }: { store: CourseStore; open: string | null; cover?: number; onopen: (id: string) => void } = $props();

	const g = $derived(store.graph.value!);
	let moved = $state(new Map<string, { x: number; y: number }>());
	// dagre runs only when units or prerequisites change; a drag just re-places cards on top of it
	const ranked = $derived(rankLayout(g));
	const L = $derived(computeLayout(g, moved, ranked));
	const stateOf = $derived(new Map(g.states.map((s) => [s.unitId, s])));
	/** One glow colour per module, in the order modules first appear, so dragging units never swaps them; the first in
	 * your accent when you picked one. The glows are baked, so they keep the chosen accent while the Cat tutor's rainbow
	 * turns everything else. */
	const bandCount = $derived(L.bands.length);
	const hues = $derived(moduleHues(bandCount, glowSweep(ink.sweep, theme.accent === 'world' ? null : theme.p.accent)));
	// the glows are baked into two bitmaps whenever the layout or colours change; panning and zooming only move them.
	// A worker paints them on the transferred canvases, so a drag never waits on a repaint.
	const glowColors = $derived(hues.map((h) => rgbOf(h.glow)));
	let hazeCanvas = $state<HTMLCanvasElement>();
	let dotCanvas = $state<HTMLCanvasElement>();
	let glowAt = $state<GlowFrame | null>(null);
	let glowWorker = $state<Worker | null>(null);
	$effect(() => {
		const haze = hazeCanvas;
		const dots = dotCanvas;
		if (!haze || !dots || !('transferControlToOffscreen' in haze)) return;
		const w = new Worker(new URL('./glow.worker.ts', import.meta.url), { type: 'module' });
		const a = haze.transferControlToOffscreen();
		const b = dots.transferControlToOffscreen();
		w.postMessage({ canvases: [a, b] }, [a, b]);
		w.onmessage = (e: MessageEvent<GlowFrame>) => (glowAt = e.data);
		glowWorker = w;
		return () => {
			w.terminate();
			glowWorker = null;
		};
	});
	$effect(() => {
		const job = { bands: L.bands, colors: glowColors, bounds: L.bounds };
		if (glowWorker) {
			glowWorker.postMessage(job);
			return;
		}
		// no OffscreenCanvas: paint here, once per frame at most
		const haze = hazeCanvas;
		const dots = dotCanvas;
		if (!haze || !dots) return;
		const id = requestAnimationFrame(() => (glowAt = paintGlows(haze, dots, job.bands, job.colors, job.bounds)));
		return () => cancelAnimationFrame(id);
	});

	let viewport = $state<HTMLElement>();
	let vw = $state(0);
	let vh = $state(0);
	let k = $state(1);
	let tx = $state(0);
	let ty = $state(0);
	let touched = false;
	let animate = $state(false);
	let edgeSel = $state<string | null>(null);
	let link = $state<{ from: string; x: number; y: number } | null>(null);
	let linkError = $state<string | null>(null);

	$effect(() => {
		const el = viewport;
		if (!el) return;
		const ro = new ResizeObserver(([e]) => {
			vw = e.contentRect.width;
			vh = e.contentRect.height;
		});
		ro.observe(el);
		return () => ro.disconnect();
	});

	/** Frames the map (view.ts): whole when it fits readably, else from its top, or down at the unit to look at. */
	function fit(smooth = true) {
		if (!vw || !vh) return;
		const first = g.states
			.filter((s) => s.status === 'learning' || s.status === 'ready')
			.map((s) => L.units.get(s.unitId))
			.filter((p) => p !== undefined)
			.sort((a, c) => a.y - c.y || a.x - c.x)[0];
		const v = startView(L.bounds, vw, vh, (open ? L.units.get(open) : undefined) ?? first ?? null, { w: NODE_W, h: NODE_H });
		animate = smooth && !reducedMotion();
		k = v.k;
		tx = v.tx;
		ty = v.ty;
	}
	/** Explicit Fit action: zoom out as far as needed to show every card at once. */
	function fitAll(smooth = true) {
		if (!vw || !vh) return;
		const v = fitAllView(L.bounds, vw, vh);
		animate = smooth && !reducedMotion();
		k = v.k;
		tx = v.tx;
		ty = v.ty;
	}
	// rows above the top edge: the map says so, and the cue takes you up
	const above = $derived(g.units.length > 0 && hiddenAbove(L.bounds, k, ty));
	function toTop() {
		touched = true;
		animate = !reducedMotion();
		ty = topTy(L.bounds, k);
	}
	// frame the map when it first appears and as it grows, until the learner moves it
	$effect(() => {
		void L.bounds.w;
		void L.bounds.h;
		void g.units.length;
		if (!touched && vw && vh) fit(g.units.length > 0);
	});

	// a unit opened under its own panel slides into the part of the map left showing (only when there is such a part),
	// also once the map has its size on a first load straight onto a unit
	$effect(() => {
		const id = open;
		const hidden = cover;
		const room = vw - hidden;
		void vh;
		untrack(() => {
			const p = id ? L.units.get(id) : undefined;
			if (!p || !hidden || room < NODE_W * k + 48) return;
			const left = tx + (p.x - NODE_W / 2) * k;
			const right = tx + (p.x + NODE_W / 2) * k;
			const top = ty + (p.y - NODE_H / 2) * k;
			const bottom = ty + (p.y + NODE_H / 2) * k;
			const dx = right > room - 24 ? room - 24 - right : left < 24 ? 24 - left : 0;
			const dy = bottom > vh - 64 ? vh - 64 - bottom : top < 56 ? 56 - top : 0;
			if (!dx && !dy) return;
			touched = true;
			animate = !reducedMotion();
			tx += dx;
			ty += dy;
		});
	});

	function zoomAt(f: number, cx = vw / 2, cy = vh / 2) {
		touched = true;
		const nk = Math.max(0.25, Math.min(2.5, k * f));
		tx = cx - ((cx - tx) * nk) / k;
		ty = cy - ((cy - ty) * nk) / k;
		k = nk;
	}

	function wheel(e: WheelEvent) {
		e.preventDefault();
		animate = false;
		const r = viewport!.getBoundingClientRect();
		if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * 0.0022), e.clientX - r.left, e.clientY - r.top);
		else {
			touched = true;
			tx -= e.deltaX;
			ty -= e.deltaY;
		}
	}

	// ── pointers: ground pans (two fingers pinch), units drag / link / click ──
	const pointers = new Map<number, { x: number; y: number }>();
	let pan: { x: number; y: number; tx: number; ty: number } | null = null;
	let pinch: { d: number; k: number; cx: number; cy: number } | null = null;
	let drag: { id: string; sx: number; sy: number; ox: number; oy: number; moved: boolean; shift: boolean; pointer: number } | null = null;

	function toWorld(cx: number, cy: number) {
		const r = viewport!.getBoundingClientRect();
		return { x: (cx - r.left - tx) / k, y: (cy - r.top - ty) / k };
	}

	function groundDown(e: PointerEvent) {
		if ((e.target as HTMLElement).closest('[data-unit], [data-chat], [data-edge], .tools')) return;
		animate = false;
		pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		viewport!.setPointerCapture(e.pointerId);
		if (pointers.size === 2) {
			const [a, b] = [...pointers.values()];
			const r = viewport!.getBoundingClientRect();
			pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k, cx: (a.x + b.x) / 2 - r.left, cy: (a.y + b.y) / 2 - r.top };
			pan = null;
		} else {
			pan = { x: e.clientX, y: e.clientY, tx, ty };
			edgeSel = null;
		}
	}
	function groundMove(e: PointerEvent) {
		if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (pinch && pointers.size === 2) {
			const [a, b] = [...pointers.values()];
			const d = Math.hypot(a.x - b.x, a.y - b.y);
			zoomAt((pinch.k * d) / pinch.d / k, pinch.cx, pinch.cy);
		} else if (pan) {
			touched = true;
			tx = pan.tx + e.clientX - pan.x;
			ty = pan.ty + e.clientY - pan.y;
		}
	}
	function groundUp(e: PointerEvent) {
		pointers.delete(e.pointerId);
		if (pointers.size < 2) pinch = null;
		if (!pointers.size) pan = null;
	}

	function unitDown(e: PointerEvent, id: string) {
		if (e.button !== 0) return;
		e.stopPropagation();
		const p = L.units.get(id)!;
		drag = { id, sx: e.clientX, sy: e.clientY, ox: p.x, oy: p.y, moved: false, shift: e.shiftKey, pointer: e.pointerId };
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}
	function unitMove(e: PointerEvent) {
		if (!drag || e.pointerId !== drag.pointer) return;
		const dx = e.clientX - drag.sx;
		const dy = e.clientY - drag.sy;
		if (!drag.moved && Math.hypot(dx, dy) < 5) return;
		drag.moved = true;
		if (drag.shift) {
			const w = toWorld(e.clientX, e.clientY);
			link = { from: drag.id, x: w.x, y: w.y };
		} else {
			moved.set(drag.id, { x: drag.ox + dx / k, y: drag.oy + dy / k });
			moved = new Map(moved);
		}
	}
	async function unitUp(e: PointerEvent) {
		if (!drag || e.pointerId !== drag.pointer) return;
		const d = drag;
		drag = null;
		if (!d.moved) {
			if (d.shift) toggle(d.id);
			else onopen(d.id);
			return;
		}
		if (d.shift) {
			link = null;
			const hit = document.elementsFromPoint(e.clientX, e.clientY).map((el) => (el as HTMLElement).closest<HTMLElement>('[data-unit]')).find((el) => el && el.dataset.unit !== d.id);
			const to = hit?.dataset.unit;
			if (to) await connect({ from: d.id, to });
			return;
		}
		const pos = moved.get(d.id);
		if (!pos) return;
		try {
			const u = await api.patchUnit(d.id, { pos });
			const i = g.units.findIndex((x) => x.id === d.id);
			if (i >= 0) g.units[i] = u;
		} catch (err) {
			ui.say(`Couldn’t pin it there: ${message(err)}`);
		} finally {
			moved.delete(d.id);
			moved = new Map(moved);
		}
	}
	async function unpin(id: string) {
		const u = g.units.find((x) => x.id === id);
		if (!u?.pos) return;
		const before = u.pos;
		u.pos = null;
		try {
			await api.patchUnit(id, { clearPos: true });
		} catch (err) {
			u.pos = before;
			ui.say(`Couldn’t unpin it: ${message(err)}`);
		}
	}

	function toggle(id: string) {
		ui.selected = ui.selected.includes(id) ? ui.selected.filter((x) => x !== id) : [...ui.selected, id];
	}

	async function connect(p: Prereq) {
		if (g.prereqs.some((x) => x.from === p.from && x.to === p.to)) return;
		linkError = null;
		g.prereqs.push(p);
		try {
			await api.addPrereq(p);
		} catch (err) {
			const i = g.prereqs.findIndex((x) => x.from === p.from && x.to === p.to);
			if (i >= 0) g.prereqs.splice(i, 1);
			linkError = message(err);
		}
	}
	async function disconnect(p: Prereq) {
		const i = g.prereqs.findIndex((x) => x.from === p.from && x.to === p.to);
		if (i < 0) return;
		g.prereqs.splice(i, 1);
		edgeSel = null;
		try {
			await api.removePrereq(p);
		} catch (err) {
			g.prereqs.push(p);
			ui.say(`Couldn’t remove that link: ${message(err)}`);
		}
	}

	function unitKey(e: KeyboardEvent, id: string) {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			if (e.shiftKey) toggle(id);
			else onopen(id);
		}
	}
	/** Arrow keys nudge, Page Up/Down scroll most of a screen, Home/End jump to the map's top/bottom. */
	const PAN: Record<string, [number, number]> = { ArrowUp: [0, 80], ArrowDown: [0, -80], ArrowLeft: [80, 0], ArrowRight: [-80, 0] };
	function viewKey(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
		if (e.key === '+' || e.key === '=') zoomAt(1.2);
		else if (e.key === '-') zoomAt(1 / 1.2);
		else if (e.key === '0') {
			touched = false;
			fitAll();
		}
		else if (e.key in PAN || e.key === 'PageUp' || e.key === 'PageDown' || e.key === 'Home' || e.key === 'End') {
			e.preventDefault();
			touched = true;
			animate = !(e.key in PAN) && !reducedMotion();
			const b = L.bounds;
			if (e.key in PAN) {
				tx += PAN[e.key][0];
				ty += PAN[e.key][1];
			} else if (e.key === 'Home') ty = topTy(b, k);
			else if (e.key === 'End') ty = vh - VIEW_PAD.bottom - (b.y + b.h) * k;
			else ty += (e.key === 'PageUp' ? 1 : -1) * vh * 0.8;
		} else if (e.key === 'Escape') {
			ui.selected = [];
			edgeSel = null;
		} else if ((e.key === 'Delete' || e.key === 'Backspace') && edgeSel) {
			e.preventDefault();
			const [from, to] = edgeSel.split('>');
			void disconnect({ from, to });
		}
	}

	const title = (id: string) => g.units.find((u) => u.id === id)?.title ?? '';
	const tint = (s: UnitStatus | undefined) => (s === 'fading' ? ink.a2 : s === 'learning' ? ink.a3 : ink.accent);
	const builderBusy = $derived(g.chats.some((c) => c.role === 'builder' && c.status === 'working'));
	/** A unit the learner said they know (not proven yet), or one that only needs a refresher. */
	const priorMark = (u: Unit, s: UnitStatus | undefined) =>
		!u.prior || u.testedOut || s === 'mastered' || s === 'fading' ? null : u.prior.level === 'known' ? 'knew' : u.prior.level === 'partial' ? 'refresh' : null;
	const marks = $derived(new Set(g.units.map((u) => priorMark(u, stateOf.get(u.id)?.status)).filter(Boolean)));
	/**
	 * While Find what you know runs (in the dock), the map colours its units by what the session thinks so far: known in
	 * the accent, some of it in a3, new left plain, the one being asked marked; units outside it fade back.
	 */
	const session = $derived(isOpen(store.priming.value) ? store.priming.value : null);
	const asking = $derived(session?.feedback?.question.unitId ?? session?.current?.unitId ?? null);
	const cells = $derived(
		session
			? new Map(session.beliefs.map((b) => [b.unitId, { level: b.level, inferred: b.source === 'inferred', asking: b.unitId === asking }]))
			: null
	);
	const levelTint = (l: Familiarity | null) => (l === 'known' ? ink.accent : l === 'partial' ? ink.a3 : ink.a2);
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
	class="map"
	bind:this={viewport}
	onwheel={wheel}
	onpointerdown={groundDown}
	onpointermove={groundMove}
	onpointerup={groundUp}
	onpointercancel={groundUp}
	onkeydown={viewKey}
	role="application"
	aria-label="Unit map, prerequisites above what they unlock. Tab through units; Enter opens one, Shift+Enter selects it. Arrow keys and Page Up/Down scroll, plus and minus zoom, 0 fits."
	tabindex="0"
>
	<div class="world" class:animate style:transform={`translate(${tx}px, ${ty}px) scale(${k})`}>
		<canvas class="glow" aria-hidden="true" bind:this={hazeCanvas} style:left={`${glowAt?.x ?? 0}px`} style:top={`${glowAt?.y ?? 0}px`} style:width={`${glowAt?.w ?? 0}px`} style:height={`${glowAt?.h ?? 0}px`}></canvas>
		<canvas class="glow dots" aria-hidden="true" bind:this={dotCanvas} style:left={`${glowAt?.x ?? 0}px`} style:top={`${glowAt?.y ?? 0}px`} style:width={`${glowAt?.w ?? 0}px`} style:height={`${glowAt?.h ?? 0}px`}></canvas>
		<svg class="lines" style:left={`${L.bounds.x - 40}px`} style:top={`${L.bounds.y - 40}px`} width={L.bounds.w + 80} height={L.bounds.h + 80} viewBox={`${L.bounds.x - 40} ${L.bounds.y - 40} ${L.bounds.w + 80} ${L.bounds.h + 80}`}>
			<defs>
				<marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="head" /></marker>
				<marker id="arrow-on" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="head on" /></marker>
			</defs>
			{#each L.bands as b, i (b.module)}
				<text class="module" x={b.label.x} y={b.label.y} style:fill={hues[i].label}>{b.module}</text>
			{/each}
			{#each g.prereqs as p (`${p.from}>${p.to}`)}
				{@const a = L.units.get(p.from)}
				{@const b = L.units.get(p.to)}
				{#if a && b}
					{@const key = `${p.from}>${p.to}`}
					{@const hot = edgeSel === key || open === p.from || open === p.to}
					<path class="edge" class:hot d={edgePath(a, b, L.ports.get(key))} marker-end={hot ? 'url(#arrow-on)' : 'url(#arrow)'} />
					<path
						class="hit"
						data-edge={key}
						d={edgePath(a, b, L.ports.get(key))}
						role="button"
						tabindex="0"
						aria-label={`${title(p.from)} comes before ${title(p.to)}. Delete removes this link.`}
						aria-pressed={edgeSel === key}
						onpointerdown={(e) => {
							e.stopPropagation();
							edgeSel = key;
						}}
						onfocus={() => (edgeSel = key)}
						onkeydown={(e) => {
							if (e.key === 'Delete' || e.key === 'Backspace') {
								e.preventDefault();
								e.stopPropagation();
								void disconnect(p);
							}
						}}
					/>
				{/if}
			{/each}
			{#each L.chats as c (c.chat.id)}
				{#if c.tether}<line class="tether" x1={c.tether.x} y1={c.tether.y} x2={c.x} y2={c.y} />{/if}
			{/each}
			{#if link}
				{@const a = L.units.get(link.from)}
				{#if a}<line class="linking" x1={a.x} y1={a.y + NODE_H / 2} x2={link.x} y2={link.y} />{/if}
			{/if}
		</svg>

		{#each g.units as u (u.id)}
			{@const p = L.units.get(u.id)}
			{@const s = stateOf.get(u.id)}
			{@const mark = priorMark(u, s?.status)}
			{@const c = cells?.get(u.id)}
			{#if p}
				<div
					class="unit {c ? `prime ${c.asking ? 'asking' : (c.level ?? 'unknown')}` : (s?.status ?? 'ready')}"
					class:knew={!cells && mark === 'knew'}
					class:refresh={!cells && mark === 'refresh'}
					class:outside={!!cells && !c}
					class:open={open === u.id}
					class:picked={ui.selected.includes(u.id)}
					class:dragging={moved.has(u.id)}
					data-unit={u.id}
					style:left={`${p.x - NODE_W / 2}px`}
					style:top={`${p.y - NODE_H / 2}px`}
					style:width={`${NODE_W}px`}
					style:height={`${NODE_H}px`}
					role="button"
					tabindex="0"
					aria-pressed={ui.selected.includes(u.id)}
					aria-label={c
						? `${u.title}: ${c.asking ? 'being asked now' : c.level ? LEVEL_WORD[c.level] : 'not known yet'}${c.inferred ? ', from your other answers' : ''}`
						: `${u.title}: ${s ? STATUS_WORD[s.status] : 'Ready'}${mark === 'knew' ? ', you knew it, Prove it pending' : mark === 'refresh' ? ', refresher only' : ''}, mastery ${pct(s?.mastery ?? 0)}${s?.cardsDue ? ', cards due' : ''}`}
					onpointerdown={(e) => unitDown(e, u.id)}
					onpointermove={unitMove}
					onpointerup={unitUp}
					ondblclick={() => unpin(u.id)}
					onkeydown={(e) => unitKey(e, u.id)}
					in:dissolve={{ duration: 420, dot: 3 }}
				>
					{#if c}
						{#if c.level && c.level !== 'new'}
							<div class="level" style:block-size="100%">
								<DitherFill ramp="up" from={0.06} to={0.62} cell={3} colors={[levelTint(c.level)]} opacity={c.inferred ? 0.26 : 0.44} />
							</div>
						{/if}
					{:else}
						<div class="level" style:block-size={`${Math.round((s?.mastery ?? 0) * 100)}%`}>
							<DitherFill ramp="up" from={0.06} to={0.5} cell={3} colors={[tint(s?.status)]} opacity={0.42} />
						</div>
					{/if}
					<div class="body">
						<span class="status dx-label">
							{#if c}
								{c.asking ? 'asking now' : c.level ? LEVEL_WORD[c.level] : 'not yet'}{c.inferred && !c.asking ? ' · inferred' : ''}
							{:else}
								{#if s?.status === 'locked'}<Lock size={11} aria-hidden="true" />{/if}
								{s ? STATUS_WORD[s.status] : 'Ready'}
								{#if mark}<span class="mark">· {mark === 'knew' ? 'knew it' : 'refresher'}</span>{/if}
							{/if}
							{#if u.pos}<Pin size={10} aria-label="Pinned" />{/if}
						</span>
						<span class="title">{u.title}</span>
					</div>
					{#if s?.cardsDue && !cells}<span class="due" title="Cards due" aria-hidden="true"></span>{/if}
				</div>
			{/if}
		{/each}

		{#each L.chats as c (c.chat.id)}
			<button
				type="button"
				class="chat {c.chat.status}"
				class:on={ui.dock.activeChat(store.id) === c.chat.id}
				data-chat={c.chat.id}
				style:left={`${c.x - CHAT_R}px`}
				style:top={`${c.y - CHAT_R}px`}
				title={`${ROLE_LABEL[c.chat.role]}: ${c.chat.title}`}
				aria-label={`Open the ${ROLE_LABEL[c.chat.role]} chat “${c.chat.title}”`}
				onpointerdown={(e) => e.stopPropagation()}
				onclick={() => ui.dock.open({ courseId: store.id, chatId: c.chat.id })}
				in:dissolve={{ duration: 300 }}
			></button>
		{/each}
	</div>

	{#if above}
		<button type="button" class="above dx-pane dx-dith" class:low={vw < 760} title="Back to the top of the map (Home)" onpointerdown={(e) => e.stopPropagation()} onclick={toTop} transition:dissolve={{ duration: 160 }}>
			<ArrowUp aria-hidden="true" />More above
		</button>
	{/if}

	<div class="tools dx-pane" role="toolbar" aria-label="Map view">
		<button type="button" class="dx-icon" aria-label="Zoom in" title="Zoom in (+)" onclick={() => zoomAt(1.2)}><ZoomIn /></button>
		<button type="button" class="dx-icon" aria-label="Zoom out" title="Zoom out (−)" onclick={() => zoomAt(1 / 1.2)}><ZoomOut /></button>
		<button type="button" class="dx-icon" aria-label="Fit all cards" title="Fit all cards (0)" onclick={() => ((touched = false), fitAll())}><Maximize /></button>
	</div>

	<p class="legend dx-label" aria-hidden="true">
		{#if cells}
			<span><i class="sw p-known"></i>known</span>
			<span><i class="sw p-partial"></i>some of it</span>
			<span><i class="sw p-new"></i>new</span>
			<span><i class="sw p-asking"></i>asking now</span>
		{:else}
			<span><i class="sw mastered"></i>mastered</span>
			<span><i class="sw learning"></i>learning</span>
			<span><i class="sw fading"></i>fading</span>
			<span><i class="sw ready"></i>ready</span>
			{#if marks.has('knew')}<span><i class="sw knew"></i>knew it, prove it</span>{/if}
			{#if marks.has('refresh')}<span><i class="sw refresh"></i>refresher</span>{/if}
			<span class="keys"><kbd>shift</kbd> drag to link · drag to pin</span>
		{/if}
	</p>

	{#if linkError}
		<div class="link-error dx-error" role="alert" transition:dissolve={{ duration: 160 }}>
			<span>{linkError}</span>
			<button type="button" class="dx-link" onclick={() => (linkError = null)}>OK</button>
		</div>
	{/if}
	{#if builderBusy}<p class="building dx-label" aria-live="polite">The builder is adding units…</p>{/if}
</div>

<style>
	.map {
		position: absolute;
		inset: 0;
		overflow: hidden;
		touch-action: none;
		cursor: grab;
		outline: none;
		user-select: none;
	}
	.map:active {
		cursor: grabbing;
	}
	.map:focus-visible {
		box-shadow: inset 0 0 0 1px var(--dx-accent-ink);
	}
	.world {
		position: absolute;
		inset-block-start: 0;
		inset-inline-start: 0;
		transform-origin: 0 0;
		will-change: transform;
	}
	.world.animate {
		transition: transform 380ms var(--dx-ease);
	}
	.lines {
		position: absolute;
		overflow: visible;
	}
	.glow {
		position: absolute;
		pointer-events: none;
	}
	.glow.dots {
		image-rendering: pixelated;
	}
	.module {
		font-family: var(--dx-sans);
		font-weight: 500;
		font-size: 13px;
		opacity: 0.85;
	}
	.edge {
		fill: none;
		stroke: var(--dx-line-3);
		stroke-width: 1.25;
	}
	.edge.hot {
		stroke: var(--dx-accent-ink);
		stroke-width: 1.5;
	}
	.head {
		fill: var(--dx-line-3);
	}
	.head.on {
		fill: var(--dx-accent-ink);
	}
	.hit {
		fill: none;
		stroke: transparent;
		stroke-width: 14;
		cursor: pointer;
		outline: none;
		pointer-events: stroke;
	}
	.hit:focus-visible,
	.hit[aria-pressed='true'] {
		stroke: color-mix(in oklch, var(--dx-accent) 25%, transparent);
	}
	.tether {
		stroke: var(--dx-line-3);
		stroke-dasharray: 1 3;
		stroke-width: 1;
	}
	.linking {
		stroke: var(--dx-accent);
		stroke-width: 1.5;
		stroke-dasharray: 4 3;
	}
	.unit {
		position: absolute;
		isolation: isolate;
		overflow: hidden;
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line-2);
		cursor: pointer;
		outline: none;
		transition:
			border-color 160ms var(--dx-ease),
			opacity 160ms var(--dx-ease);
	}
	.unit:hover {
		border-color: var(--dx-line-3);
	}
	.unit:focus-visible {
		outline: 1px solid var(--dx-accent-ink);
		outline-offset: 2px;
	}
	.unit.ready {
		border-color: var(--dx-accent);
	}
	.unit.locked {
		opacity: 0.5;
		background: var(--dx-sunk);
	}
	.unit.fading {
		border-color: color-mix(in oklch, var(--dx-a2) 60%, transparent);
	}
	.unit.open {
		border-color: var(--dx-ink);
		box-shadow: 0 0 0 1px var(--dx-ink);
	}
	.unit.picked {
		outline: 1px dashed var(--dx-ink);
		outline-offset: 4px;
	}
	.unit.dragging {
		cursor: grabbing;
		box-shadow: 0 16px 36px -12px oklch(0 0 0 / 0.7);
		z-index: 2;
	}
	/* a prior the plan acts on */
	.unit.knew {
		border-style: dashed;
		border-color: var(--dx-accent);
	}
	.knew .mark {
		color: var(--dx-accent-ink);
	}
	.refresh .mark {
		color: var(--dx-a3);
	}
	/* Find what you know, running in the dock */
	.unit.prime.known {
		border-color: var(--dx-accent);
	}
	.unit.prime.partial {
		border-color: var(--dx-a3);
	}
	.unit.prime.new {
		border-color: var(--dx-line-2);
	}
	.unit.prime.unknown {
		border-style: dashed;
	}
	.unit.prime.unknown .title {
		color: var(--dx-ink-2);
	}
	.unit.prime.asking {
		border-color: var(--dx-ink);
		box-shadow: 0 0 0 1px var(--dx-ink);
	}
	.unit.outside {
		opacity: 0.35;
	}
	.level {
		position: absolute;
		inset-inline: 0;
		inset-block-end: 0;
		z-index: -1;
	}
	.body {
		display: grid;
		gap: 4px;
		padding: 10px 12px;
	}
	.status {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font-size: 13px;
	}
	.mastered .status {
		color: var(--dx-accent-ink);
	}
	.fading .status {
		color: var(--dx-a2);
	}
	.learning .status {
		color: var(--dx-a3);
	}
	.title {
		font-size: 15.5px;
		line-height: 1.3;
		font-weight: 550;
		color: var(--dx-ink);
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
		text-shadow: 0 1px 2px oklch(0 0 0 / 0.7);
	}
	.due {
		position: absolute;
		inset-block-start: 8px;
		inset-inline-end: 8px;
		inline-size: 7px;
		block-size: 7px;
		background: var(--dx-accent-ink);
	}
	.chat {
		position: absolute;
		inline-size: calc(var(--r, 7px) * 2);
		block-size: calc(var(--r, 7px) * 2);
		padding: 0;
		border-radius: 50%;
		border: 1px solid var(--dx-ink-3);
		background: var(--dx-pane-solid);
		cursor: pointer;
	}
	.chat:hover,
	.chat.on {
		border-color: var(--dx-ink);
		background: var(--dx-ink-3);
	}
	.chat.working,
	.chat.asking {
		border-color: var(--dx-accent-ink);
		background: var(--dx-accent);
	}
	/* rows hidden above the top edge: a quiet cue at the top, under the corner actions when the map is narrow */
	.above {
		position: absolute;
		inset-block-start: 12px;
		inset-inline-start: 50%;
		translate: -50% 0;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		block-size: 28px;
		padding: 0 10px;
		border-radius: var(--dx-r);
		font: 400 11.5px / 1 var(--dx-mono);
		color: var(--dx-ink-2);
		background-color: var(--dx-pane-2);
		cursor: pointer;
	}
	.above.low {
		inset-block-start: 52px;
	}
	.above:hover {
		color: var(--dx-ink);
	}
	.above :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}
	.tools {
		position: absolute;
		inset-block-end: 10px;
		inset-inline-end: 10px;
		display: flex;
		padding: 2px;
	}
	.legend {
		position: absolute;
		inset-block-end: 12px;
		inset-inline-start: 12px;
		display: flex;
		flex-wrap: wrap;
		gap: 4px 14px;
		pointer-events: none;
	}
	.legend span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.sw {
		inline-size: 8px;
		block-size: 8px;
		border: 1px solid var(--dx-line-3);
	}
	.sw.mastered {
		background: var(--dx-accent);
		border-color: var(--dx-accent);
	}
	.sw.learning {
		background: var(--dx-a3);
		border-color: var(--dx-a3);
	}
	.sw.fading {
		background: var(--dx-a2);
		border-color: var(--dx-a2);
	}
	.sw.ready {
		border-color: var(--dx-accent);
	}
	.sw.knew {
		border: 1px dashed var(--dx-accent);
	}
	.sw.refresh {
		border-color: var(--dx-a3);
		background: linear-gradient(to top, var(--dx-a3) 50%, transparent 50%);
	}
	.sw.p-known {
		background: var(--dx-accent);
	}
	.sw.p-partial {
		background: var(--dx-a3);
	}
	.sw.p-new {
		border: 1px solid var(--dx-line-3);
	}
	.sw.p-asking {
		border: 1px solid var(--dx-ink);
		background: var(--dx-pane-solid);
	}
	.link-error {
		position: absolute;
		inset-block-start: 12px;
		inset-inline: 12px;
		margin-inline: auto;
		max-inline-size: 520px;
	}
	.building {
		position: absolute;
		inset-block-start: 12px;
		inset-inline-start: 14px;
		color: var(--dx-accent-ink);
	}
	@media (max-width: 760px) {
		.keys {
			display: none;
		}
		.legend {
			inset-block-end: 58px;
		}
	}
</style>
