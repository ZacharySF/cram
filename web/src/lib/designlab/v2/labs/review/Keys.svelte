<script lang="ts" module>
	/** one key shown before the card turns: Show the answer, Check, or a how-sure that turns it */
	export type Before = { name: string; kbd?: string; hint?: string; minor?: boolean; disabled?: boolean; onclick: () => void };
</script>

<script lang="ts">
	import { fly } from 'svelte/transition';
	import type { Rating } from '#lib/api/bindings.ts';
	import { RATING_LABEL } from '#lib/model.ts';
	import { FLIP_MS } from '#lib/components/study/flip.ts';
	import type { KeyStyle } from './spec.ts';

	/**
	 * The keys under the card. Before it turns, `before` (Show the answer, or Check and Just show me on a typed card);
	 * after, the four grades, Again (1) and Good (2) first, Hard and Easy a Shift away. Both rows lie in one place, as on
	 * the Review page, so the card keeps its height; `slide` shows no row until the card has turned, then slides the
	 * grades up.
	 */
	let { style, revealed, before, ongrade }: { style: KeyStyle; revealed: boolean; before: Before[]; ongrade: (r: Rating) => void } = $props();

	const KEYS: { rating: Rating; key: string; minor: boolean; tint: string }[] = [
		{ rating: 'again', key: '1', minor: false, tint: 'var(--dx-a1)' },
		{ rating: 'good', key: '2', minor: false, tint: 'var(--dx-accent)' },
		{ rating: 'hard', key: '⇧1', minor: true, tint: 'var(--dx-a2)' },
		{ rating: 'easy', key: '⇧2', minor: true, tint: 'var(--dx-a3)' }
	];
	const today = $derived(style === 'today');
</script>

