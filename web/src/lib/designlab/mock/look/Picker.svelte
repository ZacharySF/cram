<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import { ALL_PALETTES, palVars } from './palettes.ts';

	/** q44 B: Settings → Look, a big live preview per palette (today's three plus Moss and Plum). Dusk is chosen. */
	const chosen = 'dusk';
</script>

<PkFrame>
	<div class="page">
		<header class="head">
			<span class="pk-word">cram<span class="bang">!</span></span>
			<span class="grow"></span>
			<PkButton variant="secondary">Done</PkButton>
		</header>
		<div class="intro">
			<h1 class="pk-title">Pick a look</h1>
			<p class="pk-soft">Each one recolours the whole app. You can change it any time.</p>
		</div>
		<div class="grid">
			{#each ALL_PALETTES as p (p.id)}
				<article class="card" class:on={p.id === chosen}>
					<div class="dx preview" style={palVars(p)}>
						<div class="field"><DitherFill ramp="up" colors={[p.a1, p.a2, p.a3]} cell={3} fill={0.5} opacity={0.45} /></div>
						<div class="mtop"><span class="w">cram<span style="color: {p.accent}">!</span></span><i class="ln" style="inline-size: 60px"></i><span class="grow"></span><span class="pill"><DitherFill ramp="right" colors={[p.a1, p.a2, p.a3]} cell={2} /><b>Review</b></span></div>
						<div class="mnav">
							<i class="row on"></i><i class="row"></i><i class="row"></i><i class="row"></i><i class="row"></i>
						</div>
						<div class="mmain">
							{#each [0, 1, 2, 3, 4, 5] as n (n)}
								<span class="node" class:m={n < 2} class:d={n === 2}></span>
							{/each}
						</div>
					</div>
					<div class="label">
						<div>
							<span class="pk-h3">{p.name}</span>
							{#if p.id === 'moss' || p.id === 'plum'}<span class="pk-chip">New</span>{/if}
							<p class="pk-faint">{p.about}</p>
						</div>
						<span class="radio" class:on={p.id === chosen}>{#if p.id === chosen}<Check />{/if}</span>
					</div>
				</article>
			{/each}
		</div>
	</div>
</PkFrame>

<style>
	.page {
		block-size: 100%;
		display: grid;
		align-content: start;
		gap: 28px;
		padding: 24px 64px;
	}
	.head {
		display: flex;
		align-items: center;
	}
	.grow {
		flex: 1;
	}
	.intro p {
		margin: 6px 0 0;
	}
	.grid {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 24px;
	}
	.card {
		inline-size: 408px;
		display: grid;
		gap: 12px;
		padding: 10px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane);
	}
	.card.on {
		border-color: var(--dx-accent);
		box-shadow: 0 0 0 1px var(--dx-accent);
	}
	.preview {
		position: relative;
		block-size: 216px;
		display: grid;
		grid-template-columns: 84px 1fr;
		grid-template-rows: 30px 1fr;
		gap: 4px;
		padding: 4px;
		overflow: hidden;
		background: var(--dx-ground);
		border: 1px solid var(--dx-line);
	}
	.field {
		position: absolute;
		inset: 0;
	}
	.mtop,
	.mnav,
	.mmain {
		position: relative;
		background: var(--dx-pane);
		border: 1px solid var(--dx-line);
	}
	.mtop {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 0 4px 0 8px;
	}
	.w {
		font: 600 13px / 1 'Fredoka Variable', sans-serif;
		color: var(--dx-ink);
	}
	.ln,
	.row {
		display: block;
		block-size: 5px;
		border-radius: 3px;
		background: var(--dx-line-2);
	}
	.pill {
		position: relative;
		display: inline-grid;
		place-items: center;
		block-size: 20px;
		padding: 0 12px;
		border-radius: 999px;
		overflow: hidden;
		background: var(--dx-ink);
	}
	.pill b {
		position: relative;
		font: 600 10px / 1 var(--pk-ui);
		color: var(--dx-ground);
	}
	.mnav {
		display: grid;
		align-content: start;
		gap: 10px;
		padding: 10px 8px;
	}
	.row.on {
		block-size: 14px;
		border-radius: 999px;
		background: color-mix(in oklch, var(--dx-accent) 30%, transparent);
	}
	.mmain {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		align-content: center;
		gap: 22px 16px;
		padding: 18px;
	}
	.node {
		block-size: 24px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-2);
	}
	.node.m {
		background: color-mix(in oklch, var(--dx-accent) 35%, var(--dx-pane-2));
		border-color: var(--dx-accent);
	}
	.node.d {
		border-color: var(--dx-a2);
	}
	.label {
		display: flex;
		align-items: start;
		gap: 12px;
		padding: 2px 6px 6px;
	}
	.label div {
		flex: 1;
	}
	.label p {
		margin: 4px 0 0;
		font-size: 13.5px;
	}
	.label .pk-chip {
		margin-inline-start: 8px;
		font-size: 12px;
	}
	.radio {
		display: grid;
		place-items: center;
		inline-size: 24px;
		block-size: 24px;
		border-radius: 50%;
		border: 1px solid var(--dx-line-3);
	}
	.radio.on {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
		color: var(--dx-ground);
	}
	.radio :global(svg) {
		inline-size: 15px;
	}
</style>
