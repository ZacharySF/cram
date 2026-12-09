<script lang="ts">
	import Markdown from '#lib/components/Markdown.svelte';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import BigChoice from './BigChoice.svelte';
	import ProbeBar from './ProbeBar.svelte';
	import ProbeMap from './ProbeMap.svelte';
	import ProbeSteps from './ProbeSteps.svelte';
	import { B_MARKS, MARK_WORD, QUESTIONS, unit, type Mark } from './probe.ts';

	/**
	 * q21 B, short probe: six real questions, one at a time, each answered then rated Guess / Unsure / Sure; Skip
	 * always beside Next; progress dots. The map beside it lights each unit as its answer lands (the last one
	 * ringed, with a line saying what it means).
	 */
	const at = 4;
	const q = QUESTIONS[at - 1];
	const found = QUESTIONS.slice(0, at - 1).map((x) => B_MARKS[x.unit] as Mark);
	const SURE = [
		{ w: 'Guess', key: '1' },
		{ w: 'Unsure', key: '2' },
		{ w: 'Sure', key: '3' }
	];
	const LEGEND: Mark[] = ['mastered', 'shaky', 'asking'];
</script>

<PkFrame>
	<div class="screen">
		<ProbeBar title="A few questions to see where you are">
			{#snippet end()}<PkButton variant="quiet">That’s enough for now</PkButton>{/snippet}
		</ProbeBar>

		<div class="body">
			<section class="ask pk-pane">
				<ProbeSteps {at} total={QUESTIONS.length} {found} dots label="questions" />
				<span class="pk-chip">{unit(q.unit).title}</span>
				<div class="prompt"><Markdown text={q.prompt} /></div>

				<div class="choices">
					{#each q.choices as c, i (i)}
						<BigChoice text={c} key={String.fromCharCode(65 + i)} state={i === 0 ? 'picked' : 'rest'} />
					{/each}
				</div>

				<div class="sure">
					<span class="pk-label">How sure are you?</span>
					<div class="pills">
						{#each SURE as s, i (s.w)}
							<BigChoice shape="pill" text={s.w} key={s.key} state={i === 2 ? 'hover' : 'rest'} />
						{/each}
					</div>
				</div>

				<footer class="foot">
					<PkButton size="lg">Skip</PkButton>
					<span class="pk-faint hint">Not sure is fine. It just tells us where to start.</span>
					<PkButton variant="primary" size="lg">Next</PkButton>
				</footer>
			</section>

			<section class="map pk-pane">
				<header class="map-head">
					<h2 class="pk-h2">Your map</h2>
					<span class="legend">
						{#each LEGEND as m (m)}<span><i class="sw {m}"></i>{MARK_WORD[m]}</span>{/each}
						<span><i class="sw idle"></i>{MARK_WORD.idle}</span>
					</span>
				</header>
				<div class="canvas"><ProbeMap marks={B_MARKS} flash="u6" /></div>
				<p class="lit pk-sunk"><i class="sw shaky"></i><span><b>Partial derivatives</b> looks shaky, so that is where you start.</span></p>
			</section>
		</div>
	</div>
</PkFrame>

<style>
	.screen {
		display: grid;
		grid-template-rows: auto 1fr;
		gap: 6px;
		block-size: 100%;
		padding: 6px;
	}
	.body {
		display: grid;
		grid-template-columns: 600px 1fr;
		gap: 6px;
		min-block-size: 0;
	}
	.ask {
		display: grid;
		align-content: start;
		justify-items: start;
		gap: 20px;
		padding: 32px 36px;
	}
	.ask > :global(*) {
		inline-size: 100%;
	}
	.ask > .pk-chip {
		inline-size: auto;
		font-size: 13px;
		padding: 3px 12px;
	}
	.prompt {
		font: 500 22px / 1.45 var(--pk-ui);
	}
	.prompt :global(p) {
		margin: 0;
	}
	.choices {
		display: grid;
		gap: 10px;
	}
	.sure {
		display: grid;
		gap: 10px;
		padding-block-start: 4px;
	}
	.pills {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 10px;
	}
	.pills :global(.pill) {
		min-block-size: 56px;
	}
	.foot {
		display: flex;
		align-items: center;
		gap: 16px;
		padding-block-start: 18px;
		border-block-start: 1px solid var(--dx-line);
	}
	.hint {
		flex: 1;
		font-size: 13px;
		text-align: center;
	}
	.map {
		position: relative;
		display: grid;
		grid-template-rows: auto 1fr auto 1fr;
		row-gap: 28px;
		background: oklch(0.1 var(--dx-c) var(--dx-h) / 0.88);
	}
	.map-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 20px;
		padding: 26px 28px 0;
	}
	.legend {
		display: flex;
		gap: 16px;
		font-size: 12.5px;
		color: var(--dx-ink-2);
	}
	.legend span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.sw {
		display: inline-block;
		inline-size: 10px;
		block-size: 10px;
		border-radius: 999px;
		flex: none;
	}
	.sw.mastered {
		background: var(--dx-accent);
	}
	.sw.shaky {
		background: linear-gradient(90deg, var(--dx-a3) 50%, transparent 50%);
		border: 1px solid var(--dx-a3);
	}
	.sw.asking {
		border: 2px solid var(--dx-ink);
	}
	.sw.idle {
		border: 1px dotted var(--dx-ink-3);
	}
	.canvas {
		position: relative;
		align-self: end;
		block-size: 202px;
	}
	.lit {
		display: flex;
		align-items: center;
		gap: 12px;
		align-self: start;
		justify-self: center;
		margin: 0;
		padding: 12px 18px;
		border-radius: 999px;
		font-size: 14.5px;
	}
	.lit b {
		font-weight: 600;
	}
</style>
