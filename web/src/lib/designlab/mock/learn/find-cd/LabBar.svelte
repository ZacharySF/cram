<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * q46 C and D's top pane: the cram! wordmark, "Learning type lab" with the step's own name, `end` on the right.
	 * The lab belongs to you, not a course, so no course sits here.
	 */
	let { step, end }: { step: string; end?: Snippet } = $props();
</script>

<header class="bar pk-pane">
	<span class="pk-word">cram<span class="bang">!</span></span>
	<span class="where"><b>Learning type lab</b><span class="pk-faint">{step}</span></span>
	<span class="end">{#if end}{@render end()}{/if}</span>
</header>

<style>
	.bar {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 22px;
		block-size: 60px;
		padding: 0 14px 0 20px;
	}
	.where {
		display: inline-flex;
		align-items: baseline;
		gap: 10px;
		padding-inline-start: 22px;
		border-inline-start: 1px solid var(--dx-line);
		font-size: 14px;
		white-space: nowrap;
	}
	.where b {
		font-weight: 600;
	}
	.end {
		display: inline-flex;
		align-items: center;
		gap: 14px;
		justify-self: end;
	}
</style>
