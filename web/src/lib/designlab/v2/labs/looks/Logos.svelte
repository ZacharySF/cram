<script lang="ts" module>
	export type LogoTreatment = 'ship' | 'sweep' | 'accent' | 'ink' | 'tile';
</script>

<script lang="ts">
	import { hueOf } from '#lib/dx/palettes.ts';
	import Mark, { type MarkColours } from './Mark.svelte';
	import { THEMES, themeStyle, type LabTheme } from './themes.svelte.ts';

	/** One way of colouring the CRAM mark, shown in three themes side by side: the header, large, and as a tab icon. */
	let { treatment }: { treatment: LogoTreatment } = $props();

	const INK = 'oklch(0.95 0.008 255)';
	const pale = (c: string) => `oklch(0.93 0.06 ${hueOf(c)})`;

	function colours(t: LabTheme): { variant: 'mark' | 'tile'; c: MarkColours } {
		const p = t.p;
		switch (treatment) {
			case 'ship':
				return { variant: 'mark', c: { stops: ['oklch(0.72 0.15 32)', 'oklch(0.83 0.11 68)', 'oklch(0.78 0.09 228)'], dot: INK } };
			case 'sweep':
				return { variant: 'mark', c: { stops: [p.a1, p.a2, p.a3], dot: INK } };
			case 'accent':
				return { variant: 'mark', c: { stops: [p.accent, p.accent, t.chat], dot: t.chat } };
			case 'ink':
				return { variant: 'mark', c: { stops: [INK, INK, p.accent], dot: p.accent } };
			case 'tile':
				return { variant: 'tile', c: { tile: p.accent, stops: [INK, pale(p.a2), pale(p.a3)], dot: INK } };
		}
	}
</script>

<div class="logos">
	{#each THEMES as t (t.id)}
		{@const m = colours(t)}
		<div class="dx col" style={themeStyle(t)}>
			<div class="bar">
				<Mark size={20} colours={m.c} variant={m.variant} /><span class="word">CRAM</span>
			</div>
			<div class="big"><Mark size={76} colours={m.c} variant={m.variant} /></div>
			<div class="tab dx-mono"><Mark size={14} colours={m.c} variant={m.variant} />MATH 151 · CRAM</div>
			<p class="dx-label">{t.name}</p>
		</div>
	{/each}
</div>

<style>
	.logos {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 1px;
		block-size: 100%;
		background: var(--dx-line);
	}
	.col {
		display: grid;
		grid-template-rows: auto 1fr auto auto;
		gap: 8px;
		padding: 12px;
		background: var(--dx-ground);
		color: var(--dx-ink);
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 6px;
		padding-block-end: 8px;
		border-block-end: 1px solid var(--dx-line);
	}
	.word {
		font-family: var(--dx-word);
		font-weight: 700;
		font-size: 15px;
	}
	.big {
		display: grid;
		place-items: center;
	}
	.tab {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 5px 8px;
		font-size: 10px;
		color: var(--dx-ink-2);
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-line);
		border-radius: var(--dx-r) var(--dx-r) 0 0;
		white-space: nowrap;
		overflow: hidden;
	}
	.dx-label {
		text-align: center;
	}
</style>
