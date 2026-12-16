<script lang="ts">
	import Reveal from './Reveal.svelte';
	import Shell from './Shell.svelte';
	import { CAT } from './data.ts';

	/** Finder: swipe rule cards yes or no; an ASCII cat reacts; the kept rules become your list. */
	const CARDS = ['Always show a picture first', 'Define every term the first time', 'No emojis', 'Blunt feedback, no flattery', 'Use C++17', 'Real-world example first', 'One question at a time', 'Show the skill map after each level'];
	let at = $state(0);
	let i = $state(0);
	let kept = $state<string[]>([]);
	let mood = $state<'yes' | 'no' | 'think'>('think');
	let fly = $state('');
	function swipe(yes: boolean) {
		if (i >= CARDS.length) return;
		mood = yes ? 'yes' : 'no';
		fly = yes ? 'r' : 'l';
		if (yes) kept = [...kept, CARDS[i]];
		setTimeout(() => {
			fly = '';
			i += 1;
		}, 260);
	}
	const reset = () => ((at = 0), (i = 0), (kept = []), (mood = 'think'));
</script>

<Shell screens={['Rules', 'Your style']} bind:at title={at ? '' : 'Yes or no?'} sub={at ? '' : `${Math.min(i + 1, CARDS.length)} of ${CARDS.length}`} next={at ? 'Start over' : i >= CARDS.length ? 'Done' : 'Skip the rest'} onnext={() => (at ? reset() : (at = 1))}>
	{#if at === 0}
		<div class="play">
			<button type="button" class="no" onclick={() => swipe(false)}>← No</button>
			<div class="stack">
				{#each CARDS.slice(i, i + 3).reverse() as c, k (c)}
					{@const top = k === Math.min(2, CARDS.length - i - 1)}
					<div class="card {top ? fly : ''}" class:top style:--k={Math.min(2, CARDS.length - i - 1) - k}>{c}</div>
				{/each}
				{#if i >= CARDS.length}<div class="card top done">{kept.length} rules kept</div>{/if}
			</div>
			<button type="button" class="yes" onclick={() => swipe(true)}>Yes →</button>
		</div>
		<pre class="cat">{CAT[mood]}</pre>
	{:else}
		<Reveal id="show" rules={kept} levers={false} />
	{/if}
</Shell>

<style>
	.play {
		display: flex;
		align-items: center;
		gap: 40px;
	}
	.stack {
		position: relative;
		inline-size: 360px;
		block-size: 230px;
	}
	.card {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		padding: 30px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-pane-solid);
		font: 400 26px/1.2 var(--dx-pixel);
		text-align: center;
		transform: translateY(calc(var(--k) * 10px)) scale(calc(1 - var(--k) * 0.04));
		opacity: calc(1 - var(--k) * 0.3);
		transition: transform 260ms var(--dx-ease), opacity 260ms;
	}
	.card.top {
		border-color: var(--dx-line-3);
	}
	.card.r {
		transform: translateX(160%) rotate(14deg);
		opacity: 0;
	}
	.card.l {
		transform: translateX(-160%) rotate(-14deg);
		opacity: 0;
	}
	.done {
		color: var(--dx-accent-ink);
	}
	button {
		block-size: 48px;
		padding-inline: 22px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: transparent;
		color: var(--dx-ink);
		font: 15px var(--dx-mono);
		cursor: pointer;
	}
	.yes {
		border-color: var(--dx-accent);
	}
	.cat {
		position: absolute;
		inset: auto 48px 70px auto;
		margin: 0;
		font: 18px/1.1 var(--dx-mono);
		color: var(--dx-ink-2);
	}
</style>
