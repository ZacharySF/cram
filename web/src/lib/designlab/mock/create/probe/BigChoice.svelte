<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Markdown from '#lib/components/Markdown.svelte';

	/**
	 * One huge tap target: a `row` (8px field radius, text left, for answers with math) or a `pill` (centred, for
	 * short words). `key` is its keyboard key; `tone` colours its pip; `state` draws hover or picked (static).
	 */
	let {
		text,
		key,
		tone,
		shape = 'row',
		state = 'rest'
	}: { text: string; key?: string; tone?: string; shape?: 'row' | 'pill'; state?: 'rest' | 'hover' | 'picked' } = $props();
</script>

<span class="choice {shape} {state}" style:--tone={tone}>
	{#if key}<span class="key">{key}</span>{/if}
	{#if tone}<i class="pip" aria-hidden="true"></i>{/if}
	<span class="text"><Markdown {text} inline /></span>
	{#if state === 'picked'}<span class="tick"><Check size={16} aria-hidden="true" /></span>{/if}
</span>

<style>
	.choice {
		display: flex;
		align-items: center;
		gap: 14px;
		min-block-size: 60px;
		padding: 10px 18px 10px 14px;
		border: 1px solid var(--dx-line-2);
		border-radius: 8px;
		background: var(--dx-sunk);
		color: var(--dx-ink);
		font: 500 16px / 1.35 var(--pk-ui);
	}
	.pill {
		justify-content: center;
		min-block-size: 76px;
		padding: 0 26px;
		border-radius: 999px;
		font-size: 17px;
		font-weight: 600;
	}
	.hover {
		border-color: var(--dx-line-3);
		background: color-mix(in oklch, var(--dx-ink) 6%, var(--dx-sunk));
	}
	.picked {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 14%, var(--dx-sunk));
	}
	.key {
		display: inline-grid;
		place-items: center;
		inline-size: 28px;
		block-size: 28px;
		flex: none;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		color: var(--dx-ink-3);
		font: 600 12.5px / 1 var(--pk-ui);
	}
	.picked .key {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
		color: var(--dx-ground);
	}
	.pip {
		inline-size: 10px;
		block-size: 10px;
		border-radius: 999px;
		background: var(--tone);
		flex: none;
	}
	.text {
		min-inline-size: 0;
	}
	.row .text {
		flex: 1;
	}
	.tick {
		display: inline-grid;
		color: var(--dx-accent-ink);
	}
</style>
