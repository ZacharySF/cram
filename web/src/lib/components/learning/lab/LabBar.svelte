<script lang="ts">
	import type { Snippet } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import Logo from '#lib/dx/Logo.svelte';

	/**
	 * The lab's top pane: CRAM's name (home), "Learning type lab", its steps (done ones ticked, the current one marked),
	 * a plain title in the middle, `end` on the right. The lab belongs to the learner, not a course, so no course sits
	 * here.
	 */
	let { at, title = '', end }: { at: number; title?: string; end?: Snippet } = $props();
	const STEPS = ['Your course', 'Would you rather', 'Your type', 'Your letter'];
</script>

<header class="bar dx-pane">
	<a class="home" href="/" aria-label="CRAM home"><Logo size={20} /></a>
	<span class="steps" aria-label="Learning type lab">
		<b>Learning type lab</b>
		{#each STEPS as s, i (s)}
			<span class="step" class:done={i < at} class:now={i === at} aria-current={i === at ? 'step' : undefined}>
				{#if i < at}<Check size={13} strokeWidth={2.5} aria-hidden="true" />{:else}<span class="dot" aria-hidden="true"></span>{/if}{s}
			</span>
		{/each}
	</span>
	<span class="title">{title}</span>
	<span class="end">{#if end}{@render end()}{/if}</span>
</header>

<style>
	.bar {
		display: grid;
		grid-template-columns: auto auto 1fr auto;
		align-items: center;
		gap: 22px;
		min-block-size: 56px;
		padding: 0 12px 0 18px;
	}
	.home {
		display: inline-flex;
		color: var(--dx-ink);
	}
	.home:hover {
		text-decoration: none;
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
	.steps b {
		font-weight: 600;
		font-size: 13.5px;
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
		border: 1px solid var(--dx-line-3);
	}
	.now .dot {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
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
	}
	@media (max-width: 1100px) {
		.step:not(.now) {
			display: none;
		}
		.title {
			display: none;
		}
	}
</style>
