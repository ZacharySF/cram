<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import Markdown from '#lib/components/Markdown.svelte';
	import type { Telling } from '#lib/api/bindings.ts';
	import { figureBlock } from '#lib/learning.ts';

	/**
	 * One side of a would-you-rather: its key (← or →), the telling's line in big type, then what it would look like in
	 * a lesson, told with the learner's own course (Markdown with math, and the figure when there is one), and the
	 * dial's pole it stands for. `hot` lifts it (hovered, or the key held); `picked` marks the choice for a moment
	 * before the next pair.
	 */
	let {
		telling,
		side,
		pole,
		from = '',
		hot,
		picked,
		onpick,
		onhover
	}: {
		telling: Telling;
		side: 'low' | 'high';
		pole: string;
		from?: string;
		hot: boolean;
		picked: boolean;
		onpick: () => void;
		onhover: (on: boolean) => void;
	} = $props();
</script>

<!-- the whole card picks with a click (the key button carries keyboard and screen readers); clicks on a figure's own
     controls stay with the figure -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
	class="card dx-pane"
	class:hot
	class:picked
	onclick={(e) => {
		if (!(e.target as HTMLElement).closest('input, select, textarea, a, .fig button')) onpick();
	}}
	onpointerenter={() => onhover(true)}
	onpointerleave={() => onhover(false)}
>
	{#if hot || picked}
		<span class="lift" aria-hidden="true"><DitherFill ramp="up" from={-0.8} to={picked ? 0.55 : 0.25} lift={0.45} cell={3} colors={[ink.accent]} /></span>
	{/if}
	<button
		type="button"
		class="key"
		class:right={side === 'high'}
		aria-label={`Choose: ${telling.label}`}
		aria-keyshortcuts={side === 'low' ? 'ArrowLeft' : 'ArrowRight'}
		onclick={(e) => {
			e.stopPropagation();
			onpick();
		}}
		onfocus={() => onhover(true)}
		onblur={() => onhover(false)}
	>
		{#if side === 'low'}<ArrowLeft size={18} aria-hidden="true" />{:else}<ArrowRight size={18} aria-hidden="true" />{/if}
	</button>
	<p class="quote">{telling.label}</p>
	<div class="taste">
		{#if from}<span class="eyebrow">{from}</span>{/if}
		<div class="body"><Markdown text={telling.text} /></div>
		{#if telling.figure}<div class="fig"><Markdown text={figureBlock(telling.figure)} /></div>{/if}
	</div>
	{#if pole.toLowerCase() !== telling.label.toLowerCase()}<span class="pole">{pole}</span>{:else}<span></span>{/if}
</div>

<style>
	.card {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto auto 1fr auto;
		gap: 20px;
		min-block-size: 420px;
		padding: 26px 28px 24px;
		cursor: pointer;
		transition:
			translate 200ms var(--dx-ease),
			border-color 200ms;
	}
	.card.hot,
	.card.picked {
		border-color: var(--dx-line-3);
		background-color: var(--dx-pane-2);
		translate: 0 -4px;
	}
	.card.picked {
		border-color: var(--dx-accent);
	}
	.lift {
		position: absolute;
		inset: auto 0 0;
		block-size: 120px;
		z-index: -1;
		opacity: 0.8;
	}
	.key {
		display: inline-grid;
		place-items: center;
		inline-size: 40px;
		block-size: 40px;
		padding: 0;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: none;
		color: var(--dx-ink-3);
		cursor: pointer;
	}
	.key.right {
		justify-self: end;
	}
	.hot .key,
	.picked .key {
		border-color: var(--dx-ink);
		background: var(--dx-ink);
		color: var(--dx-ground);
	}
	.quote {
		font: 600 30px / 1.18 var(--dx-sans);
		letter-spacing: -0.02em;
		text-wrap: balance;
	}
	.taste {
		display: grid;
		align-content: start;
		gap: 10px;
		min-block-size: 0;
		min-inline-size: 0;
		max-block-size: 340px;
		overflow: auto;
		padding: 14px 16px;
		border: 1px solid var(--dx-line);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
	}
	.eyebrow {
		color: var(--dx-ink-3);
		font: 400 11px / 1.3 var(--dx-mono);
	}
	.body,
	.fig {
		min-inline-size: 0;
	}
	.body {
		color: var(--dx-ink-2);
		font-size: 14.5px;
		line-height: 1.55;
	}
	.body :global(pre) {
		max-inline-size: 100%;
		overflow-x: auto;
	}
	.body :global(p) {
		margin: 0 0 0.5em;
	}
	.body :global(p:last-child) {
		margin: 0;
	}
	.fig {
		padding-block-start: 8px;
		border-block-start: 1px dashed var(--dx-line-2);
	}
	.pole {
		color: var(--dx-ink-3);
		font: 400 12px / 1 var(--dx-mono);
	}
	.hot .pole,
	.picked .pole {
		color: var(--dx-accent-ink);
	}
	@media (prefers-reduced-motion: reduce) {
		.card {
			transition: none;
		}
	}
</style>
