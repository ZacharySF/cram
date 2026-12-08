<script lang="ts">
	import type { Snippet } from 'svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import Choice from './Choice.svelte';
	import { ASK } from './ask.ts';

	/**
	 * The question in the picked look: "From <unit>", the prompt (KaTeX), the four numbered choices with the first
	 * picked. `locked`: after Enter, yours marked and the rest dimmed; `reveal` also shows yours right (D). `aside`
	 * leads the "From <unit>" row (B's flag).
	 */
	let { locked = false, reveal = false, aside }: { locked?: boolean; reveal?: boolean; aside?: Snippet } = $props();
</script>

<div class="q">
	<div class="from">
		{#if aside}{@render aside()}{/if}
		<p class="pk-label about">From <span class="unit">{ASK.unit}</span></p>
	</div>
	<div class="prompt"><Markdown text={ASK.prompt} /></div>
	<div class="choices">
		{#each ASK.choices as c, i (i)}
			<Choice n={i + 1} text={c} state={i === ASK.picked ? (reveal && i === ASK.right ? 'right' : locked || reveal ? 'mine' : 'picked') : locked || reveal ? 'locked' : 'rest'} />
		{/each}
	</div>
</div>

<style>
	.q {
		display: grid;
		gap: 14px;
	}
	.from {
		position: relative;
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 28px;
	}
	.about {
		margin: 0;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.unit {
		color: var(--dx-ink-2);
	}
	.prompt {
		font: 500 19px / 1.5 var(--pk-ui);
		color: var(--dx-ink);
	}
	.prompt :global(p) {
		margin: 0;
	}
	.choices {
		display: grid;
		gap: 8px;
	}
</style>
