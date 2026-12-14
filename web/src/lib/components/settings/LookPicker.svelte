<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import type { Palette } from '#lib/dx/palettes.ts';
	import { lookVars } from '#lib/dx/theme.svelte.ts';

	/**
	 * Looks to pick from, each as a live little CRAM in its palette (the field, the top bar with Review, the nav with
	 * the current row, the map's units, mastered ones in the accent and a fading one in the sweep's middle) over its
	 * name and a line about it; the chosen one is ringed and ticked. A radio group: arrows move the choice. `small`
	 * fits a course's settings.
	 */
	export type Look = { id: string; palette: Palette; name: string; about: string };
	let { looks, value, label, small = false, onpick }: { looks: Look[]; value: string; label: string; small?: boolean; onpick: (id: string) => void } = $props();

	function key(e: KeyboardEvent, i: number) {
		const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
		if (!d) return;
		e.preventDefault();
		const next = looks[(i + d + looks.length) % looks.length];
		onpick(next.id);
		(e.currentTarget as HTMLElement).closest('[role=radiogroup]')?.querySelector<HTMLElement>(`[data-id="${next.id}"]`)?.focus();
	}
</script>

<div class="looks" class:small role="radiogroup" aria-label={label}>
	{#each looks as l, i (l.id)}
		{@const on = value === l.id}
		{@const p = l.palette}
		<button
			type="button"
			class="look"
			class:on
			role="radio"
			aria-checked={on}
			aria-label={`${l.name}: ${l.about}`}
			data-id={l.id}
			tabindex={on || (!looks.some((x) => x.id === value) && i === 0) ? 0 : -1}
			onclick={() => onpick(l.id)}
			onkeydown={(e) => key(e, i)}
		>
			<span class="dx preview" style={lookVars(p)} aria-hidden="true">
				<span class="field"><DitherFill ramp="up" colors={[p.a1, p.a2, p.a3]} cell={3} fill={0.5} opacity={0.45} /></span>
				<span class="top">
					<span class="word">CRAM<i class="dot"></i></span>
					<i class="ln"></i>
					<span class="grow"></span>
					<span class="pill"><DitherFill ramp="right" colors={[p.a1, p.a2, p.a3]} cell={2} /><b>Review</b></span>
				</span>
				<span class="nav">
					<i class="row now"></i><i class="row"></i><i class="row"></i><i class="row"></i><i class="row"></i>
				</span>
				<span class="main">
					{#each [0, 1, 2, 3, 4, 5] as n (n)}
						<i class="node" class:mastered={n < 2} class:fading={n === 2}></i>
					{/each}
				</span>
			</span>
			<span class="label">
				<span class="text">
					<span class="name">{l.name}</span>
					<span class="about">{l.about}</span>
				</span>
				<span class="tick" aria-hidden="true">{#if on}<Check />{/if}</span>
			</span>
		</button>
	{/each}
</div>

<style>
	.looks {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
		gap: 16px;
	}
	.looks.small {
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 190px), 1fr));
		gap: 12px;
	}
	.look {
		display: grid;
		gap: 10px;
		padding: 8px;
		border: 1px solid var(--dx-line);
		border-radius: 0;
		background: var(--dx-pane);
		color: inherit;
		text-align: start;
		cursor: pointer;
		transition: border-color 140ms var(--dx-ease);
	}
	.look:hover {
		border-color: var(--dx-line-3);
	}
	.look.on {
		border-color: var(--dx-accent);
		box-shadow: 0 0 0 1px var(--dx-accent);
	}
	/* a little CRAM in the look's palette: lab.css works its neutrals out from --dx-h and --dx-c on this .dx */
	.preview {
		position: relative;
		display: grid;
		grid-template-columns: 30% 1fr;
		grid-template-rows: 28px 1fr;
		gap: 4px;
		block-size: 168px;
		padding: 4px;
		overflow: hidden;
		background: var(--dx-ground);
		border: 1px solid var(--dx-line);
	}
	.small .preview {
		grid-template-rows: 22px 1fr;
		block-size: 116px;
	}
	.field {
		position: absolute;
		inset: 0;
	}
	.top,
	.nav,
	.main {
		position: relative;
		background: var(--dx-pane);
		border: 1px solid var(--dx-line);
	}
	.top {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 0 3px 0 8px;
	}
	.word {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		font: 700 11px / 1 var(--dx-word);
		letter-spacing: 0.02em;
		color: var(--dx-ink);
	}
	.dot {
		inline-size: 4px;
		block-size: 4px;
		background: var(--dx-accent);
	}
	.ln,
	.row {
		display: block;
		block-size: 4px;
		background: var(--dx-line-2);
	}
	.ln {
		inline-size: 30%;
	}
	.pill {
		position: relative;
		display: inline-grid;
		place-items: center;
		block-size: 18px;
		padding: 0 10px;
		overflow: hidden;
		background: var(--dx-ink);
	}
	.small .pill {
		block-size: 14px;
		padding: 0 7px;
	}
	.pill b {
		position: relative;
		font: 600 9px / 1 var(--dx-sans);
		color: var(--dx-ground);
	}
	.small .pill b {
		font-size: 8px;
	}
	.nav {
		display: grid;
		align-content: start;
		gap: 9px;
		padding: 9px 7px;
	}
	.small .nav {
		gap: 6px;
		padding: 7px 5px;
	}
	.row.now {
		block-size: 12px;
		background: color-mix(in oklch, var(--dx-accent) 30%, transparent);
	}
	.small .row.now {
		block-size: 9px;
	}
	.main {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		align-content: center;
		gap: 18px 12px;
		padding: 14px;
	}
	.small .main {
		gap: 10px 8px;
		padding: 8px;
	}
	.node {
		display: block;
		block-size: 20px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-2);
	}
	.small .node {
		block-size: 14px;
	}
	.node.mastered {
		background: color-mix(in oklch, var(--dx-accent) 35%, var(--dx-pane-2));
		border-color: var(--dx-accent);
	}
	.node.fading {
		border-color: var(--dx-a2);
	}
	.label {
		display: flex;
		align-items: start;
		gap: 10px;
		padding: 0 4px 4px;
	}
	.text {
		flex: 1;
		display: grid;
		gap: 2px;
		min-inline-size: 0;
	}
	.name {
		font-size: 15px;
		font-weight: 600;
		color: var(--dx-ink);
	}
	.small .name {
		font-size: 14px;
	}
	.about {
		font-size: 13px;
		line-height: 1.4;
		color: var(--dx-ink-3);
	}
	.small .about {
		font-size: 12px;
	}
	.tick {
		flex: none;
		display: grid;
		place-items: center;
		inline-size: 22px;
		block-size: 22px;
		border-radius: 50%;
		border: 1px solid var(--dx-line-3);
	}
	.on .tick {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
		color: var(--dx-ground);
	}
	.tick :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
</style>
