<script lang="ts">
	import type { Src } from './data.ts';

	/**
	 * A tiny picture of a source, drawn in CSS: a phone photo of ruled notes (each of the four tilted and lit a little
	 * differently), the textbook's cover, or the first page of a PDF (a title and lines of text; the exam numbered).
	 * `w` wide, a page's proportions unless `h` says otherwise.
	 */
	let { src, w = 34, h }: { src: Src; w?: number; h?: number } = $props();

	const photo = $derived(src.ext === 'jpeg');
	/** which of the four photos: 0–3 by its number, so each looks its own */
	const seed = $derived(photo ? Number(src.name.slice(7, 10)) % 4 : 0);
	const tilt = $derived([-2.5, 1.5, -1, 2.2][seed]);
	const light = $derived([0.86, 0.8, 0.83, 0.78][seed]);
	/** handwriting: line widths per photo, as fractions of the page */
	const LINES = [
		[0.7, 0.5, 0.82, 0.4, 0.66, 0.74, 0.3],
		[0.55, 0.78, 0.62, 0.7, 0.35, 0.8],
		[0.8, 0.45, 0.6, 0.76, 0.52, 0.68, 0.4],
		[0.6, 0.72, 0.5, 0.82, 0.58]
	];
</script>

<span class="thumb" class:photo style:inline-size="{w}px" style:block-size="{h ?? Math.round(w * 1.3)}px" style:--tilt="{tilt}deg" style:--light={light}>
	{#if photo}
		<span class="paper">
			{#each LINES[seed] as f, i (i)}<span class="ink" style:inline-size="{f * 82}%" style:inset-block-start="{14 + i * 11}%"></span>{/each}
			{#if seed === 1}<span class="box"></span>{/if}
		</span>
	{:else if src.kind === 'textbook'}
		<span class="cover"><span class="band">STEWART</span><span class="swirl"></span></span>
	{:else}
		<span class="page">
			<span class="head"></span>
			{#each Array(src.kind === 'pastExam' ? 5 : 7) as _, i (i)}<span class="t" class:q={src.kind === 'pastExam'} style:inline-size="{[88, 70, 80, 60, 84, 74, 50][i]}%"></span>{/each}
		</span>
	{/if}
</span>

<style>
	.thumb {
		position: relative;
		display: inline-block;
		flex: none;
		overflow: hidden;
		border: 1px solid var(--dx-line-2);
		border-radius: 2px;
		background: var(--dx-sunk);
	}
	/* a phone photo of a notebook page: warm paper, blue rules, a dark vignette at the corners */
	.paper {
		position: absolute;
		inset: -8%;
		rotate: var(--tilt);
		background:
			radial-gradient(ellipse at 50% 45%, transparent 55%, oklch(0.2 0.02 70 / 0.55)),
			repeating-linear-gradient(transparent 0 calc(11% - 1px), oklch(0.62 0.08 240 / 0.45) calc(11% - 1px) 11%),
			oklch(var(--light) 0.03 85);
	}
	.ink {
		position: absolute;
		inset-inline-start: 14%;
		block-size: 2px;
		border-radius: 1px;
		background: oklch(0.3 0.05 260 / 0.8);
	}
	.box {
		position: absolute;
		inset: 62% 18% 14% 40%;
		border: 1.5px solid oklch(0.3 0.05 260 / 0.75);
	}
	/* the textbook's cover: deep blue, the name in a band, a sweep of colour */
	.cover {
		position: absolute;
		inset: 0;
		background: linear-gradient(160deg, oklch(0.42 0.12 250), oklch(0.22 0.08 260));
	}
	.band {
		position: absolute;
		inset-inline: 0;
		inset-block-start: 14%;
		padding-block: 1px;
		background: oklch(0.92 0.02 90);
		color: oklch(0.25 0.08 255);
		font: 700 5px/1.2 var(--dx-sans);
		letter-spacing: 0.04em;
		text-align: center;
	}
	.swirl {
		position: absolute;
		inset: 46% -20% -30% 10%;
		border-radius: 50%;
		background: radial-gradient(circle at 30% 30%, oklch(0.75 0.15 70), oklch(0.55 0.18 30) 45%, transparent 70%);
		opacity: 0.85;
	}
	/* the first page of a PDF: white, a heading, lines of text */
	.page {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		gap: 9%;
		padding: 14% 12%;
		background: oklch(0.94 0.005 90);
	}
	.head {
		inline-size: 60%;
		block-size: 3px;
		background: oklch(0.3 0.01 260);
	}
	.t {
		block-size: 1.5px;
		background: oklch(0.55 0.01 260);
	}
	.t.q {
		margin-block-end: 8%;
	}
</style>
