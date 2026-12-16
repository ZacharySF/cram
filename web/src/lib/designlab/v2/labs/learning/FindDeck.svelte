<script lang="ts">
	import Emblem from './Emblem.svelte';
	import Reveal from './Reveal.svelte';
	import Shell from './Shell.svelte';
	import Strip from './Strip.svelte';
	import { COMFORT, RECIPES } from './data.ts';

	/** Finder: tamu-etam's 3D coverflow of recipe cards (flick = one card, click the middle one to flip and tweak), comfort tiles, reveal. */
	let at = $state(0);
	let c = $state(2);
	let flipped = $state(false);
	let tweaks = $state<string[]>(['Level up after fixing']);
	let comfort = $state<string[]>([]);
	const TWEAKS = ['No flashcards', 'In-depth notes', 'Level up after fixing', 'No chat', 'Typed answers'];
	let lock = 0;
	const toggle = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
	const move = (d: number) => {
		c = Math.max(0, Math.min(RECIPES.length - 1, c + d));
		flipped = false;
	};
	function wheel(e: WheelEvent) {
		const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
		if (Math.abs(d) < 8 || performance.now() < lock) return;
		lock = performance.now() + 650;
		move(Math.sign(d));
	}
</script>

<Shell screens={['Recipe', 'Comfort', 'Your style']} bind:at title={['How do you like to study?', 'Anything that helps?', ''][at]} sub={['Flick through. Click the middle card to tweak it.', 'Tap any. Skip if none.', ''][at]} next={['Pick this', 'See my style', 'Start over'][at]} onnext={() => (at = (at + 1) % 3)}>
	{#if at === 0}
		<div class="deck" onwheel={wheel}>
			{#each RECIPES as r, i (r.id)}
				{@const d = i - c}
				<div class="card" class:mid={d === 0} class:flip={d === 0 && flipped} style:--d={d} style:--ad={Math.abs(d)} style:z-index={10 - Math.abs(d)}>
					<button type="button" class="face front" onclick={() => (d === 0 ? (flipped = true) : move(d))}>
						<Emblem size={44} glyph={r.name[0]} />
						<b>{r.name}</b>
						<i>{r.tag}</i>
						<Strip steps={r.steps} small />
					</button>
					<div class="face back">
						<b class="sm">Tweak it</b>
						{#each TWEAKS as t (t)}
							<button type="button" class="tw" class:on={tweaks.includes(t)} aria-pressed={tweaks.includes(t)} onclick={() => (tweaks = toggle(tweaks, t))}>{tweaks.includes(t) ? '■' : '□'} {t}</button>
						{/each}
						<button type="button" class="tw done" onclick={() => (flipped = false)}>Done</button>
					</div>
				</div>
			{/each}
		</div>
	{:else if at === 1}
		<div class="tiles">
			{#each COMFORT as t, i (t)}
				<button type="button" class="tile" class:on={comfort.includes(t)} onclick={() => (comfort = toggle(comfort, t))}>
					<span class="ico">{['((·))', 'A+', '10m', '~', 'abc'][i]}</span>{t}
				</button>
			{/each}
		</div>
	{:else}
		<Reveal id={RECIPES[c].id} rules={[...tweaks, ...comfort]} />
	{/if}
</Shell>

<style>
	.deck {
		position: relative;
		inline-size: 100%;
		block-size: 100%;
		perspective: 1800px;
		display: grid;
		place-items: center;
	}
	.card {
		position: absolute;
		inline-size: 300px;
		block-size: 380px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--dx-ink);
		cursor: pointer;
		transform-style: preserve-3d;
		transform: translateX(calc(var(--d) * 250px)) rotateY(calc(var(--d) * -10deg)) translateZ(calc(var(--ad) * -60px)) scale(calc(1 - var(--ad) * 0.04));
		opacity: calc(1 - var(--ad) * 0.22);
		transition: transform 600ms var(--dx-ease), opacity 400ms;
	}
	.card.flip {
		transform: rotateY(180deg);
	}
	.face,
	.tw {
		font: inherit;
		color: inherit;
		cursor: pointer;
	}
	.face {
		position: absolute;
		inset: 0;
		display: grid;
		align-content: center;
		justify-items: center;
		gap: 14px;
		padding: 26px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-pane-solid);
		backface-visibility: hidden;
	}
	.mid .face {
		border-color: var(--dx-line-3);
	}
	.back {
		transform: rotateY(180deg);
		justify-items: stretch;
		gap: 8px;
	}
	b {
		font-family: var(--dx-pixel);
		font-size: 30px;
		font-weight: 400;
		text-align: center;
		line-height: 1.05;
	}
	b.sm {
		font-size: 22px;
		margin-block-end: 6px;
	}
	i {
		font-style: normal;
		font-family: var(--dx-mono);
		font-size: 13px;
		color: var(--dx-ink-3);
	}
	.tw {
		background: transparent;
		padding: 8px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		font-size: 14px;
		text-align: start;
	}
	.tw.on {
		border-color: var(--dx-accent);
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(5, 170px);
		gap: 14px;
		perspective: 900px;
	}
	.tile {
		display: grid;
		justify-items: center;
		gap: 14px;
		padding: 30px 12px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-pane);
		color: var(--dx-ink);
		font: 500 15px var(--dx-sans);
		cursor: pointer;
		transition: transform 300ms var(--dx-ease), border-color 200ms;
	}
	.tile:hover {
		transform: translateY(-6px) rotateX(5deg) rotateY(-4deg);
	}
	.tile.on {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 14%, var(--dx-pane));
	}
	.ico {
		font-family: var(--dx-pixel);
		font-size: 28px;
		color: var(--dx-accent-ink);
	}
</style>
