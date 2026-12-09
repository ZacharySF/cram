<script lang="ts">
	import Timer from '@lucide/svelte/icons/timer';
	import Markdown from '#lib/components/Markdown.svelte';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import { UNITS } from '../../data.ts';
	import BigChoice from './BigChoice.svelte';
	import ProbeBar from './ProbeBar.svelte';
	import ProbeMap from './ProbeMap.svelte';
	import ProbeSteps from './ProbeSteps.svelte';
	import { A_CARD, A_MARKS, SORT_WORDS, unit, type Mark } from './probe.ts';

	/**
	 * q21 A, quick sort: one unit per big card in map order, three huge answers (keys 1 2 3), Skip under them,
	 * about 30 seconds for the course. The map strip below lights each unit the moment it is sorted.
	 */
	const u = unit(A_CARD.unit);
	const found = UNITS.map((x) => A_MARKS[x.id]).filter((m): m is Mark => !!m && m !== 'asking');
	const TONES = ['var(--dx-accent)', 'var(--dx-a3)', 'var(--dx-ink-3)'];
</script>

<PkFrame>
	<div class="screen">
		<ProbeBar title="What do you already know?">
			{#snippet end()}<PkButton variant="quiet">That’s enough for now</PkButton>{/snippet}
		</ProbeBar>

		<main class="col">
			<div class="head">
				<ProbeSteps at={A_CARD.at} total={UNITS.length} {found} label="units" />
				<span class="time pk-faint"><Timer size={15} aria-hidden="true" />About 30 seconds · 20 left</span>
			</div>

			<section class="card pk-raised">
				<span class="pk-label">{u.module}</span>
				<h1 class="unit">{u.title}</h1>
				<div class="gist pk-soft"><Markdown text={A_CARD.gist} /></div>
				<div class="example pk-faint"><Markdown text={A_CARD.example} /></div>
			</section>

			<div class="answers">
				{#each SORT_WORDS as w, i (w)}
					<BigChoice shape="pill" text={w} key={String(i + 1)} tone={TONES[i]} state={i === 0 ? 'hover' : 'rest'} />
				{/each}
			</div>
			<div class="skip"><PkButton variant="quiet">Skip this one</PkButton><span class="pk-faint">or press 1, 2, 3</span></div>
		</main>

		<footer class="strip pk-pane">
			<div class="map"><ProbeMap marks={A_MARKS} flash="u3" /></div>
			<p class="caption pk-faint">Your map fills in as you sort</p>
		</footer>
	</div>
</PkFrame>

<style>
	.screen {
		display: grid;
		grid-template-rows: auto 1fr auto;
		gap: 6px;
		block-size: 100%;
		padding: 6px;
	}
	.col {
		display: grid;
		align-content: center;
		gap: 22px;
		inline-size: 780px;
		justify-self: center;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 28px;
	}
	.head > :global(:first-child) {
		flex: 1;
	}
	.time {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		font-size: 14px;
		white-space: nowrap;
	}
	.card {
		display: grid;
		gap: 12px;
		padding: 40px 44px 38px;
	}
	.unit {
		margin: 0 0 4px;
		font: 600 48px / 1.1 var(--pk-ui);
		letter-spacing: -0.025em;
	}
	.gist {
		font-size: 18px;
		line-height: 1.5;
	}
	.gist :global(p),
	.example :global(p) {
		margin: 0;
	}
	.example {
		font-size: 15.5px;
	}
	.answers {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 12px;
	}
	.skip {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 12px;
		font-size: 13.5px;
	}
	.strip {
		position: relative;
		display: grid;
		justify-items: center;
		gap: 6px;
		padding: 14px 0 10px;
	}
	.map {
		position: relative;
		inline-size: 100%;
		block-size: 202px;
	}
	.caption {
		margin: 0;
		font-size: 13px;
	}
</style>
