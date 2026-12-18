<script lang="ts" module>
	/** one key shown before the card turns: Show the answer, or Check and Just show me on a typed card */
	export type Before = { name: string; kbd?: string; hint?: string; minor?: boolean; disabled?: boolean; busy?: boolean; onclick: () => void };
</script>

<script lang="ts">
	import type { Rating } from '#lib/api/bindings.ts';
	import { RATING_LABEL } from '#lib/model.ts';

	/**
	 * The keys under a review card, as words with tiny key hints. Before it turns, `before` (with a hint like "first,
	 * how sure?" beside it); after, the four grades, Again (1) and Good (2) first, Hard and Easy a Shift away. Both rows
	 * lie in one place, the one for now on top, so the card keeps its height when it turns. `suggested` (a check's
	 * grade) is underlined; `busy` holds the grades while one saves; with `focus` the grades take focus once the card
	 * has turned, so the keys read out next.
	 */
	let {
		revealed,
		before,
		ongrade,
		suggested = null,
		busy = false,
		focus = false
	}: { revealed: boolean; before: Before[]; ongrade: (r: Rating) => void; suggested?: Rating | null; busy?: boolean; focus?: boolean } = $props();

	const KEYS: { rating: Rating; key: string; shortcut: string; minor: boolean }[] = [
		{ rating: 'again', key: '1', shortcut: '1', minor: false },
		{ rating: 'good', key: '2', shortcut: '2', minor: false },
		{ rating: 'hard', key: '⇧1', shortcut: 'Shift+1', minor: true },
		{ rating: 'easy', key: '⇧2', shortcut: 'Shift+2', minor: true }
	];
	const hint = $derived(before.find((b) => b.hint)?.hint);
</script>

<div class="controls">
	<div
		class="words"
		class:unseen={!revealed}
		inert={!revealed}
		role="group"
		aria-label="How well did you remember?"
		tabindex="-1"
		{@attach (n) => {
			if (focus && revealed) n.focus({ preventScroll: true });
		}}
	>
		{#each KEYS as k (k.rating)}
			<button type="button" class="word" class:minor={k.minor} class:suggested={suggested === k.rating} disabled={busy} aria-keyshortcuts={k.shortcut} onclick={() => ongrade(k.rating)}>
				{RATING_LABEL[k.rating]}<kbd aria-hidden="true">{k.key}</kbd>
			</button>
		{/each}
	</div>
	<div class="words" class:unseen={revealed} inert={revealed}>
		{#each before as b, i (i)}
			<button type="button" class="word" class:minor={b.minor} disabled={b.disabled} aria-busy={b.busy} onclick={b.onclick}>{b.name}{#if b.kbd}<kbd>{b.kbd}</kbd>{/if}</button>
		{/each}
		{#if hint}<span class="dx-label hint">{hint}</span>{/if}
	</div>
</div>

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
	.words {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 8px 44px;
		padding-block: 14px;
	}
	.words:focus {
		outline: none;
	}
	.word {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		min-block-size: var(--dx-tap);
		padding: 6px 2px;
		background: none;
		border: 0;
		border-block-end: 1px solid transparent;
		font: inherit;
		font-size: 19px;
		font-weight: 600;
		color: var(--dx-ink);
		cursor: pointer;
	}
	.word:hover:not(:disabled),
	.word.suggested {
		border-block-end-color: var(--dx-accent);
	}
	.word:focus-visible {
		outline: 1px solid var(--dx-accent);
		outline-offset: 2px;
	}
	.word:disabled {
		opacity: 0.5;
		cursor: default;
	}
	.word[aria-busy='true'] {
		cursor: progress;
	}
	.word.minor {
		font-weight: 500;
		color: var(--dx-ink-2);
	}
	.word kbd {
		font-size: 10px;
	}
	@media (max-width: 760px) {
		.words {
			gap: 4px 16px;
			padding-block: 8px;
		}
		.word {
			gap: 6px;
			font-size: 16px;
		}
		.hint {
			flex-basis: 100%;
			text-align: center;
		}
	}
</style>
