<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import PkButton from '../../picked/PkButton.svelte';
	import { COURSES } from '../../data.ts';
	import { ECEN_EDGES, ECEN_UNITS, PROBED } from './data.ts';
	import PkCourseShell from './PkCourseShell.svelte';
	import PkUnitMap from './PkUnitMap.svelte';

	/**
	 * q18 B: the shared course is added at once and opens on its map with a short probe card over it, “a few questions
	 * to see where you are”. Three answers in, the map already marks what you know, what is shaky, and what waits.
	 */
	const course = { ...COURSES[1], due: 0, todayMin: 30, mastered: 0 };
	const units = ECEN_UNITS.map((u) => ({ ...u, mark: PROBED[u.id] }));
	const AT = 3;
	const OF = 6;
	const ANSWERS = ['4 Ω', '9 Ω', '36 Ω'];
</script>

<PkCourseShell {course}>
	<section class="screen pk-pane">
		<div class="map"><PkUnitMap {units} edges={ECEN_EDGES} probing /></div>
		<div class="probe pk-raised">
			<div class="top">
				<span class="pk-label">Added from Priya · your progress starts fresh</span>
				<span class="dots">{#each Array(OF) as _, i (i)}<i class:past={i < AT} class:now={i === AT}></i>{/each}</span>
			</div>
			<div class="ask">
				<h2 class="pk-h2">A few questions to see where you are</h2>
				<p class="pk-soft">Question {AT + 1} of {OF}. The map marks each unit from your answers.</p>
			</div>
			<div class="q pk-sunk">
				<span class="pk-faint">Thévenin &amp; Norton</span>
				<p class="stem">A circuit reads 12 V open and 3 A shorted. What is its Thévenin resistance?</p>
				<div class="answers">
					{#each ANSWERS as a, i (a)}
						<span class="answer"><span class="pk-kbd">{i + 1}</span>{a}</span>
					{/each}
				</div>
			</div>
			<footer>
				<span class="pk-faint got"><Check />So far: the basics are yours, node analysis is a bit shaky</span>
				<PkButton variant="quiet">Not sure</PkButton>
				<PkButton variant="quiet">Skip</PkButton>
			</footer>
		</div>
	</section>
</PkCourseShell>

<style>
	.screen {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}
	.map {
		position: absolute;
		inset: 0 0 auto;
		block-size: 360px;
	}
	.probe {
		position: absolute;
		inset-block-start: 356px;
		inset-inline: 0;
		margin-inline: auto;
		inline-size: 640px;
		display: grid;
		gap: 18px;
		padding: 24px 28px 20px;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
	}
	.dots {
		display: flex;
		gap: 6px;
	}
	.dots i {
		inline-size: 8px;
		block-size: 8px;
		border-radius: 999px;
		background: var(--dx-line-2);
	}
	.dots i.past {
		background: var(--dx-accent);
	}
	.dots i.now {
		background: var(--dx-ink);
	}
	.ask {
		display: grid;
		gap: 4px;
	}
	.ask h2 {
		font-size: 24px;
	}
	.ask p {
		margin: 0;
		font-size: 14.5px;
	}
	.q {
		display: grid;
		gap: 10px;
		padding: 18px 20px;
		border-radius: 14px;
	}
	.q .pk-faint {
		font-size: 12.5px;
	}
	.stem {
		margin: 0;
		font: 500 18px / 1.4 var(--pk-ui);
	}
	.answers {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 8px;
	}
	.answer {
		display: flex;
		align-items: center;
		gap: 10px;
		block-size: 44px;
		padding: 0 14px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-pane-2);
		font: 600 16px / 1 var(--pk-ui);
	}
	footer {
		display: flex;
		align-items: center;
		gap: 4px;
	}
	.got {
		flex: 1;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 12.5px;
	}
	.got :global(svg) {
		inline-size: 14px;
		block-size: 14px;
		color: var(--dx-accent);
	}
</style>
