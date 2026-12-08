<script lang="ts">
	import PkButton from '../picked/PkButton.svelte';
	import PkCourseShell from '../people/sharing/PkCourseShell.svelte';

	/**
	 * q37 A: three coach marks over the real course shell. The first ("Make a course", on the course switcher) is
	 * lit with Next / Skip; "Your map" and "Begin" wait as numbered marks where they will open.
	 */
</script>

<PkCourseShell>
	{#snippet overlay()}
		<div class="tour">
			<i class="spot"></i>
			<div class="mark one pk-raised" role="dialog" aria-label="Make a course">
				<i class="tip"></i>
				<span class="pk-label">1 of 3</span>
				<h2 class="pk-h2">Make a course</h2>
				<p class="pk-soft">Open this to add a course. Drop in the syllabus and omp builds the map for you.</p>
				<footer>
					<PkButton variant="quiet">Skip</PkButton>
					<PkButton variant="primary">Next</PkButton>
				</footer>
			</div>
			<div class="mark later two"><span class="n">2</span>Your map</div>
			<div class="mark later three"><span class="n">3</span>Begin</div>
			<p class="dots" aria-hidden="true"><i class="on"></i><i></i><i></i></p>
		</div>
	{/snippet}
</PkCourseShell>

<style>
	.tour {
		position: absolute;
		inset: 0;
		z-index: 4;
		overflow: hidden;
	}
	.spot {
		position: absolute;
		inset-block-start: 16px;
		inset-inline-start: 104px;
		inline-size: 128px;
		block-size: 36px;
		border-radius: 999px;
		box-shadow:
			0 0 0 2px var(--dx-accent),
			0 0 0 3000px oklch(0.06 0.01 255 / 0.62);
	}
	.mark {
		position: absolute;
	}
	.one {
		inset-block-start: 70px;
		inset-inline-start: 96px;
		inline-size: 340px;
		display: grid;
		gap: 8px;
		padding: 20px 20px 16px;
	}
	.one p {
		margin: 0 0 6px;
		font-size: 14.5px;
	}
	.tip {
		position: absolute;
		inset-block-start: -7px;
		inset-inline-start: 56px;
		inline-size: 12px;
		block-size: 12px;
		background: var(--dx-pane-2);
		border-block-start: 1px solid var(--dx-line-2);
		border-inline-start: 1px solid var(--dx-line-2);
		transform: rotate(45deg);
	}
	footer {
		display: flex;
		justify-content: space-between;
	}
	.later {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		padding: 6px 16px 6px 6px;
		border: 1px dashed var(--dx-line-3);
		border-radius: 999px;
		background: color-mix(in oklch, var(--dx-pane-2) 70%, transparent);
		color: var(--dx-ink-2);
		font: 500 14px / 1 var(--pk-ui);
	}
	.n {
		display: inline-grid;
		place-items: center;
		inline-size: 24px;
		block-size: 24px;
		border-radius: 999px;
		background: var(--dx-line-2);
		color: var(--dx-ink);
		font-size: 12.5px;
		font-weight: 600;
	}
	.two {
		inset-block-start: 290px;
		inset-inline-start: 560px;
	}
	.three {
		inset-block-start: 72px;
		inset-inline-end: 60px;
	}
	.dots {
		position: absolute;
		inset-block-end: 28px;
		inset-inline-start: 50%;
		display: flex;
		gap: 8px;
		margin: 0;
		transform: translateX(-50%);
	}
	.dots i {
		inline-size: 7px;
		block-size: 7px;
		border-radius: 999px;
		background: var(--dx-ink-3);
	}
	.dots i.on {
		inline-size: 22px;
		background: var(--dx-ink);
	}
</style>
