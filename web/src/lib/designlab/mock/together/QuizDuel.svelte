<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import PkButton from '../picked/PkButton.svelte';
	import Face from '../people/accounts/Face.svelte';
	import { firstName } from '../people/accounts/accounts.ts';
	import { DUEL, MARCUS, ME } from './data.ts';

	/**
	 * q38 C: a quiz duel with Marcus, just finished. Both scores side by side, the same five questions with each of your
	 * marks, and Rematch as the one primary.
	 */
	const mine = DUEL.questions.filter((q) => q.me).length;
	const his = DUEL.questions.filter((q) => q.marcus).length;
	const sides = [
		{ p: ME, name: 'You', score: mine, won: mine > his },
		{ p: MARCUS, name: firstName(MARCUS), score: his, won: his > mine }
	];
</script>

<section class="screen pk-pane">
	<div class="col">
		<header class="head">
			<span class="pk-label">Quiz duel · {DUEL.unit} · same five questions</span>
			<h1 class="pk-title">You won by {mine - his}</h1>
		</header>

		<div class="scores">
			{#each sides as s (s.name)}
				<div class="side pk-sunk" class:won={s.won}>
					<Face p={s.p} size={48} ring={s.won} />
					<span class="pk-h3">{s.name}</span>
					<span class="score"><span class="pk-figure">{s.score}</span><span class="of pk-faint">/ {DUEL.questions.length}</span></span>
				</div>
			{/each}
		</div>

		<ol class="qs">
			<li class="row head-row pk-label"><span></span><span>Question</span><span>You</span><span>{firstName(MARCUS)}</span></li>
			{#each DUEL.questions as q, i (i)}
				<li class="row">
					<span class="n pk-faint">{i + 1}</span>
					<span class="text">{q.text}</span>
					{#each [q.me, q.marcus] as ok, j (j)}
						<span class="mark" class:ok>{#if ok}<Check />{:else}<X />{/if}</span>
					{/each}
				</li>
			{/each}
		</ol>

		<footer>
			<PkButton variant="quiet">Done</PkButton>
			<PkButton variant="primary" size="lg" icon={RotateCcw}>Rematch</PkButton>
		</footer>
	</div>
</section>

<style>
	.screen {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
	}
	.col {
		inline-size: 640px;
		display: grid;
		gap: 28px;
	}
	.head {
		display: grid;
		gap: 8px;
		text-align: center;
	}
	.scores {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
	}
	.side {
		display: grid;
		justify-items: center;
		gap: 10px;
		padding: 22px 16px 18px;
	}
	.side.won {
		border-color: color-mix(in oklch, var(--dx-accent) 55%, transparent);
	}
	.score {
		display: inline-flex;
		align-items: baseline;
		gap: 6px;
	}
	.of {
		font-size: 18px;
	}
	.qs {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.row {
		display: grid;
		grid-template-columns: 24px minmax(0, 1fr) 64px 64px;
		align-items: center;
		gap: 12px;
		padding: 10px 4px;
		font-size: 14.5px;
	}
	.row + .row {
		border-block-start: 1px solid var(--dx-line);
	}
	.head-row {
		padding-block: 0 8px;
	}
	.head-row span:nth-child(n + 3) {
		text-align: center;
	}
	.n {
		font-variant-numeric: tabular-nums;
	}
	.mark {
		justify-self: center;
		display: grid;
		place-items: center;
		inline-size: 24px;
		block-size: 24px;
		border-radius: 999px;
		color: var(--dx-ink-3);
		background: var(--dx-line);
	}
	.mark.ok {
		color: var(--dx-ground);
		background: var(--dx-accent);
	}
	.mark :global(svg) {
		inline-size: 14px;
		block-size: 14px;
		stroke-width: 2.5;
	}
	footer {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 10px;
	}
</style>
