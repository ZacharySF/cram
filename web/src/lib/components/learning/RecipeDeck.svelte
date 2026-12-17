<script lang="ts">
	import { untrack } from 'svelte';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import RotateCw from '@lucide/svelte/icons/rotate-cw';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import Emblem from './Emblem.svelte';
	import RecipeStrip from './RecipeStrip.svelte';
	import { COMFORT_MARK, TWEAKS, deckMove, toggle } from '#lib/learning.ts';
	import type { Comfort, LearningCatalog, LearningPatch, LearningProfile, RecipeId, Tweaks } from '#lib/api/bindings.ts';

	/**
	 * Finding a recipe: a deck of the eight (flick, wheel or arrow keys move one card; the middle card flips to its
	 * tweaks), then the comfort tiles, then the recipe revealed with its steps lighting up. Starts on the learner's
	 * recipe, tweaks and comfort; `onsave` gets them as one patch (rules are left alone).
	 */
	let {
		catalog,
		profile,
		busy = false,
		onsave
	}: { catalog: LearningCatalog; profile: LearningProfile | null; busy?: boolean; onsave: (p: LearningPatch) => void } = $props();

	const SCREENS = ['Recipe', 'Comfort', 'Yours'];
	const recipes = $derived(catalog.recipes);
	// the deck starts where the learner is (the default recipe for someone new); later changes are theirs
	const first = untrack(() => ({ recipes: catalog.recipes, profile }));
	let at = $state(0);
	let c = $state(Math.max(0, first.recipes.findIndex((r) => r.id === (first.profile?.recipe ?? 'show'))));
	let flipped = $state(false);
	let picked = $state<Partial<Record<RecipeId, Tweaks>>>(first.profile ? { [first.profile.recipe]: { ...first.profile.tweaks } } : {});
	let comfort = $state<Comfort[]>(first.profile ? [...first.profile.comfort] : []);
	const recipe = $derived(recipes[c]);
	const tweaksOf = (id: RecipeId): Tweaks => picked[id] ?? recipes.find((r) => r.id === id)!.tweaks;
	const tweaks = $derived(tweaksOf(recipe.id));

	function move(d: number) {
		c = deckMove(c, d, recipes.length);
		flipped = false;
	}
	let lock = 0;
	function wheel(e: WheelEvent) {
		const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
		if (Math.abs(d) < 8 || performance.now() < lock) return;
		e.preventDefault();
		lock = performance.now() + 650;
		move(Math.sign(d));
	}
	function key(e: KeyboardEvent) {
		if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
			e.preventDefault();
			move(e.key === 'ArrowLeft' ? -1 : 1);
		}
	}
	let x0: number | null = null;
	function flip(k: keyof Tweaks) {
		picked[recipe.id] = { ...tweaks, [k]: !tweaks[k] };
	}

	// the reveal lights the steps one by one (all at once with motion reduced)
	let lit = $state(0);
	$effect(() => {
		if (at !== 2) return;
		const n = recipe.steps.length;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return void (lit = n);
		lit = 0;
		const t = setInterval(() => (lit < n ? lit++ : clearInterval(t)), 380);
		return () => clearInterval(t);
	});
	const chosen = $derived([
		...TWEAKS.filter((t) => tweaks[t.key] !== recipe.tweaks[t.key]).map((t) => `${tweaks[t.key] ? '+' : '−'} ${t.label}`),
		...comfort.map((x) => catalog.comfort.find((d) => d.id === x)?.name ?? x)
	]);

	function next() {
		if (at < 2) at++;
		else onsave({ recipe: recipe.id, tweaks, comfort });
	}
</script>

