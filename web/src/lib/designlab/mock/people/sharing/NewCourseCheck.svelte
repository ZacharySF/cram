<script lang="ts">
	import type { Snippet } from 'svelte';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import PkButton from '../../picked/PkButton.svelte';

	/**
	 * The last block of the new course flow in the round-1 picks: what omp will build (name, exam, material, pace),
	 * then `who` (the visibility choice an option adds), then the one “Build with omp” button.
	 */
	let { who }: { who: Snippet } = $props();
	const ROWS = [
		{ label: 'Course', value: 'OCEN 261 · Fluid Mechanics' },
		{ label: 'Exam', value: 'Midterm · Feb 18' },
		{ label: 'Your material', value: '7 files, 2 links' },
		{ label: 'How you study', value: 'Short videos · 30 min a day' }
	];
</script>

<section class="block pk-pane">
	<header>
		<span class="n">3</span>
		<div>
			<h2 class="pk-h2">Check and build</h2>
			<p class="pk-soft">omp builds the units, cards and quizzes from your material.</p>
		</div>
	</header>
	<dl>
		{#each ROWS as r (r.label)}
			<div><dt class="pk-label">{r.label}</dt><dd>{r.value}</dd></div>
		{/each}
	</dl>
	<div class="who">{@render who()}</div>
	<footer><PkButton variant="primary" size="lg" icon={Sparkles}>Build with omp</PkButton></footer>
</section>

<style>
	.block {
		display: grid;
		gap: 24px;
		padding: 28px 32px;
		background: var(--dx-pane-solid, var(--dx-pane));
	}
	header {
		display: flex;
		gap: 16px;
		align-items: flex-start;
	}
	.n {
		display: inline-grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		flex: none;
		border-radius: 999px;
		background: var(--dx-ink);
		color: var(--dx-ground);
		font: 600 15px / 1 var(--pk-ui);
	}
	header p {
		margin: 4px 0 0;
		font-size: 14.5px;
	}
	dl {
		margin: 0;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 16px 24px;
	}
	dl div {
		display: grid;
		gap: 3px;
	}
	dd {
		margin: 0;
		font-size: 15px;
	}
	.who {
		padding-block-start: 22px;
		border-block-start: 1px solid var(--dx-line);
	}
	footer {
		display: flex;
		justify-content: flex-end;
	}
</style>
