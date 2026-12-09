<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import DotField from '#lib/dx/DotField.svelte';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import PkTop from '../people/accounts/PkTop.svelte';

	/** q37 C: no tour. First-run Home is one big "Make your first course" with "Look around a demo course" quieter below. */
</script>

<PkFrame>
	<main class="home">
		<PkTop on="courses" />
		<section class="first">
			<div class="band" aria-hidden="true"><DotField energy={0.2} /></div>
			<h1 class="pk-title">What are you studying for?</h1>
			<p class="pk-soft">Drop in the syllabus and omp builds a map of the course. CRAM teaches each unit and asks right before you’d forget.</p>
			<div class="go">
				<span class="big"><PkButton variant="primary" size="lg" icon={Plus}>Make your first course</PkButton></span>
				<PkButton variant="quiet">Look around a demo course</PkButton>
			</div>
		</section>
	</main>
</PkFrame>

<style>
	.home {
		block-size: 100%;
		max-inline-size: 1200px;
		margin-inline: auto;
		padding: 18px 24px 64px;
		display: grid;
		grid-template-rows: auto 1fr;
	}
	.first {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 16px;
		padding-block-end: 80px;
		text-align: center;
	}
	.band {
		position: relative;
		inline-size: 420px;
		block-size: 60px;
		margin-block-end: 18px;
	}
	.first .pk-title {
		font-size: 48px;
	}
	.first p {
		margin: 0;
		max-inline-size: 46ch;
		font-size: 17px;
	}
	.go {
		display: grid;
		justify-items: center;
		gap: 12px;
		margin-block-start: 22px;
	}
	.big :global(.btn) {
		block-size: 60px;
		padding: 0 34px;
		font-size: 18px;
	}
	.big :global(.btn svg) {
		inline-size: 20px;
		block-size: 20px;
	}
</style>