<div class="deck-shell">
	<div class="band" aria-hidden="true"><DitherFill ramp="up" from={0} to={0.45} cell={4} opacity={0.35} /></div>

	<div class="stage">
		{#if at === 0}
			<div
				class="deck"
				role="listbox"
				tabindex="0"
				aria-label="Study recipes: arrow keys move, the middle card flips to its tweaks"
				aria-activedescendant={`recipe-${recipe.id}`}
				onwheel={wheel}
				onkeydown={key}
				onpointerdown={(e) => (x0 = e.clientX)}
				onpointerup={(e) => {
					if (x0 !== null && Math.abs(e.clientX - x0) > 40) move(e.clientX < x0 ? 1 : -1);
					x0 = null;
				}}
			>
				{#each recipes as r, i (r.id)}
					{@const d = i - c}
					<div id={`recipe-${r.id}`} role="option" aria-selected={d === 0} class="card" class:mid={d === 0} class:flip={d === 0 && flipped} style:--d={d} style:--ad={Math.abs(d)} style:z-index={20 - Math.abs(d)} inert={Math.abs(d) > 1}>
						<button type="button" class="face front" tabindex={d === 0 ? 0 : -1} aria-label={d === 0 ? `${r.name}: flip to tweak` : r.name} onclick={() => (d === 0 ? (flipped = true) : move(d))}>
							<span class="top" aria-hidden="true"><DitherFill ramp="up" from={0} to={d === 0 ? 0.6 : 0.3} cell={3} /></span>
							<Emblem size={46} glyph={r.name[0]} />
							<b class="name">{r.name}</b>
							<i class="tag">{r.tag}</i>
							<RecipeStrip steps={r.steps} small />
							{#if d === 0}<span class="hint"><RotateCw size={12} aria-hidden="true" /> tweak</span>{/if}
						</button>
						<div class="face back">
							{#if d === 0}
								<b class="sm">Tweak</b>
								{#each TWEAKS as t (t.key)}
									{@const on = tweaksOf(r.id)[t.key]}
									<button type="button" class="tw dx-dith" aria-pressed={on} onclick={() => flip(t.key)}><span class="box" aria-hidden="true">{on ? '■' : '□'}</span>{t.label}</button>
								{/each}
								<p class="note">{r.note}</p>
								<button type="button" class="tw done" onclick={() => (flipped = false)}>Done</button>
							{/if}
						</div>
					</div>
				{/each}
			</div>
		{:else if at === 1}
			<div class="tiles" role="group" aria-label="Comfort">
				{#each catalog.comfort as t (t.id)}
					{@const on = comfort.includes(t.id)}
					<button type="button" class="tile" class:on aria-pressed={on} onclick={() => (comfort = toggle(comfort, t.id))}>
						{#if on}<span class="fill" aria-hidden="true"><DitherFill ramp="up" from={0} to={0.5} cell={3} /></span>{/if}
						<span class="mark">{COMFORT_MARK[t.id]}</span>
						<span class="tname">{t.name}</span>
					</button>
				{/each}
			</div>
		{:else}
			<div class="reveal">
				<span class="dx-label">Your recipe</span>
				<div class="big"><Emblem size={56} glyph={recipe.name[0]} /><h3>{recipe.name}</h3></div>
				<RecipeStrip steps={recipe.steps} {lit} />
				{#if chosen.length}<ul class="chosen">{#each chosen as x (x)}<li>{x}</li>{/each}</ul>{/if}
			</div>
		{/if}
	</div>

	<footer>
		<button type="button" class="prev dx-icon" disabled={at === 0} onclick={() => (at = Math.max(0, at - 1))} aria-label="Back"><ArrowLeft size={16} aria-hidden="true" /></button>
		<ol class="pager">
			{#each SCREENS as s, i (s)}
				<li class:on={i === at} aria-current={i === at ? 'step' : undefined}>{String(i + 1).padStart(2, '0')}{#if i === at}&nbsp;{s}{/if}</li>
			{/each}
		</ol>
		<Button variant="primary" {busy} onclick={next}>{['Pick this', 'Next', 'Save'][at]}</Button>
	</footer>
</div>

<style>
	.deck-shell {
		position: relative;
		display: grid;
		grid-template-rows: 1fr auto;
		gap: 14px;
		block-size: 500px;
		padding: 18px 20px 16px;
		border: 1px solid var(--dx-line-3);
		background: var(--dx-ground);
		overflow: hidden;
	}
	.band {
		position: absolute;
		inset: 0 0 auto;
		block-size: 90px;
		pointer-events: none;
		mask-image: linear-gradient(black, transparent);
	}
	.stage {
		position: relative;
		display: grid;
		place-items: center;
		min-block-size: 0;
	}
	.deck {
		position: relative;
		inline-size: 100%;
		block-size: 100%;
		display: grid;
		place-items: center;
		perspective: 1800px;
		outline: none;
		touch-action: pan-y;
	}
	.deck:focus-visible .mid .face {
		outline: 1px solid var(--dx-accent-ink);
		outline-offset: 3px;
	}
	.card {
		position: absolute;
		inline-size: 270px;
		block-size: 350px;
		transform-style: preserve-3d;
		transform: translateX(calc(var(--d) * 230px)) rotateY(calc(var(--d) * -10deg)) translateZ(calc(var(--ad) * -60px)) scale(calc(1 - var(--ad) * 0.04));
		opacity: calc(1 - var(--ad) * 0.24);
		transition: transform 600ms var(--dx-ease), opacity 400ms;
	}
	.card.flip {
		transform: rotateY(180deg);
	}
	.face {
		position: absolute;
		inset: 0;
		display: grid;
		align-content: center;
		justify-items: center;
		gap: 12px;
		padding: 24px 20px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-pane-solid);
		color: var(--dx-ink);
		font: inherit;
		backface-visibility: hidden;
		overflow: hidden;
		cursor: pointer;
	}
	.mid .face {
		border: 2px solid var(--dx-accent);
	}
	.top {
		position: absolute;
		inset: 0 0 auto;
		block-size: 70px;
		pointer-events: none;
	}
	.name {
		font: 400 28px / 1.05 var(--dx-pixel);
		text-align: center;
	}
	.tag {
		font: normal 12px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.hint {
		position: absolute;
		inset: auto 0 10px;
		display: inline-flex;
		justify-content: center;
		align-items: center;
		gap: 5px;
		font: 11px var(--dx-mono);
		color: var(--dx-accent-ink);
	}
	.back {
		transform: rotateY(180deg);
		justify-items: stretch;
		gap: 8px;
		cursor: default;
	}
	.sm {
		font: 400 22px var(--dx-pixel);
		margin-block-end: 4px;
	}
	.tw {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 9px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		background: transparent;
		color: var(--dx-ink);
		font: 14px var(--dx-sans);
		text-align: start;
		cursor: pointer;
	}
	.tw[aria-pressed='true'] {
		border-color: var(--dx-accent);
	}
	.box {
		color: var(--dx-accent-ink);
		font-family: var(--dx-mono);
	}
	.done {
		justify-content: center;
		border-color: var(--dx-ink);
		font-family: var(--dx-mono);
		font-size: 12px;
	}
	.note {
		margin: 2px 0;
		font-size: 12.5px;
		color: var(--dx-ink-3);
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(4, 150px);
		gap: 12px;
		perspective: 900px;
	}
	.tile {
		position: relative;
		display: grid;
		justify-items: center;
		gap: 12px;
		padding: 26px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-pane);
		color: var(--dx-ink);
		font: 500 14px var(--dx-sans);
		overflow: hidden;
		cursor: pointer;
		transition: transform 300ms var(--dx-ease), border-color 200ms;
	}
	.tile:hover {
		transform: translateY(-4px) rotateX(5deg) rotateY(-4deg);
	}
	.tile.on {
		border: 2px solid var(--dx-accent);
	}
	.fill {
		position: absolute;
		inset: auto 0 0;
		block-size: 16%;
		pointer-events: none;
	}
	.mark {
		position: relative;
		font: 26px var(--dx-pixel);
		color: var(--dx-accent-ink);
	}
	.tname {
		position: relative;
	}
	.reveal {
		display: grid;
		justify-items: center;
		gap: 16px;
		text-align: center;
	}
	.big {
		display: flex;
		align-items: center;
		gap: 16px;
	}
	h3 {
		margin: 0;
		font: 400 58px / 1 var(--dx-pixel);
		color: var(--dx-accent-ink);
	}
	.chosen {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.chosen li {
		padding: 4px 9px;
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r-sm);
		font: 12px var(--dx-mono);
		color: var(--dx-ink-2);
	}
	footer {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 14px;
		font: 12px var(--dx-mono);
	}
	.pager {
		display: flex;
		gap: 4px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.pager li {
		padding: 6px 10px;
		border: 1px solid var(--dx-line);
		border-radius: var(--dx-r);
		color: var(--dx-ink-3);
	}
	.pager li.on {
		border-color: var(--dx-accent);
		color: var(--dx-ink);
	}
	@media (max-width: 720px) {
		.tiles {
			grid-template-columns: repeat(2, 1fr);
		}
		.deck-shell {
			block-size: 560px;
		}
	}
</style>
