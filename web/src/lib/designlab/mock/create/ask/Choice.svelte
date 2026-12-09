<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Lock from '@lucide/svelte/icons/lock';
	import Markdown from '#lib/components/Markdown.svelte';

	/**
	 * One numbered choice in the picked look: today's box (number, KaTeX answer, sunk fill) on q3 D's 8px field radius.
	 * `picked`: chosen, not yet answered. After Enter every choice locks: `mine` keeps the ink edge with "Your answer"
	 * (no right or wrong yet), `locked` dims the rest; `right` is yours and shown correct (D, feedback on the page).
	 */
	let { n, text, state = 'rest' }: { n: number; text: string; state?: 'rest' | 'picked' | 'mine' | 'right' | 'locked' } = $props();
</script>

<span class="choice {state}">
	<span class="pk-kbd key">{n}</span>
	<span class="text"><Markdown {text} inline /></span>
	{#if state === 'mine'}<span class="yours"><Lock size={12} aria-hidden="true" />Your answer</span>{/if}
	{#if state === 'right'}<span class="yours ok"><Check size={13} aria-hidden="true" />Your answer</span>{/if}
</span>

<style>
	.choice {
		display: flex;
		align-items: center;
		gap: 12px;
		min-block-size: 46px;
		padding: 6px 14px 6px 12px;
		border: 1px solid var(--dx-line-2);
		border-radius: 8px;
		background: var(--dx-sunk);
		color: var(--dx-ink);
		font: 400 15px / 1.35 var(--pk-ui);
	}
	.key {
		inline-size: 22px;
		block-size: 22px;
		border-radius: 999px;
	}
	.text {
		flex: 1;
		min-inline-size: 0;
	}
	.picked,
	.mine {
		border-color: var(--dx-ink);
		background: color-mix(in oklch, var(--dx-ink) 8%, var(--dx-sunk));
	}
	.picked .key,
	.mine .key {
		border-color: var(--dx-ink);
		background: var(--dx-ink);
		color: var(--dx-ground);
	}
	.locked {
		opacity: 0.42;
	}
	.yours {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		color: var(--dx-ink-2);
		font: 500 12px / 1 var(--pk-ui);
		white-space: nowrap;
	}
	.right {
		border-color: var(--dx-accent-ink);
		background: color-mix(in oklch, var(--dx-accent) 12%, var(--dx-sunk));
	}
	.right .key {
		border-color: var(--dx-accent-ink);
		background: var(--dx-accent-ink);
		color: var(--dx-ground);
	}
	.yours.ok {
		color: var(--dx-accent-ink);
	}
</style>
