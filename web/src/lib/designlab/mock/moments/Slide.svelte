<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import DitherArt, { type Art } from './DitherArt.svelte';

	/**
	 * One full-screen tour slide at 1440×900: a dither picture, big words, one line, the step dots and Next (the last
	 * slide ends on "Make your first course"). `scale` shrinks the whole stage for a thumbnail.
	 */
	let {
		n,
		of = 3,
		art,
		words,
		line,
		scale = 1
	}: { n: number; of?: number; art: Art; words: string; line: string; scale?: number } = $props();
	const last = $derived(n === of);
</script>

<div class="box" style:inline-size={`${1440 * scale}px`} style:block-size={`${900 * scale}px`}>
	<div class="stage" style:transform={`scale(${scale})`}>
		<PkFrame>
			<div class="slide">
				<header><span class="pk-word">cram<span class="bang">!</span></span>{#if !last}<PkButton variant="quiet">Skip</PkButton>{/if}</header>
				<div class="middle">
					<DitherArt kind={art} w={420} cell={4} />
					<h1 class="words">{words}</h1>
					<p class="pk-soft line">{line}</p>
				</div>
				<footer>
					<p class="dots" aria-hidden="true">{#each Array(of) as _, i (i)}<i class:on={i + 1 === n}></i>{/each}</p>
					{#if last}
						<PkButton variant="primary" size="lg" icon={ArrowRight}>Make your first course</PkButton>
					{:else}
						<PkButton variant="primary" size="lg">Next</PkButton>
					{/if}
				</footer>
			</div>
		</PkFrame>
	</div>
</div>

<style>
	.box {
		position: relative;
		overflow: hidden;
		flex: none;
		box-shadow: 0 0 0 1px var(--dx-line-2);
	}
	.stage {
		position: absolute;
		inset-block-start: 0;
		inset-inline-start: 0;
		inline-size: 1440px;
		block-size: 900px;
		transform-origin: 0 0;
	}
	.stage > :global(.pk) {
		inline-size: 100%;
		block-size: 100%;
	}
	.slide {
		block-size: 100%;
		display: grid;
		grid-template-rows: auto 1fr auto;
		padding: 36px 48px 44px;
	}
	header,
	footer {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	header .pk-word {
		font-size: 28px;
	}
	.middle {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 20px;
		text-align: center;
	}
	.words {
		margin: 20px 0 0;
		font: 600 72px / 1.05 var(--pk-ui);
		letter-spacing: -0.035em;
	}
	.line {
		margin: 0;
		max-inline-size: 40ch;
		font-size: 22px;
		line-height: 1.45;
	}
	.dots {
		display: flex;
		gap: 10px;
		margin: 0;
	}
	.dots i {
		inline-size: 10px;
		block-size: 10px;
		border-radius: 999px;
		background: var(--dx-ink-3);
	}
	.dots i.on {
		inline-size: 30px;
		background: var(--dx-ink);
	}
</style>
