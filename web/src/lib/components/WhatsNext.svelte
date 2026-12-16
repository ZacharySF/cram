<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import Lock from '@lucide/svelte/icons/lock';
	import Layers from '@lucide/svelte/icons/layers';
	import X from '@lucide/svelte/icons/x';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import { onMount, tick } from 'svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import type { CourseStore } from '#lib/api/events.svelte.ts';
	import { learnWithTutor, nextStep, playStep, reviewUnits } from '#lib/actions.ts';
	import { roadmap } from '#lib/next.ts';
	import { minutes } from '#lib/format.ts';

	/**
	 * Begin's chooser, What's next: opened from the arrow on Begin (or `ui.whatsNext`), it floats beside Begin. First
	 * what Begin would do (Continue, and then the next planned step), then the roadmap: the units you can take up now in
	 * the planner's order, each with why, the plan's pick on top; review when something is at its forgetting point
	 * (never how many); and, quieter, the locked units one prerequisite away. Picking a unit starts Learn with tutor on
	 * it. Arrow keys move through it, Escape closes it and gives the focus back to Begin.
	 */
	let {
		store,
		here = null,
		anchor,
		onclose
	}: { store: CourseStore; here?: string | null; anchor: HTMLElement | undefined; onclose: () => void } = $props();

	$effect(() => store.plan.ensure());
	const map = $derived(store.graph.value ? roadmap(store.graph.value, store.plan.value) : null);
	// Begin's own action, unless it is just "What's next" (this list)
	const play = $derived.by(() => {
		const p = playStep(store, here);
		return p && !p.step.chooser ? p : null;
	});
	const planned = $derived.by(() => {
		const n = play?.verb === 'Continue' ? nextStep(store, here) : null;
		return n && !n.chooser ? n : null;
	});
	// what Begin (and the planned step under it) already offers is not listed again: its units, and Review
	const offered = $derived(new Set([...(play?.step.unitIds ?? []), ...(planned?.unitIds ?? [])]));
	const ready = $derived(map?.now.filter((n) => !offered.has(n.unit.id)) ?? []);
	const reviewOffered = $derived(play?.step.label === 'Review' || planned?.label === 'Review');

	let panel = $state<HTMLElement>();
	let place = $state({ top: 0, left: 0, width: 420, max: 600, phone: false });

	/** Beside Begin on a laptop (its top edge level with Begin's); under the top row, full width, on a phone. */
	function measure() {
		if (!anchor) return;
		const r = anchor.getBoundingClientRect();
		const phone = innerWidth <= 760;
		if (phone) {
			const top = r.bottom + 8;
			place = { top, left: 6, width: innerWidth - 12, max: innerHeight - top - 72, phone };
		} else {
			const left = r.right + 18;
			const top = Math.max(8, Math.min(r.top, innerHeight - 320));
			place = { top, left, width: Math.min(440, innerWidth - left - 12), max: innerHeight - top - 12, phone };
		}
	}

	const items = () => [...(panel?.querySelectorAll<HTMLElement>('[data-item]') ?? [])];

	onMount(() => {
		measure();
		void tick().then(() => items()[0]?.focus());
		const away = (e: PointerEvent) => {
			const t = e.target as Node;
			if (!panel?.contains(t) && !anchor?.contains(t)) onclose();
		};
		addEventListener('pointerdown', away);
		addEventListener('resize', measure);
		return () => {
			removeEventListener('pointerdown', away);
			removeEventListener('resize', measure);
		};
	});

	function close() {
		onclose();
		anchor?.querySelector<HTMLElement>('[data-choose]')?.focus();
	}

	function key(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.preventDefault();
			e.stopPropagation();
			close();
			return;
		}
		const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
		const list = items();
		if (!d || !list.length) return;
		e.preventDefault();
		const i = list.indexOf(document.activeElement as HTMLElement);
		list[(i + d + list.length) % list.length].focus();
	}

	function run(fn: () => void) {
		onclose();
		fn();
	}
