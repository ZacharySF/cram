<script lang="ts">
	import type { MockSource } from './data.ts';

	/**
	 * A source's first look, drawn: a slide, a phone photo of a notes page, a website, or a document page. Fills its
	 * positioned parent on a sunk well; `small` drops the inner text for row icons.
	 */
	let { s, small = false }: { s: MockSource; small?: boolean } = $props();
	const TITLE: Record<string, string> = { s1: 'Lecture 7 · The chain rule', s4: 'MATH 251 · Syllabus', s5: '14.5  The Chain Rule' };
</script>

<div class="thumb {s.look}" class:small>
	{#if s.look === 'slide'}
		<div class="slide">
			{#if !small}
				<span class="t">{TITLE[s.id]}</span>
				<svg viewBox="0 0 120 60" aria-hidden="true">
					<g class="tree">
						<line x1="60" y1="8" x2="30" y2="30" /><line x1="60" y1="8" x2="90" y2="30" />
						<line x1="30" y1="30" x2="30" y2="52" /><line x1="90" y1="30" x2="90" y2="52" />
					</g>
					<g class="nodes">
						<circle cx="60" cy="8" r="5" /><circle cx="30" cy="30" r="5" /><circle cx="90" cy="30" r="5" /><circle cx="30" cy="52" r="5" /><circle cx="90" cy="52" r="5" />
					</g>
				</svg>
				<span class="n">7 / 24</span>
			{/if}
		</div>
	{:else if s.look === 'photo'}
		<div class="paper">
			{#if !small}
				<svg viewBox="0 0 160 120" preserveAspectRatio="none" aria-hidden="true">
					{#each [18, 30, 42, 54, 66, 78, 90, 102] as y (y)}<line class="rule" x1="0" x2="160" y1={y} y2={y} />{/each}
					<path class="ink" d="M14 16 c6 -6 10 4 16 -2 s8 -4 12 0 M48 15 c4 -3 9 3 14 -1 c5 -2 8 2 12 0" />
					<path class="ink" d="M14 28 c8 -4 14 2 22 -1 s12 -3 18 1 c6 2 10 -2 16 0 s10 2 16 -1" />
					<path class="ink" d="M14 40 c6 -3 12 2 18 0 s10 -3 16 0 M60 39 c8 -3 16 2 24 -1" />
					<path class="ink strong" d="M30 66 l14 -12 l14 12 M44 54 l0 -10 M30 66 l0 12 M58 66 l0 12" />
					<path class="ink" d="M76 62 c6 -4 12 2 18 -1 s10 -2 16 1 c4 2 8 -1 12 0 M76 76 c6 -3 14 2 20 0 s8 -2 12 0" />
					<path class="ink" d="M14 100 c8 -4 16 2 24 -1 s14 -3 20 1 c6 2 12 -2 18 0" />
				</svg>
			{/if}
		</div>
	{:else if s.look === 'site'}
		<div class="site">
			<span class="bar"><i></i><i></i><i></i>{#if !small}<span class="url">khanacademy.org</span>{/if}</span>
			{#if !small}
				<span class="h">Multivariable chain rule</span>
				<span class="lines"><i style:width="92%"></i><i style:width="80%"></i><i style:width="86%"></i></span>
				<span class="video"><span class="play"></span></span>
			{/if}
		</div>
	{:else}
		<div class="page">
			{#if !small}
				<span class="h">{TITLE[s.id]}</span>
				<span class="lines">
					{#each [96, 88, 93, 70, 0, 90, 84, 95, 62] as w, i (i)}<i style:width={`${w}%`}></i>{/each}
				</span>
			{/if}
		</div>
	{/if}
</div>

<style>
	.thumb {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		overflow: hidden;
		background: var(--dx-sunk);
	}
	/* a dark lecture slide, 16:9 */
	.slide {
		position: relative;
		block-size: 76%;
		aspect-ratio: 16 / 9;
		display: grid;
		grid-template-rows: auto 1fr;
		gap: 6%;
		padding: 7% 8%;
		background: oklch(0.27 0.03 255);
		box-shadow: 0 8px 20px -8px oklch(0 0 0 / 0.7);
	}
	.slide .t {
		color: oklch(0.93 0.01 255);
		font: 600 12px / 1.2 var(--pk-ui, system-ui);
	}
	.slide svg {
		block-size: 100%;
		inline-size: 100%;
	}
	.tree line {
		stroke: oklch(0.75 0.03 255);
		stroke-width: 1.4;
	}
	.nodes circle {
		fill: oklch(0.27 0.03 255);
		stroke: var(--dx-accent);
		stroke-width: 1.6;
	}
	.slide .n {
		position: absolute;
		inset-block-end: 6px;
		inset-inline-end: 8px;
		color: oklch(0.7 0.02 255);
		font: 500 9px / 1 var(--pk-ui, system-ui);
	}
	/* a phone photo of a lined notes page, slightly turned */
	.paper {
		block-size: 74%;
		aspect-ratio: 4 / 3;
		background: oklch(0.86 0.025 85);
		transform: rotate(-3deg);
		box-shadow: 0 10px 22px -8px oklch(0 0 0 / 0.75);
	}
	.paper svg {
		display: block;
		inline-size: 100%;
		block-size: 100%;
	}
	.rule {
		stroke: oklch(0.7 0.05 240 / 0.45);
		stroke-width: 0.6;
	}
	.ink {
		fill: none;
		stroke: oklch(0.38 0.1 262);
		stroke-width: 1.3;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.ink.strong {
		stroke-width: 1.7;
	}
	/* a website in a small browser frame */
	.site {
		block-size: 80%;
		aspect-ratio: 4 / 3;
		display: grid;
		grid-template-rows: auto auto auto 1fr;
		gap: 7px;
		padding-block-end: 10px;
		background: var(--dx-pane-solid, var(--dx-pane));
		border: 1px solid var(--dx-line-2);
		box-shadow: 0 8px 20px -8px oklch(0 0 0 / 0.7);
	}
	.site .bar {
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 6px 8px;
		border-block-end: 1px solid var(--dx-line);
	}
	.site .bar i {
		inline-size: 6px;
		block-size: 6px;
		border-radius: 999px;
		background: var(--dx-line-3);
	}
	.site .url {
		margin-inline-start: 8px;
		padding: 1px 8px;
		border-radius: 999px;
		background: var(--dx-sunk);
		color: var(--dx-ink-3);
		font: 500 9.5px / 1.4 var(--pk-ui, system-ui);
	}
	.site .h {
		padding-inline: 12px;
		color: var(--dx-ink);
		font: 600 12px / 1.2 var(--pk-ui, system-ui);
	}
	.site .lines,
	.page .lines {
		display: grid;
		gap: 5px;
		padding-inline: 12px;
	}
	.site .lines i {
		display: block;
		block-size: 3px;
		border-radius: 2px;
		background: var(--dx-line-2);
	}
	.site .video {
		display: grid;
		place-items: center;
		margin-inline: 12px;
		background: color-mix(in oklch, var(--dx-a3) 28%, var(--dx-sunk));
	}
	.site .play {
		inline-size: 0;
		block-size: 0;
		border-block: 6px solid transparent;
		border-inline-start: 10px solid var(--dx-ink);
	}
	/* a document page */
	.page {
		block-size: 88%;
		aspect-ratio: 8.5 / 11;
		display: grid;
		align-content: start;
		gap: 10px;
		padding: 12% 10%;
		background: oklch(0.88 0.008 90);
		box-shadow: 0 10px 22px -8px oklch(0 0 0 / 0.75);
	}
	.page .h {
		color: oklch(0.25 0.01 90);
		font: 700 10.5px / 1.2 var(--pk-ui, system-ui);
	}
	.page .lines {
		padding: 0;
		gap: 5px;
	}
	.page .lines i {
		display: block;
		block-size: 3px;
		border-radius: 2px;
		background: oklch(0.62 0.01 90);
	}
	/* row icon size */
	.small .slide {
		block-size: 62%;
		padding: 0;
	}
	.small .paper,
	.small .site {
		block-size: 74%;
	}
	.small .site {
		padding: 0;
		gap: 0;
	}
	.small .site .bar {
		padding: 3px 4px;
		gap: 2px;
	}
	.small .site .bar i {
		inline-size: 3px;
		block-size: 3px;
	}
	.small .page {
		block-size: 84%;
		padding: 0;
	}
</style>
