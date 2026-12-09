<script lang="ts">
	import { untrack } from 'svelte';
	import Lock from '@lucide/svelte/icons/lock';
	import Maximize from '@lucide/svelte/icons/maximize';
	import ZoomIn from '@lucide/svelte/icons/zoom-in';
	import ZoomOut from '@lucide/svelte/icons/zoom-out';
	import Pin from '@lucide/svelte/icons/pin';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import { dissolve, reducedMotion } from '#lib/dx/dither.ts';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { api } from '#lib/api/client.ts';
	import { message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Familiarity, Prereq, Unit, UnitStatus } from '#lib/api/bindings.ts';
	import { ROLE_LABEL, STATUS_WORD } from '#lib/model.ts';
	import { LEVELS, LEVEL_WORD, type PrimeView } from '#lib/priming.ts';
	import { pct } from '#lib/format.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { CHAT_R, NODE_H, NODE_W, computeLayout, edgePath } from './layout.ts';

	/**
	 * The unit map: a layered DAG (prerequisites point right), modules as faint labelled bands, chats as small round
	 * nodes tethered to their units. Pan by dragging the ground, zoom with Ctrl+wheel, pinch, or the buttons; Fit
	 * frames everything. Click a unit to open it, Shift-click to select several, drag to pin it, double-click to
	 * unpin, Shift-drag from one unit to another to add a prerequisite. Edges are focusable: Delete removes one.
	 *
	 * With `prime` (finding what you know, and its result), units in scope are coloured by what the learner knows
	 * (Known, Some of it, New, asking now, not yet; inferred levels dashed) and a click picks a level instead.
	 */
	let { store, open, onopen, prime = null }: { store: CourseStore; open: string | null; onopen: (id: string) => void; prime?: PrimeView | null } = $props();

	const g = $derived(store.graph.value!);
	let moved = $state(new Map<string, { x: number; y: number }>());
	const L = $derived(computeLayout(g, moved));
	const stateOf = $derived(new Map(g.states.map((s) => [s.unitId, s])));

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

	/**
	 * Frames the whole map when it fits at a readable scale (≥ 0.85, labels ≥ 12 px); otherwise centres the unit
	 * being learned (or the first ready one) at that scale and leaves the rest a pan away.
	 */
	function fit(smooth = true) {
		if (!vw || !vh) return;
		const b = L.bounds;
		const pad = 32;
		const whole = Math.min(1.15, Math.min((vw - pad * 2) / Math.max(1, b.w), (vh - pad * 2) / Math.max(1, b.h)));
		animate = smooth && !reducedMotion();
		if (whole >= 0.85) {
			k = whole;
			tx = (vw - b.w * whole) / 2 - b.x * whole;
			ty = (vh - b.h * whole) / 2 - b.y * whole;
			return;
		}
		k = 0.85;
		const focus =
			g.states.find((s) => s.status === 'learning') ?? g.states.find((s) => s.status === 'ready') ?? g.states.find((s) => s.status === 'fading') ?? g.states[0];
		const p = (open ? L.units.get(open) : undefined) ?? (focus ? L.units.get(focus.unitId) : undefined) ?? { x: b.x + b.w / 2, y: b.y + b.h / 2 };
		// the focus sits left of centre so what it unlocks is in view; never leave empty ground before the map's edge
		const minTx = vw - pad - (b.x + b.w) * k;
		const maxTx = pad - b.x * k;
		tx = Math.min(maxTx, Math.max(minTx, 64 - (p.x - NODE_W / 2) * k));
		const minTy = vh - pad - (b.y + b.h) * k;
		const maxTy = pad - b.y * k;
		ty = minTy > maxTy ? (vh - b.h * k) / 2 - b.y * k : Math.min(maxTy, Math.max(minTy, vh / 2 - p.y * k));
	}
	const priming = $derived(!!prime);
	// frame the map when it first appears, as it grows, and when priming starts or ends, until the learner moves it
	$effect(() => {
		void L.bounds.w;
		void L.bounds.h;
		void g.units.length;
		void priming;
		if (!touched && vw && vh) fit(g.units.length > 0);
	});
	// while finding what you know, the unit being asked about sits in the middle of the visible map (the pane beside the
	// questions, which is all `vw`/`vh` measure), at a readable scale
	const askingId = $derived(prime ? ([...prime.cells].find(([, c]) => c.asking)?.[0] ?? null) : null);
	$effect(() => {
		const p = askingId ? L.units.get(askingId) : undefined;
		if (!p || !vw || !vh) return;
		untrack(() => {
			animate = !reducedMotion();
			k = Math.max(0.85, k);
			tx = vw / 2 - p.x * k;
			ty = vh / 2 - p.y * k;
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
		if ((e.target as HTMLElement).closest('[data-unit], [data-chat], [data-edge], [data-picker], .tools')) return;
		picking = null;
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
			if (d.shift && !prime) toggle(d.id);
			else activate(d.id);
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

	// priming: a click on a unit in scope asks for its level, in a small menu by the unit
	let picking = $state<string | null>(null);
	let pickerEl = $state<HTMLElement>();
	$effect(() => {
		if (picking) pickerEl?.querySelector<HTMLElement>('button[aria-checked="true"], button')?.focus();
	});
	$effect(() => {
		if (!prime) picking = null;
	});
	function activate(id: string) {
		if (prime?.cells.has(id)) picking = picking === id ? null : id;
		else if (!prime) onopen(id);
	}
	function rate(id: string, level: Familiarity) {
		picking = null;
		prime?.onrate(id, level);
		viewport?.querySelector<HTMLElement>(`[data-unit="${CSS.escape(id)}"]`)?.focus();
	}
	const pickerAt = $derived.by(() => {
		const p = picking ? L.units.get(picking) : undefined;
		if (!p) return null;
		const w = 220;
		const x = Math.min(Math.max(8, (p.x - NODE_W / 2) * k + tx), Math.max(8, vw - w - 8));
		const below = (p.y + NODE_H / 2) * k + ty + 6;
		const y = below + 150 > vh ? Math.max(8, (p.y - NODE_H / 2) * k + ty - 156) : below;
		return { x, y, w };
	});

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
			if (e.shiftKey && !prime) toggle(id);
			else activate(id);
		}
	}
	function viewKey(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
		if (e.key === '+' || e.key === '=') zoomAt(1.2);
		else if (e.key === '-') zoomAt(1 / 1.2);
		else if (e.key === '0') fit();
		else if (e.key === 'Escape') {
			ui.selected = [];
			edgeSel = null;
			picking = null;
		} else if ((e.key === 'Delete' || e.key === 'Backspace') && edgeSel) {
			e.preventDefault();
			const [from, to] = edgeSel.split('>');
			void disconnect({ from, to });
		}
	}

	const title = (id: string) => g.units.find((u) => u.id === id)?.title ?? '';
	const tint = (s: UnitStatus | undefined) => (s === 'fading' ? ink.a2 : s === 'learning' ? ink.a3 : ink.accent);
	const builderBusy = $derived(g.chats.some((c) => c.role === 'builder' && c.status === 'working'));
	/** Outside priming: a unit the learner said they know (not proven yet), or one that only needs a refresher. */
	const priorMark = (u: Unit, s: UnitStatus | undefined) =>
		!u.prior || u.testedOut || s === 'mastered' || s === 'fading' ? null : u.prior.level === 'known' ? 'knew' : u.prior.level === 'partial' ? 'refresh' : null;
	const marks = $derived(new Set(g.units.map((u) => priorMark(u, stateOf.get(u.id)?.status)).filter(Boolean)));
	const primeWord = (c: { level: Familiarity | null; inferred: boolean; asking: boolean }) =>
		c.asking ? 'Asking now' : c.level ? `${LEVEL_WORD[c.level]}${c.inferred ? ' (inferred)' : ''}` : 'Not yet';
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
	aria-label="Unit map. Tab through units; Enter opens one, Shift+Enter selects it. Plus and minus zoom, 0 fits."
	tabindex="0"
>
	<div class="world" class:animate style:transform={`translate(${tx}px, ${ty}px) scale(${k})`}>
		<svg class="lines" style:left={`${L.bounds.x - 40}px`} style:top={`${L.bounds.y - 40}px`} width={L.bounds.w + 80} height={L.bounds.h + 80} viewBox={`${L.bounds.x - 40} ${L.bounds.y - 40} ${L.bounds.w + 80} ${L.bounds.h + 80}`}>
			<defs>
				<marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="head" /></marker>
				<marker id="arrow-on" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L8,4 L0,8 z" class="head on" /></marker>
			</defs>
			{#each L.bands as b (b.module)}
				<g class="band">
					{#if !b.overlaps}<rect x={b.box.x} y={b.box.y} width={b.box.w} height={b.box.h} />{/if}
					<text x={b.box.x + 12} y={b.box.y + 22}>{b.module}</text>
				</g>
			{/each}
			{#each g.prereqs as p (`${p.from}>${p.to}`)}
				{@const a = L.units.get(p.from)}
				{@const b = L.units.get(p.to)}
				{#if a && b}
					{@const key = `${p.from}>${p.to}`}
					{@const hot = edgeSel === key || open === p.from || open === p.to}
					<path class="edge" class:hot d={edgePath(a, b)} marker-end={hot ? 'url(#arrow-on)' : 'url(#arrow)'} />
					<path
						class="hit"
						data-edge={key}
						d={edgePath(a, b)}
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
				{#if a}<line class="linking" x1={a.x + NODE_W / 2} y1={a.y} x2={link.x} y2={link.y} />{/if}
			{/if}
		</svg>

		{#each g.units as u (u.id)}
			{@const p = L.units.get(u.id)}
			{@const s = stateOf.get(u.id)}
			{@const c = prime?.cells.get(u.id)}
			{@const mark = prime ? null : priorMark(u, s?.status)}
			{#if p}
				<div
					class="unit {c ? `prime ${c.asking ? 'asking' : (c.level ?? 'unknown')}` : (s?.status ?? 'ready')}"
					class:inferred={c?.inferred && !c.asking}
					class:outside={!!prime && !c}
					class:knew={mark === 'knew'}
					class:refresh={mark === 'refresh'}
					class:open={open === u.id && !prime}
					class:picked={ui.selected.includes(u.id) || picking === u.id}
					class:dragging={moved.has(u.id)}
					data-unit={u.id}
					style:left={`${p.x - NODE_W / 2}px`}
					style:top={`${p.y - NODE_H / 2}px`}
					style:width={`${NODE_W}px`}
					style:height={`${NODE_H}px`}
					role="button"
					tabindex={prime && !c ? -1 : 0}
					aria-pressed={prime ? undefined : ui.selected.includes(u.id)}
					aria-haspopup={c ? 'true' : undefined}
					aria-expanded={c ? picking === u.id : undefined}
					aria-label={c
						? `${u.title}: ${primeWord(c)}. Enter changes it.`
						: `${u.title}: ${s ? STATUS_WORD[s.status] : 'Ready'}${mark === 'knew' ? ', you knew it, Prove it pending' : mark === 'refresh' ? ', refresher only' : ''}, mastery ${pct(s?.mastery ?? 0)}${s?.cardsDue ? ', cards due' : ''}`}
					onpointerdown={(e) => unitDown(e, u.id)}
					onpointermove={unitMove}
					onpointerup={unitUp}
					ondblclick={() => unpin(u.id)}
					onkeydown={(e) => unitKey(e, u.id)}
					in:dissolve={{ duration: 420, dot: 3 }}
				>
					{#if c}
						{#if c.level === 'known' || c.level === 'partial'}
							<div class="level" style:block-size={c.level === 'known' ? '100%' : '50%'}>
								<DitherFill ramp="up" from={0.06} to={0.62} cell={3} colors={[c.level === 'known' ? ink.accent : ink.a3]} opacity={c.inferred ? 0.26 : 0.42} />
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
								{#if c.asking}<Loader kind="pulse" size={11} label="Asking about this unit now" />{/if}
								{primeWord(c)}
							{:else}
								{#if s?.status === 'locked'}<Lock size={11} aria-hidden="true" />{/if}
								{s ? STATUS_WORD[s.status] : 'Ready'}
								{#if mark}<span class="mark">· {mark === 'knew' ? 'knew it' : 'refresher'}</span>{/if}
								{#if u.pos}<Pin size={10} aria-label="Pinned" />{/if}
							{/if}
						</span>
						<span class="title">{u.title}</span>
					</div>
					{#if s?.cardsDue && !prime}<span class="due" title="Cards due" aria-hidden="true"></span>{/if}
				</div>
			{/if}
		{/each}

		{#each L.chats as c (c.chat.id)}
			<button
				type="button"
				class="chat {c.chat.status}"
				class:on={ui.chatFor[store.id] === c.chat.id}
				data-chat={c.chat.id}
				style:left={`${c.x - CHAT_R}px`}
				style:top={`${c.y - CHAT_R}px`}
				title={`${ROLE_LABEL[c.chat.role]}: ${c.chat.title}`}
				aria-label={`Open the ${ROLE_LABEL[c.chat.role]} chat “${c.chat.title}”`}
				onpointerdown={(e) => e.stopPropagation()}
				onclick={() => ui.openChat(store.id, c.chat.id)}
				in:dissolve={{ duration: 300 }}
			></button>
		{/each}
	</div>

	<div class="tools dx-pane" role="toolbar" aria-label="Map view">
		<button type="button" class="dx-icon" aria-label="Zoom in" title="Zoom in (+)" onclick={() => zoomAt(1.2)}><ZoomIn /></button>
		<button type="button" class="dx-icon" aria-label="Zoom out" title="Zoom out (−)" onclick={() => zoomAt(1 / 1.2)}><ZoomOut /></button>
		<button type="button" class="dx-icon" aria-label="Fit the map" title="Fit (0)" onclick={() => ((touched = false), fit())}><Maximize /></button>
	</div>

	<p class="legend dx-label" class:prime={!!prime} aria-hidden="true">
		{#if prime}
			<span><i class="sw p-known"></i>known</span>
			<span><i class="sw p-partial"></i>some of it</span>
			<span><i class="sw p-new"></i>new</span>
			<span><i class="sw p-asking"></i>asking now</span>
			<span><i class="sw p-unknown"></i>not yet</span>
			<span><i class="sw p-inferred"></i>inferred</span>
			<span class="keys">click a unit to change it</span>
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

	{#if picking && pickerAt}
		{@const cell = prime?.cells.get(picking)}
		{@const id = picking}
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<div
			class="picker dx-pane dx-raised"
			data-picker
			bind:this={pickerEl}
			style:left={`${pickerAt.x}px`}
			style:top={`${pickerAt.y}px`}
			style:inline-size={`${pickerAt.w}px`}
			role="dialog"
			aria-label={`What you know of ${title(id)}`}
			tabindex="-1"
			onkeydown={(e) => {
				// the session's keys (1–4, 0, Enter) must not answer the question while this menu is open
				e.stopPropagation();
				if (e.key === 'Escape') {
					picking = null;
					viewport?.querySelector<HTMLElement>(`[data-unit="${CSS.escape(id)}"]`)?.focus();
				}
				const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
				if (d) {
					e.preventDefault();
					const all = [...(pickerEl?.querySelectorAll<HTMLElement>('button') ?? [])];
					const at = all.indexOf(document.activeElement as HTMLElement);
					all[(at + d + all.length) % all.length]?.focus();
				}
			}}
			transition:dissolve={{ duration: 140 }}
		>
			<p class="dx-label pick-title">{title(id)}</p>
			<div role="radiogroup" aria-label="How much of it you know">
				{#each LEVELS as l (l.value)}
					<button type="button" role="radio" class="pick {l.value}" aria-checked={cell?.level === l.value} onclick={() => rate(id, l.value)}>
						<i class="sw p-{l.value}" aria-hidden="true"></i>{l.label}
					</button>
				{/each}
			</div>
		</div>
	{/if}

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
	.band rect {
		fill: oklch(0.9 calc(var(--dx-c) * 2) var(--dx-h) / 0.025);
		stroke: var(--dx-line);
		stroke-dasharray: 2 4;
	}
	.band text {
		font-family: var(--dx-sans);
		font-weight: 600;
		font-size: 13px;
		fill: var(--dx-ink-3);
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
	/* priming: what the learner knows, on the units in scope */
	.unit.prime.known {
		border-color: var(--dx-accent);
	}
	.unit.prime.partial {
		border-color: var(--dx-a3);
	}
	.unit.prime.new {
		border-color: var(--dx-ink-3);
	}
	.unit.prime.unknown {
		border-color: var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.unit.prime.unknown .title {
		color: var(--dx-ink-2);
	}
	.unit.prime.asking {
		border-color: var(--dx-ink);
		outline: 1px solid var(--dx-ink);
		outline-offset: 3px;
		animation: asking 1.6s var(--dx-ease) infinite alternate;
		z-index: 1;
	}
	@keyframes asking {
		to {
			outline-offset: 6px;
			outline-color: color-mix(in oklch, var(--dx-ink) 35%, transparent);
		}
	}
	.unit.inferred {
		border-style: dashed;
	}
	.unit.outside {
		opacity: 0.32;
		cursor: default;
	}
	.prime.known .status {
		color: var(--dx-accent-ink);
	}
	.prime.partial .status {
		color: var(--dx-a3);
	}
	.prime.new .status,
	.prime.asking .status {
		color: var(--dx-ink-2);
	}
	/* outside priming: a prior the plan acts on */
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
	.sw.refresh,
	.sw.p-partial {
		border-color: var(--dx-a3);
		background: linear-gradient(to top, var(--dx-a3) 50%, transparent 50%);
	}
	.sw.p-known {
		background: var(--dx-accent);
		border-color: var(--dx-accent);
	}
	.sw.p-new {
		border-color: var(--dx-ink-2);
	}
	.sw.p-asking {
		border-color: var(--dx-ink);
		outline: 1px solid var(--dx-ink);
		outline-offset: 1px;
	}
	.sw.p-unknown {
		border-color: var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.sw.p-inferred {
		border: 1px dashed var(--dx-ink-2);
	}
	.picker {
		position: absolute;
		z-index: 6;
		display: grid;
		gap: 6px;
		padding: 8px;
	}
	.picker [role='radiogroup'] {
		display: grid;
		gap: 4px;
	}
	.pick-title {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		padding-inline: 2px;
	}
	.pick {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: var(--dx-tap);
		padding: 0 10px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
		font-size: 13.5px;
		text-align: start;
		cursor: pointer;
	}
	.pick:hover {
		border-color: var(--dx-line-3);
	}
	.pick[aria-checked='true'] {
		border-color: var(--dx-ink);
		background: color-mix(in oklch, var(--dx-ink) 8%, var(--dx-sunk));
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
		/* while priming on a phone the map is a short strip: the unit labels carry the levels */
		.legend.prime {
			display: none;
		}
	}
</style>
