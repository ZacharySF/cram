<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import GaugeIcon from '@lucide/svelte/icons/gauge';
	import X from '@lucide/svelte/icons/x';
	import { LEVELS, LEVEL_LABEL, LEVEL_SHORT, type EffortStyle, type Level } from './spec.ts';

	/**
	 * The effort control in one of its styles. `open` is its popover or menu. `legend`: written into the box's top edge.
	 * `short`: today's words without "Effort:", for a spot inside the box. The "only when not Normal" style's icon shows
	 * only while the box is pointed at or focused (`--faint` from the box).
	 */
	let {
		look,
		level = $bindable(),
		open = $bindable(),
		legend = false,
		short = false
	}: { look: EffortStyle; level: Level; open: boolean; legend?: boolean; short?: boolean } = $props();

	const ABOUT: Record<Level, string> = {
		low: 'Quick, light answers',
		medium: 'A little more thought',
		normal: 'The default',
		extraHigh: 'Slower; thinks longer',
		max: 'Slowest and most careful'
	};
	const step = $derived(LEVELS.indexOf(level));
	/** the needle's angle on the gauge glyph, −70° (Low) to 70° (Max) */
	const angle = $derived(-70 + step * 35);

	function cycle() {
		level = LEVELS[(step + 1) % LEVELS.length];
	}
</script>

