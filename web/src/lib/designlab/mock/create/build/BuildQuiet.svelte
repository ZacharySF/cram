<script lang="ts">
	import DotField from '#lib/dx/DotField.svelte';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import { COURSE } from '../../data.ts';

	/**
	 * q12 B: full screen and quiet. Today's dithered field with a wide living DotField band drifting across the
	 * middle, one status line, a time estimate, and "We’ll let you know" so you can leave.
	 */
</script>

<PkFrame>
	<div class="page">
		<header class="top"><span class="pk-word mark">cram<span class="bang">!</span></span></header>

		<div class="drift" aria-hidden="true"><DotField energy={0.35} pitch={4} /></div>

		<main class="centre">
			<span class="pk-label">{COURSE.code} · {COURSE.title}</span>
			<p class="status">omp is reading your files, 4 of 7</p>
			<p class="eta"><span class="unit">About</span><span class="pk-figure">4</span><span class="unit">minutes left</span></p>
			<p class="note pk-soft">We’ll let you know when it’s ready. You can leave.</p>
			<PkButton size="lg">Back to my courses</PkButton>
		</main>
	</div>
</PkFrame>

<style>
	.page {
		position: relative;
		block-size: 100%;
	}
	.top {
		position: absolute;
		z-index: 2;
		inset-block-start: 18px;
		inset-inline-start: 28px;
		display: flex;
		align-items: center;
		min-block-size: 44px;
	}
	.mark {
		font-size: 30px;
	}
	/* the living band across the whole screen, cleared in a soft oval where the words sit */
	.drift {
		position: absolute;
		inset-inline: 0;
		inset-block-start: 50%;
		block-size: 640px;
		transform: translateY(-50%);
		opacity: 0.8;
		mask-image: radial-gradient(ellipse 380px 170px at 50% 50%, transparent 55%, #000 100%);
	}
	.centre {
		position: relative;
		z-index: 1;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 14px;
		block-size: 100%;
		text-align: center;
	}
	.status {
		margin: 0;
		font: 500 22px / 1.3 var(--pk-ui);
		letter-spacing: -0.01em;
	}
	.eta {
		display: flex;
		align-items: baseline;
		gap: 10px;
		margin: 6px 0 0;
	}
	.unit {
		color: var(--dx-ink-2);
		font-size: 16px;
	}
	.note {
		margin: 0 0 18px;
		font-size: 15px;
	}
</style>
