<script lang="ts">
	/** Sample mock: a strip of buttons in one accent hue, laid out on the question's 800 × 500 canvas. */
	let { hue }: { hue: number } = $props();
</script>

<div class="mock" style:--h={hue}>
	<p class="title">Calculus II</p>
	<div class="row">
		<span class="primary">Review 14</span>
		<span class="ghost">Quiz me</span>
		<span class="ghost">Tutor</span>
	</div>
	<div class="bar"><span style:inline-size="62%"></span></div>
</div>

<style>
	.mock {
		display: grid;
		align-content: center;
		gap: 28px;
		block-size: 100%;
		padding: 56px;
		font-family: var(--dx-sans);
		background: oklch(0.11 0.02 var(--h));
	}
	.title {
		font-family: var(--dx-pixel);
		font-size: 48px;
		color: oklch(0.92 0.05 var(--h));
	}
	.row {
		display: flex;
		gap: 14px;
		font-family: var(--dx-mono);
		font-size: 18px;
	}
	.primary,
	.ghost {
		padding: 12px 22px;
		border: 1px solid oklch(0.78 0.14 var(--h));
	}
	.primary {
		background: oklch(0.78 0.14 var(--h));
		color: oklch(0.15 0.02 var(--h));
	}
	.ghost {
		color: oklch(0.85 0.1 var(--h));
	}
	.bar {
		block-size: 12px;
		background: oklch(0.25 0.03 var(--h));
	}
	.bar span {
		display: block;
		block-size: 100%;
		background: oklch(0.78 0.14 var(--h));
	}
</style>