{#snippet pop()}
	{#if open && (look === 'text' || look === 'gauge' || look === 'auto')}
		<div class="pop" role="dialog" aria-label="Effort">
			<span class="dx-label">Effort</span>
			{#each LEVELS as l (l)}
				<button type="button" class="row" class:on={l === level} onclick={() => ((level = l), (open = false))}>
					<span class="radio" aria-hidden="true"></span><span class="name">{LEVEL_LABEL[l]}</span><span class="about">{ABOUT[l]}</span>
				</button>
			{/each}
		</div>
	{/if}
{/snippet}

{#snippet gauge(size: number)}
	<svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
		<path d="M2.2 11.5a6.2 6.2 0 1 1 11.6 0" />
		<line x1="8" y1="10" x2="8" y2="5" style:transform={`rotate(${angle}deg)`} style:transform-origin="8px 10px" />
		<circle cx="8" cy="10" r="1" fill="currentColor" stroke="none" />
	</svg>
{/snippet}

<div class={`effort e-${look}`} class:legend>
	{#if look === 'text'}
		<button type="button" class="chip" aria-expanded={open} onclick={() => (open = !open)}
			><GaugeIcon size={12} />{legend ? `effort: ${LEVEL_LABEL[level].toLowerCase()}` : short ? LEVEL_LABEL[level] : `Effort: ${LEVEL_LABEL[level]}`}</button
		>
	{:else if look === 'seg'}
		<div class="seg" role="radiogroup" aria-label="Effort">
			{#each LEVELS as l (l)}
				<button type="button" role="radio" aria-checked={l === level} onclick={() => (level = l)}>{LEVEL_SHORT[l]}</button>
			{/each}
		</div>
	{:else if look === 'gauge'}
		<button type="button" class="icon" class:on={open} aria-label={`Effort: ${LEVEL_LABEL[level]}`} aria-expanded={open} onclick={() => (open = !open)}
			>{@render gauge(16)}</button
		>
	{:else if look === 'dots'}
		<div class="dots" role="radiogroup" aria-label="Effort">
			{#each LEVELS as l, i (l)}
				<button type="button" role="radio" aria-checked={l === level} aria-label={LEVEL_LABEL[l]} class:lit={i <= step} onclick={() => (level = l)}></button>
			{/each}
			<span class="word">{LEVEL_LABEL[level]}</span>
		</div>
	{:else if look === 'menu'}
		<button type="button" class="icon" class:on={open} aria-label="More" aria-expanded={open} onclick={() => (open = !open)}><Ellipsis size={16} /></button>
		{#if open}
			<div class="pop menu" role="menu">
				<span class="dx-label">Effort</span>
				{#each LEVELS as l (l)}
					<button type="button" class="row" role="menuitemradio" aria-checked={l === level} class:on={l === level} onclick={() => ((level = l), (open = false))}>
						<span class="name">{LEVEL_LABEL[l]}</span>{#if l === level}<Check size={13} />{/if}
					</button>
				{/each}
			</div>
		{/if}
	{:else if look === 'auto'}
		{#if level === 'normal'}
			<button type="button" class="icon faint" aria-label="Effort: Normal" aria-expanded={open} onclick={() => (open = !open)}>{@render gauge(15)}</button>
		{:else}
			<span class="flag">
				<button type="button" class="flag-name" aria-expanded={open} onclick={() => (open = !open)}>{@render gauge(12)}{LEVEL_LABEL[level]} effort</button>
				<button type="button" class="flag-x" aria-label="Back to Normal" onclick={() => (level = 'normal')}><X size={11} /></button>
			</span>
		{/if}
	{:else if look === 'meter'}
		<button type="button" class="meter" aria-label={`Effort: ${LEVEL_LABEL[level]}. Change`} onclick={cycle}>
			<span class="cells" aria-hidden="true">
				{#each LEVELS as l, i (l)}<i class={`c${i}`} class:lit={i <= step}></i>{/each}
			</span>
			<span class="word">{LEVEL_LABEL[level]}</span>
		</button>
	{:else if look === 'cycle'}
		<button type="button" class="tag" aria-label={`Effort: ${LEVEL_LABEL[level]}. Change`} onclick={cycle}>{LEVEL_SHORT[level].toLowerCase()}</button>
	{:else if look === 'slider'}
		<label class="slide">
			<span class="dx-label">Effort</span>
			<input type="range" min="0" max="4" step="1" value={step} oninput={(e) => (level = LEVELS[+e.currentTarget.value])} />
			<span class="word">{LEVEL_LABEL[level]}</span>
		</label>
	{/if}
	{@render pop()}
</div>

<style>
	.effort {
		position: relative;
		display: inline-flex;
		align-items: center;
	}
	button {
		font: inherit;
		cursor: pointer;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		min-block-size: 24px;
		padding: 0 6px;
		margin-inline-start: -6px;
		border: 1px solid transparent;
		border-radius: var(--dx-r);
		background: none;
		font-size: 12.5px;
		color: var(--dx-ink-3);
	}
	.chip:hover,
	.chip[aria-expanded='true'] {
		color: var(--dx-ink);
		border-color: var(--dx-line-2);
	}
	/* in the box's top edge: small mono on the dock's colour, cutting the border */
	.legend .chip {
		margin: 0;
		min-block-size: 16px;
		padding: 0 5px;
		background: var(--legend-bg, var(--dx-pane-solid));
		font: 500 10.5px var(--dx-mono);
		letter-spacing: 0.02em;
	}

	.seg {
		display: inline-flex;
		padding: 2px;
		gap: 2px;
		border: 1px solid var(--dx-line);
		border-radius: var(--dx-r);
	}
	.seg button {
		position: relative;
		isolation: isolate;
		padding: 2px 7px;
		border: 0;
		border-radius: var(--dx-r-sm);
		background: none;
		font: 500 10.5px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.seg button:hover {
		color: var(--dx-ink);
	}
	.seg button[aria-checked='true'] {
		color: var(--dx-ink);
		background: var(--dx-line-2);
	}
	.seg button[aria-checked='true']::after {
		content: '';
		position: absolute;
		inset: auto 0 0;
		block-size: 5px;
		z-index: -1;
		background: var(--dx-chat);
		mask: var(--rise);
		opacity: 0.7;
	}

	.icon {
		display: grid;
		place-items: center;
		inline-size: 28px;
		block-size: 28px;
		padding: 0;
		border: 1px solid transparent;
		border-radius: var(--dx-r);
		background: none;
		color: var(--dx-ink-3);
	}
	.icon:hover,
	.icon.on {
		color: var(--dx-ink);
		border-color: var(--dx-line-2);
		background: var(--dx-dot-hover-flat) left top / var(--dx-dot-flat-size);
	}
	.icon.faint {
		opacity: var(--faint, 0);
		transition: opacity 0.15s var(--dx-ease);
	}

	.dots {
		display: inline-flex;
		align-items: center;
		gap: 3px;
	}
	.dots button {
		inline-size: 7px;
		block-size: 7px;
		padding: 0;
		border: 1px solid var(--dx-line-3);
		border-radius: 1px;
		background: none;
	}
	.dots button.lit {
		border-color: var(--dx-chat);
		background: var(--dx-chat);
	}
	.dots button:hover {
		border-color: var(--dx-ink);
	}
	.word {
		margin-inline-start: 6px;
		font: 500 11px var(--dx-mono);
		color: var(--dx-ink-3);
	}

	.flag {
		display: inline-flex;
		align-items: center;
		border: 1px solid color-mix(in oklch, var(--dx-chat) 55%, transparent);
		border-radius: var(--dx-r);
		background: color-mix(in oklch, var(--dx-chat) 12%, transparent);
	}
	.flag-name {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 2px 4px 2px 7px;
		border: 0;
		background: none;
		font-size: 12px;
		color: var(--dx-chat-ink);
	}
	.flag-x {
		display: grid;
		place-items: center;
		inline-size: 20px;
		block-size: 20px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--dx-ink-3);
	}
	.flag-x:hover {
		color: var(--dx-ink);
	}

	.meter {
		display: inline-flex;
		align-items: center;
		padding: 3px 4px;
		margin-inline-start: -4px;
		border: 1px solid transparent;
		border-radius: var(--dx-r);
		background: none;
	}
	.meter:hover {
		border-color: var(--dx-line-2);
	}
	.cells {
		display: inline-flex;
		gap: 2px;
	}
	.cells i {
		inline-size: 9px;
		block-size: 10px;
		background: var(--dx-line-2);
	}
	.cells i.lit {
		background: var(--dx-chat);
	}
	.cells i.lit.c0 {
		mask: var(--t16);
	}
	.cells i.lit.c1 {
		mask: var(--t24);
	}
	.cells i.lit.c2 {
		mask: var(--t32);
	}
	.cells i.lit.c3 {
		mask: var(--t48);
	}

	.tag {
		align-self: center;
		padding: 2px 6px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		background: none;
		font: 500 10.5px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.tag:hover {
		color: var(--dx-chat-ink);
		border-color: color-mix(in oklch, var(--dx-chat) 60%, transparent);
	}

	.slide {
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}
	.slide input {
		inline-size: 96px;
		accent-color: var(--dx-chat);
		block-size: 14px;
	}
	.slide .word {
		margin: 0;
		min-inline-size: 7ch;
	}

	/* the popover and menu: a raised pane above the control */
	.pop {
		position: absolute;
		inset-block-end: calc(100% + 8px);
		inset-inline-start: -6px;
		z-index: 20;
		display: grid;
		gap: 1px;
		inline-size: 270px;
		padding: 8px;
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		box-shadow: 0 18px 48px -12px oklch(0 0 0 / 0.6);
	}
	.legend .pop {
		inset-block: calc(100% + 8px) auto;
	}
	.pop .dx-label {
		padding: 0 6px 4px;
	}
	.menu {
		inline-size: 170px;
	}
	.row {
		position: relative;
		isolation: isolate;
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 5px 6px;
		border: 0;
		border-radius: var(--dx-r-sm);
		background: none;
		text-align: start;
		font-size: 12.5px;
		color: var(--dx-ink-2);
	}
	.row:hover {
		color: var(--dx-ink);
		background: var(--dx-dot-hover-flat) left top / var(--dx-dot-flat-size);
	}
	.row.on {
		color: var(--dx-ink);
	}
	.row.on::before {
		content: '';
		position: absolute;
		inset: auto 0 0;
		block-size: 8px;
		z-index: -1;
		background: var(--dx-chat);
		mask: var(--rise);
		opacity: 0.55;
	}
	.menu .row {
		justify-content: space-between;
	}
	.radio {
		inline-size: 9px;
		block-size: 9px;
		border: 1px solid var(--dx-line-3);
		border-radius: 1px;
	}
	.row.on .radio {
		border-color: var(--dx-chat);
		background: var(--dx-chat);
	}
	.name {
		min-inline-size: 64px;
	}
	.about {
		font-size: 11.5px;
		color: var(--dx-ink-3);
	}
</style>
