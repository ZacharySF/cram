<script lang="ts">
	import type { Snippet } from 'svelte';
	import { EXAM_LINE, STATUS } from './data.ts';

	/** The page's header line ("Exam prep · Final exam on Jan 18, in 32 days"), `end` at its right, and the plan's status under it. */
	let { status = true, end }: { status?: boolean; end?: Snippet } = $props();
</script>

<div class="head">
	<header>
		<h1 class="dx-title">Exam prep</h1>
		<span class="dx-soft">{EXAM_LINE}</span>
		{#if end}<span class="end">{@render end()}</span>{/if}
	</header>
	{#if status}<p class="status">{STATUS.text}</p>{/if}
</div>

<style>
	.head {
		display: grid;
		gap: 10px;
	}
	header {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 6px 18px;
	}
	h1 {
		margin: 0;
	}
	.end {
		margin-inline-start: auto;
		align-self: center;
	}
	.status {
		margin: 0;
		font-size: 15px;
		color: var(--dx-a2);
	}
</style>