</script>

<div
	class="chooser dx-pane dx-raised"
	class:phone={place.phone}
	role="dialog"
	aria-label="What’s next"
	tabindex="-1"
	bind:this={panel}
	style:inset-block-start={`${place.top}px`}
	style:inset-inline-start={`${place.left}px`}
	style:inline-size={`${place.width}px`}
	style:max-block-size={`${place.max}px`}
	onkeydown={key}
	transition:dissolve={{ duration: 140 }}
>
	<header>
		<h2 class="dx-label">What’s next</h2>
		<button type="button" class="dx-icon" aria-label="Close" title="Close (Esc)" onclick={close}><X /></button>
	</header>

	{#if play}
		<div class="now">
			<button type="button" class="row lead dx-dith" data-item onclick={() => run(play.step.run)}>
				<span class="play" aria-hidden="true"><Play /></span>
				<span class="body">
					<span class="title"><b>{play.verb}</b> · {play.step.label}</span>
					<span class="why">{play.step.detail}</span>
				</span>
				<kbd aria-hidden="true">enter</kbd>
			</button>
			{#if planned}
				<button type="button" class="row dx-dith" data-item onclick={() => run(planned.run)}>
					<span class="glyph" aria-hidden="true"><ArrowRight /></span>
					<span class="body">
						<span class="title">{planned.label}</span>
						<span class="why">Next planned step · {planned.detail}</span>
					</span>
				</button>
			{/if}
		</div>
	{/if}

	{#if map}
		<div class="scroll">
			{#if ready.length}
				<p class="dx-label sec">Ready to learn</p>
				<ol class="road">
					{#each ready as n (n.unit.id)}
						<li>
							<button type="button" class="row dx-dith" class:top={n.top} data-item onclick={() => run(() => void learnWithTutor(store, n.unit.id))} title={`Learn ${n.unit.title} with the tutor`}>
								<span class="dot" aria-hidden="true"></span>
								<span class="body">
									<span class="title">{n.unit.title}</span>
									<span class="why">{[n.top ? 'The plan’s pick' : '', ...n.why, minutes(n.unit.estMinutes)].filter(Boolean).join(' · ')}</span>
								</span>
								<span class="go" aria-hidden="true">Learn</span>
							</button>
						</li>
					{/each}
				</ol>
			{:else if map.left === 0}
				<p class="done">Every unit is learned. Keep it fresh with reviews and a mock exam.</p>
			{:else if !map.now.length}
				<p class="done dx-soft">Nothing is open to learn yet. Finish what’s under way first.</p>
			{/if}

			{#if map.review && !reviewOffered}
				<button type="button" class="row dx-dith" data-item onclick={() => run(() => reviewUnits(store.id))}>
					<span class="glyph" aria-hidden="true"><Layers /></span>
					<span class="body">
						<span class="title">Review</span>
						<span class="why">Cards at their forgetting point</span>
					</span>
				</button>
			{/if}

			{#if map.soon.length}
				<p class="dx-label sec">One step away</p>
				<ol class="soon">
					{#each map.soon as s (s.unit.id)}
						<li>
							<Lock aria-hidden="true" />
							<span class="title">{s.unit.title}</span>
							<span class="why">after {s.missing.title}</span>
						</li>
					{/each}
				</ol>
			{/if}
		</div>
	{/if}

	<div data-footer>
		<a href={`/c/${store.id}/progress`} class="dx-link" onclick={() => onclose()}>The whole plan</a>
	</div>
</div>

<style>
	.chooser {
		position: fixed;
		z-index: 45;
		display: flex;
		flex-direction: column;
		min-block-size: 0;
		overflow: hidden;
		outline: none;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		padding: 6px 6px 6px 14px;
		border-block-end: 1px solid var(--dx-line);
	}
	h2 {
		margin: 0;
	}
	.now {
		display: grid;
		gap: 2px;
		padding: 8px;
		border-block-end: 1px solid var(--dx-line);
	}
	.scroll {
		flex: 1 1 auto;
		min-block-size: 0;
		overflow-y: auto;
		display: grid;
		align-content: start;
		gap: 2px;
		padding: 4px 8px 10px;
	}
	.sec {
		margin: 10px 8px 4px;
	}
	ol {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 2px;
		position: relative;
	}
	/* the roadmap's spine, through the dots */
	.road::before {
		content: '';
		position: absolute;
		inset-block: 20px;
		inset-inline-start: 18px;
		border-inline-start: 1px dashed var(--dx-line-2);
	}
	.row {
		inline-size: 100%;
		display: grid;
		grid-template-columns: 22px minmax(0, 1fr) auto;
		align-items: center;
		gap: 10px;
		min-block-size: 44px;
		padding: 8px 8px;
		text-align: start;
		font: inherit;
		color: inherit;
		background: none;
		border: 1px solid transparent;
		border-radius: var(--dx-r);
		cursor: pointer;
	}
	.row:hover,
	.row:focus-visible {
		border-color: var(--dx-line-2);
	}
	.row:focus-visible {
		outline: 1px solid var(--dx-accent);
		outline-offset: -1px;
	}
	.lead {
		border-color: color-mix(in oklch, var(--dx-accent) 55%, transparent);
	}
	.lead:hover,
	.lead:focus-visible {
		border-color: var(--dx-accent);
	}
	.play {
		display: grid;
		place-items: center;
		inline-size: 22px;
		block-size: 22px;
		border: 1px solid color-mix(in oklch, var(--dx-accent) 60%, transparent);
		border-radius: var(--dx-r-sm);
		color: var(--dx-accent-ink);
	}
	.play :global(svg) {
		inline-size: 11px;
		block-size: 11px;
		fill: currentColor;
	}
	.glyph {
		display: grid;
		place-items: center;
		color: var(--dx-ink-3);
	}
	.glyph :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}
	.body {
		display: grid;
		gap: 2px;
		min-inline-size: 0;
	}
	.title {
		font-size: 14px;
		line-height: 1.3;
		color: var(--dx-ink);
		overflow-wrap: anywhere;
	}
	.title b {
		font-weight: 700;
	}
	.why {
		font-family: var(--dx-mono);
		font-size: 11px;
		line-height: 1.4;
		color: var(--dx-ink-3);
	}
	.dot {
		justify-self: center;
		position: relative;
		inline-size: 9px;
		block-size: 9px;
		border: 1px solid var(--dx-ink-2);
		border-radius: 2px;
		background: var(--dx-pane-2);
	}
	.top .dot {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
	}
	.top .title {
		font-weight: 600;
	}
	.go {
		font-family: var(--dx-mono);
		font-size: 11px;
		color: var(--dx-ink-3);
		opacity: 0;
		transition: opacity 120ms var(--dx-ease);
	}
	.row:hover .go,
	.row:focus-visible .go,
	.top .go {
		opacity: 1;
		color: var(--dx-accent-ink);
	}
	.soon li {
		display: grid;
		grid-template-columns: 22px minmax(0, 1fr);
		column-gap: 10px;
		padding: 5px 9px;
		color: var(--dx-ink-3);
	}
	.soon :global(svg) {
		justify-self: center;
		inline-size: 12px;
		block-size: 12px;
		margin-block-start: 4px;
	}
	.soon .title {
		color: var(--dx-ink-2);
		font-size: 13.5px;
	}
	.soon .why {
		grid-column: 2;
	}
	.done {
		margin: 10px 8px;
		font-size: 13.5px;
	}
	[data-footer] {
		display: flex;
		justify-content: flex-end;
		padding: 8px 14px;
		border-block-start: 1px solid var(--dx-line);
		font-size: 13px;
	}
	kbd {
		opacity: 0.8;
	}
	.phone kbd {
		display: none;
	}
</style>
