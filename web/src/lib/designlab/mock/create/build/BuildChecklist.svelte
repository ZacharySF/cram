<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Loader from '#lib/dx/Loader.svelte';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import { COURSE } from '../../data.ts';
	import BuildMap from './BuildMap.svelte';
	import { FILES, FOUND, JUST, NEXT } from './build.ts';

	/**
	 * q12 A: a checklist that ticks itself (Reading 7 files → Finding units → Making cards → Picking videos), shown
	 * on step 2, with the unit map growing beside it: the units found so far, the newest lit, the next slot dashed.
	 */
	const STEPS = [
		{ title: `Reading ${FILES.length} files`, detail: 'Syllabus, textbook, slides, a past exam and two pages of notes', state: 'done' },
		{ title: 'Finding units', detail: `${FOUND.length} so far, in 3 modules`, state: 'now' },
		{ title: 'Making cards', detail: 'Questions for every unit, from your material', state: 'todo' },
		{ title: 'Picking videos', detail: 'Short ones, one or two per unit', state: 'todo' }
	] as const;
</script>

<PkFrame>
	<div class="page">
		<header class="top">
			<span class="pk-word mark">cram<span class="bang">!</span></span>
			<span class="grow"></span>
			<PkButton variant="quiet">Back to my courses</PkButton>
		</header>

		<main class="main">
			<section class="side">
				<div class="head">
					<span class="pk-label">New course</span>
					<h1 class="pk-title">omp is building {COURSE.code}</h1>
					<p class="pk-soft">{COURSE.title} · Exam 2 on Dec 20</p>
				</div>

				<ol class="steps">
					{#each STEPS as s (s.title)}
						<li class={s.state}>
							<span class="mark-i">
								{#if s.state === 'done'}<Check />{:else if s.state === 'now'}<Loader kind="spiral" size={16} label="Working on it" />{/if}
							</span>
							<span class="text">
								<span class="pk-h3">{s.title}</span>
								<span class="detail">{s.detail}</span>
							</span>
						</li>
					{/each}
				</ol>

				<div class="eta">
					<div class="meter"><i style:inline-size="38%"></i></div>
					<p><span class="pk-h3">About 3 minutes left.</span> <span class="pk-soft">You can leave this page; omp keeps going and we’ll let you know.</span></p>
				</div>
			</section>

			<section class="board pk-pane" aria-label="Map so far">
				<header class="board-head">
					<span class="pk-h3">The map so far</span>
					<span class="pk-faint">{FOUND.length} units · more coming</span>
				</header>
				<div class="canvas"><BuildMap shown={FOUND} fresh={JUST} next={NEXT} /></div>
			</section>
		</main>
	</div>
</PkFrame>

<style>
	.page {
		block-size: 100%;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		padding: 18px 28px 28px;
		gap: 18px;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 44px;
	}
	.mark {
		font-size: 30px;
	}
	.grow {
		flex: 1;
	}
	.main {
		display: grid;
		grid-template-columns: 420px minmax(0, 1fr);
		gap: 40px;
		min-block-size: 0;
	}
	.side {
		display: grid;
		align-content: center;
		gap: 36px;
		padding-block-end: 40px;
	}
	.head {
		display: grid;
		gap: 10px;
	}
	.steps {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 6px;
	}
	.steps li {
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 12px 16px 12px 12px;
		border: 1px solid transparent;
	}
	.steps li.now {
		border-color: var(--dx-line-2);
		background: var(--dx-pane);
	}
	.steps li.todo {
		opacity: 0.55;
	}
	.mark-i {
		display: grid;
		place-items: center;
		inline-size: 30px;
		block-size: 30px;
		flex: none;
		border: 1px solid var(--dx-line-3);
		border-radius: 999px;
		color: var(--dx-ground);
	}
	.done .mark-i {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
	}
	.mark-i :global(svg) {
		inline-size: 16px;
		block-size: 16px;
		stroke-width: 3;
	}
	.now .mark-i {
		border-color: var(--dx-accent);
	}
	.text {
		display: grid;
		gap: 2px;
	}
	.detail {
		color: var(--dx-ink-3);
		font-size: 13.5px;
	}
	.done .pk-h3 {
		color: var(--dx-ink-2);
	}
	.eta {
		display: grid;
		gap: 12px;
	}
	.eta p {
		margin: 0;
		max-inline-size: 40ch;
		font-size: 14px;
	}
	.meter {
		block-size: 4px;
		border-radius: 999px;
		background: var(--dx-line);
		overflow: hidden;
	}
	.meter i {
		display: block;
		block-size: 100%;
		background: var(--dx-accent);
	}
	.board {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		min-block-size: 0;
		background: oklch(0.1 var(--dx-c) var(--dx-h) / 0.88);
	}
	.board-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		padding: 14px 18px;
		border-block-end: 1px solid var(--dx-line);
		font-size: 13.5px;
	}
	.canvas {
		position: relative;
		min-block-size: 0;
	}
</style>
