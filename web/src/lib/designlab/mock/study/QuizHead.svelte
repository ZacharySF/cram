<script lang="ts">
	import type { Snippet } from 'svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import PkButton from '../picked/PkButton.svelte';

	/** The Quizzes heading in the picked look: title, today's line, `children` (e.g. filters) and New quiz on the right. */
	let { children }: { children?: Snippet } = $props();
</script>

<header class="head">
	<div class="titles">
		<h1 class="pk-title">Quizzes</h1>
		<p class="pk-soft">Checkpoints unlock what comes next. Practice quizzes show what an exam would.</p>
	</div>
	<div class="end">
		{#if children}{@render children()}{/if}
		<PkButton icon={Plus}>New quiz</PkButton>
	</div>
</header>

<style>
	.head {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 24px;
	}
	.titles {
		display: grid;
		gap: 6px;
	}
	p {
		margin: 0;
	}
	.end {
		display: flex;
		align-items: center;
		gap: 14px;
	}
</style>
