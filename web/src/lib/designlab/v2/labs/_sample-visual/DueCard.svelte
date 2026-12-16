<script lang="ts">
	/** Sample mock: a "due today" card in one of two looks, with its own fake numbers. Fills whatever box it gets. */
	let { look = 'plain' }: { look?: 'plain' | 'big' } = $props();
	const course = { title: 'MATH 152', due: 14, minutes: 9 };
</script>

<div class="mock {look}">
	<div class="card">
		{#if look === 'big'}
			<span class="n">{course.due}</span>
			<span class="t">cards due in {course.title}</span>
		{:else}
			<span class="t">{course.title}</span>
			<span class="s">{course.due} due · about {course.minutes} min</span>
		{/if}
		<span class="go">Start</span>
	</div>
</div>

<style>
	.mock {
		display: grid;
		place-items: center;
		block-size: 100%;
		padding: 24px;
		font-family: var(--dx-sans);
	}
	.card {
		display: grid;
		gap: 6px;
		inline-size: min(320px, 100%);
		padding: 20px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane);
	}
	.big .card {
		justify-items: center;
		text-align: center;
	}
	.n {
		font-family: var(--dx-pixel);
		font-size: 64px;
		line-height: 1;
	}
	.t {
		font-weight: 600;
	}
	.s {
		color: var(--dx-ink-3);
		font-size: 13px;
	}
	.go {
		justify-self: start;
		margin-block-start: 8px;
		padding: 6px 14px;
		background: var(--dx-ink);
		color: var(--dx-ground);
		font-family: var(--dx-mono);
		font-size: 12px;
	}
	.big .go {
		justify-self: center;
	}
</style>