{#if style === 'slide'}
	<div class="slot">
		{#if revealed}
			<div class="keys row rate" role="group" aria-label="How well did you remember?" in:fly={{ y: 36, duration: 320, delay: FLIP_MS * 0.6 }}>
				{#each KEYS as k (k.rating)}
					<button type="button" class="key dx-dith" class:minor={k.minor} onclick={() => ongrade(k.rating)}><span class="name">{RATING_LABEL[k.rating]}</span><kbd>{k.key}</kbd></button>
				{/each}
			</div>
		{:else}
			<div class="quiet">
				{#each before as b (b.name)}
					<button type="button" class="word" disabled={b.disabled} onclick={b.onclick}>{b.name}{#if b.kbd}<kbd>{b.kbd}</kbd>{/if}</button>
				{/each}
				{#if before.find((b) => b.hint)}<span class="dx-label">{before.find((b) => b.hint)?.hint}</span>{/if}
			</div>
		{/if}
	</div>
{:else if style === 'words'}
	<div class="controls">
		<div class="words" class:unseen={!revealed} inert={!revealed} role="group" aria-label="How well did you remember?">
			{#each KEYS as k (k.rating)}
				<button type="button" class="word" class:minor={k.minor} onclick={() => ongrade(k.rating)}>{RATING_LABEL[k.rating]}<kbd>{k.key}</kbd></button>
			{/each}
		</div>
		<div class="words" class:unseen={revealed} inert={revealed}>
			{#each before as b (b.name)}
				<button type="button" class="word" class:minor={b.minor} disabled={b.disabled} onclick={b.onclick}>{b.name}{#if b.kbd}<kbd>{b.kbd}</kbd>{/if}</button>
			{/each}
			{#if before.find((b) => b.hint)}<span class="dx-label">{before.find((b) => b.hint)?.hint}</span>{/if}
		</div>
	</div>
{:else if style === 'two'}
	<div class="controls">
		<div class="two" class:unseen={!revealed} inert={!revealed} role="group" aria-label="How well did you remember?">
			<div class="keys pair">
				{#each KEYS.filter((k) => !k.minor) as k (k.rating)}
					<button type="button" class="key big dx-dith" onclick={() => ongrade(k.rating)}><span class="name">{RATING_LABEL[k.rating]}</span><kbd>{k.key}</kbd></button>
				{/each}
			</div>
			<p class="minors">
				{#each KEYS.filter((k) => k.minor) as k, i (k.rating)}
					{#if i}<span class="dx-label">·</span>{/if}<button type="button" class="dx-link" onclick={() => ongrade(k.rating)}>{RATING_LABEL[k.rating]} <kbd>{k.key}</kbd></button>
				{/each}
			</p>
		</div>
		<div class="two" class:unseen={revealed} inert={revealed}>
			<div class="keys" style:grid-template-columns={before.map((b) => (b.minor ? '0.6fr' : '1fr')).join(' ')}>
				{#each before as b (b.name)}
					<button type="button" class="key big dx-dith" class:minor={b.minor} disabled={b.disabled} onclick={b.onclick}><span class="name">{b.name}</span>{#if b.kbd}<kbd>{b.kbd}</kbd>{/if}</button>
				{/each}
			</div>
			<p class="minors">{#if before.find((b) => b.hint)}<span class="dx-label">{before.find((b) => b.hint)?.hint}</span>{/if}</p>
		</div>
	</div>
{:else}
	<div class="controls">
		<div class="keys rate {style}" class:unseen={!revealed} inert={!revealed} role="group" aria-label="How well did you remember?">
			{#each KEYS as k (k.rating)}
				<button type="button" class="key dx-dith" class:minor={k.minor} class:tinted={style === 'tinted'} style:--tint={k.tint} onclick={() => ongrade(k.rating)}>
					<span class="name">{RATING_LABEL[k.rating]}</span><kbd>{today ? (k.minor ? `shift ${k.key.slice(1)}` : k.key) : k.key}</kbd>
				</button>
			{/each}
		</div>
		<div class="keys {style}" class:unseen={revealed} inert={revealed} style:grid-template-columns={before.map((b) => (b.minor ? '0.6fr' : '1fr')).join(' ')}>
			{#each before as b (b.name)}
				<button type="button" class="key dx-dith" class:minor={b.minor} disabled={b.disabled} onclick={b.onclick}>
					<span class="name">{b.name}</span>{#if b.kbd}<kbd>{b.kbd}</kbd>{/if}
					{#if b.hint}<span class="when dx-label">{b.hint}</span>{/if}
				</button>
			{/each}
		</div>
	</div>
{/if}

<style>
	.controls {
		display: grid;
	}
	.controls > * {
		grid-area: 1 / 1;
	}
	.unseen {
		visibility: hidden;
	}

	/* today's: one full-width row of tall keys in a sunk tray */
	.keys {
		display: grid;
		grid-template-columns: 1fr;
		gap: 8px;
		padding: 10px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
	}
	.keys.rate {
		grid-template-columns: 1fr 1fr 0.8fr 0.8fr;
	}
	.key {
		position: relative;
		isolation: isolate;
		display: grid;
		justify-items: center;
		align-content: center;
		gap: 8px;
		padding: 16px 10px 14px;
		min-block-size: 116px;
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		color: inherit;
		font: inherit;
		cursor: pointer;
		transition:
			translate 80ms var(--dx-ease),
			border-color 120ms var(--dx-ease);
	}
	.key:hover:not(:disabled) {
		border-color: var(--dx-line-3);
	}
	.key:active:not(:disabled) {
		translate: 0 2px;
	}
	.key:disabled {
		opacity: 0.5;
		cursor: default;
	}
	.name {
		font-size: 22px;
		font-weight: 600;
		color: var(--dx-ink);
	}
	.key.minor .name {
		font-weight: 500;
		color: var(--dx-ink-2);
	}
	.key kbd {
		font-size: 13px;
	}
	.when {
		font-size: 12.5px;
		text-align: center;
	}

	/* one compact row: the keys a line tall, the words beside the key */
	.keys.row {
		padding: 0;
		border: 0;
		background: none;
	}
	.row .key {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 12px;
		min-block-size: 52px;
		padding: 8px 14px;
		background: var(--dx-pane-solid);
	}
	.row .name {
		font-size: 16px;
	}
	.row .key kbd {
		font-size: 11px;
	}
	.row .when {
		font-size: 11.5px;
	}

	/* tinted by grade: each key's foot and name in one of the theme's colours */
	.keys.tinted {
		padding: 0;
		border: 0;
		background: none;
		gap: 10px;
	}
	.tinted .key {
		min-block-size: 76px;
		gap: 6px;
		background: var(--dx-pane-solid);
	}
	.key.tinted {
		border-color: color-mix(in oklch, var(--tint) 45%, transparent);
	}
	.key.tinted::before {
		opacity: 0.75;
		background: var(--tint);
		mask: var(--dx-dot-on-mask) left bottom / var(--dx-dot-on-size) repeat-x;
	}
	.key.tinted:hover:not(:disabled) {
		border-color: var(--tint);
	}
	.key.tinted::after {
		content: '';
		position: absolute;
		inset-block-start: 12px;
		inset-inline-start: 12px;
		inline-size: 6px;
		block-size: 6px;
		background: var(--tint);
	}
	.tinted .name {
		font-size: 19px;
	}

	/* just the words, tiny key hints */
	.words,
	.quiet {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 44px;
		padding-block: 14px;
	}
	.word {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		padding: 6px 2px;
		background: none;
		border: 0;
		border-block-end: 1px solid transparent;
		font-size: 19px;
		font-weight: 600;
		color: var(--dx-ink);
		cursor: pointer;
	}
	.word:hover:not(:disabled) {
		border-block-end-color: var(--dx-accent);
	}
	.word:disabled {
		opacity: 0.5;
		cursor: default;
	}
	.word.minor {
		font-weight: 500;
		color: var(--dx-ink-2);
	}
	.word kbd {
		font-size: 10px;
	}

	/* only after the turn */
	.slot {
		min-block-size: 60px;
	}
	.quiet {
		gap: 24px;
		padding-block: 18px;
	}
	.quiet .word {
		font-size: 14px;
		font-weight: 400;
		color: var(--dx-ink-3);
	}

	/* two big keys; Hard and Easy a line of links */
	.two {
		display: grid;
		gap: 8px;
	}
	.keys.pair {
		grid-template-columns: 1fr 1fr;
	}
	.key.big {
		min-block-size: 92px;
	}
	.minors {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 12px;
		min-block-size: 22px;
		margin: 0;
	}
	.minors .dx-link {
		font-size: 13px;
		color: var(--dx-ink-2);
	}
</style>
