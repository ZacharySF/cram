<script lang="ts">
	import Pointer from '@lucide/svelte/icons/pointer';
	import X from '@lucide/svelte/icons/x';
	import Markdown from '#lib/components/Markdown.svelte';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import { UNITS } from '../../data.ts';
	import BigChoice from './BigChoice.svelte';
	import ProbeBar from './ProbeBar.svelte';
	import ProbeMap from './ProbeMap.svelte';
	import { D_CHECK, D_MARKS, unit } from './probe.ts';

	/**
	 * q21 D, tap the map: the whole unit map under "Tap what you already know". Two units tapped and confirmed
	 * (mastered); the third, just tapped, has its one check question open beside it. Untapped units say so.
	 */
	const mastered = UNITS.filter((u) => D_MARKS[u.id] === 'mastered').length;
</script>

<PkFrame>
	<div class="screen">
		<ProbeBar title="Start where you are">
			{#snippet end()}<span class="count"><b>{mastered}</b> mastered</span>{/snippet}
		</ProbeBar>

		<section class="stage pk-pane">
			<header class="head">
				<h1 class="pk-title"><Pointer size={30} aria-hidden="true" />Tap what you already know</h1>
				<p class="pk-soft">Each one asks a single quick question, then turns mastered. Leave the rest; they stay new.</p>
			</header>

			<div class="canvas">
				<ProbeMap marks={D_MARKS} size="lg" idle="Tap if you know it" popAt={D_CHECK.unit}>
					{#snippet pop()}
						<div class="check pk-raised">
							<header class="check-head">
								<span class="pk-label">Quick check · {unit(D_CHECK.unit).title}</span>
								<X size={16} aria-hidden="true" />
							</header>
							<div class="q"><Markdown text={D_CHECK.prompt} /></div>
							<div class="opts">
								{#each D_CHECK.choices as c, i (i)}
									<BigChoice text={c} key={String(i + 1)} state={i === 0 ? 'hover' : 'rest'} />
								{/each}
							</div>
							<footer class="check-foot">
								<PkButton variant="quiet">Not sure, leave it</PkButton>
								<span class="pk-faint">Right answer: it turns mastered</span>
							</footer>
						</div>
					{/snippet}
				</ProbeMap>
			</div>

			<footer class="dock">
				<PkButton size="lg">That’s enough for now</PkButton>
				<PkButton variant="primary" size="lg">Done, start learning</PkButton>
			</footer>
		</section>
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
	.count {
		font-size: 15px;
		color: var(--dx-ink-2);
	}
	.count b {
		font-weight: 600;
		color: var(--dx-accent-ink);
	}
	.stage {
		position: relative;
		display: grid;
		grid-template-rows: auto 1fr auto;
		min-block-size: 0;
		background: oklch(0.1 var(--dx-c) var(--dx-h) / 0.88);
	}
	.head {
		display: grid;
		justify-items: center;
		gap: 10px;
		padding: 46px 40px 0;
		text-align: center;
	}
	.head h1 {
		display: inline-flex;
		align-items: center;
		gap: 14px;
	}
	.head p {
		margin: 0;
		font-size: 17px;
	}
	.canvas {
		position: relative;
	}
	.check {
		display: grid;
		gap: 14px;
		inline-size: 460px;
		padding: 18px 20px 14px;
		pointer-events: auto;
	}
	.check-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		color: var(--dx-ink-3);
	}
	.check-head .pk-label {
		color: var(--dx-ink-2);
	}
	.q {
		font: 500 18px / 1.45 var(--pk-ui);
	}
	.q :global(p) {
		margin: 0;
	}
	.q :global(.katex) {
		white-space: nowrap;
	}
	.opts {
		display: grid;
		gap: 8px;
	}
	.opts :global(.choice) {
		min-block-size: 54px;
	}
	.check-foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin-inline-start: -10px;
		font-size: 12.5px;
	}
	.dock {
		display: flex;
		justify-content: center;
		gap: 12px;
		padding: 0 0 34px;
	}
</style>
