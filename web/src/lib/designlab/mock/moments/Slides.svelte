<script lang="ts">
	import PkFrame from '../picked/PkFrame.svelte';
	import Slide from './Slide.svelte';
	import type { Art } from './DitherArt.svelte';

	/** q37 B: the three full-screen slides, the first large and the next two beside it, the last ending on "Make your first course". */
	const SLIDES: { art: Art; words: string; line: string }[] = [
		{ art: 'docs', words: 'Drop in your course.', line: 'The syllabus, the slides, the textbook. Whatever you have.' },
		{ art: 'map', words: 'omp draws the map.', line: 'Every unit in order, so you always know what’s next.' },
		{ art: 'cards', words: 'Just in time.', line: 'CRAM asks about each thing right before you’d forget it.' }
	];
</script>

<PkFrame>
	<div class="reel">
		<figure class="big">
			<Slide n={1} {...SLIDES[0]} scale={0.62} />
			<figcaption class="pk-label">1 of 3</figcaption>
		</figure>
		<div class="side">
			{#each SLIDES.slice(1) as s, i (s.art)}
				<figure>
					<Slide n={i + 2} {...s} scale={0.3} />
					<figcaption class="pk-label">{i + 2} of 3{i === 1 ? ', then straight into a new course' : ''}</figcaption>
				</figure>
			{/each}
		</div>
	</div>
</PkFrame>

<style>
	.reel {
		block-size: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 22px;
	}
	figure {
		margin: 0;
		display: grid;
		gap: 8px;
	}
	.side {
		display: grid;
		gap: 2px;
	}
	figcaption {
		font-size: 13px;
	}
</style>
