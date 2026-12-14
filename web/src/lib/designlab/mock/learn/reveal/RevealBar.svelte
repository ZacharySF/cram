<script lang="ts">
	import type { Snippet } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import { RESULT } from '../learn.ts';

	/** The learning type lab's top pane at the reveal: the cram! wordmark, the lab's three steps (all done), a plain
	    title, `end` on the right. */
	let { title, end }: { title: string; end?: Snippet } = $props();
	const STEPS = ['Taste test', 'Would you rather', 'Your type'];
</script>

<header class="bar pk-pane">
	<span class="pk-word">cram<span class="bang">!</span></span>
	<span class="steps">
		{#each STEPS as s, i (s)}
			<span class="step" class:now={i === STEPS.length - 1}>
				{#if i < STEPS.length - 1}<Check size={13} strokeWidth={2.5} aria-hidden="true" />{:else}<span class="dot"></span>{/if}{s}
			</span>
		{/each}
		<span class="time pk-faint">{RESULT.minutes} min</span>
	</span>
	<span class="title pk-h3">{title}</span>
	<span class="end">{#if end}{@render end()}{/if}</span>
</header>

<style>
	.bar {
		display: grid;
		grid-template-columns: auto auto 1fr auto;
		align-items: center;
		gap: 22px;
		block-size: 60px;
		padding: 0 14px 0 20px;
	}
	.steps {
		display: inline-flex;
		align-items: center;
		gap: 16px;
		padding-inline-start: 22px;
		border-inline-start: 1px solid var(--dx-line);
		font-size: 13px;
		white-space: nowrap;
	}
	.step {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--dx-ink-3);
	}
	.step :global(svg) {
		color: var(--dx-accent-ink);
	}
	.step.now {
		color: var(--dx-ink);
		font-weight: 500;
	}
	.dot {
		inline-size: 7px;
		block-size: 7px;
		border-radius: 2px;
		background: var(--dx-accent);
	}
	.time {
		padding-inline-start: 16px;
		border-inline-start: 1px solid var(--dx-line);
		font: 12px / 1 var(--dx-mono);
	}
	.title {
		justify-self: center;
		color: var(--dx-ink-2);
		font-weight: 500;
	}
	.end {
		display: inline-flex;
		align-items: center;
		justify-content: flex-end;
		gap: 10px;
		justify-self: end;
		min-inline-size: 240px;
	}
</style>
