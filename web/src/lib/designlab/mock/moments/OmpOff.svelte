<script lang="ts">
	import Plug from '@lucide/svelte/icons/plug';
	import Check from '@lucide/svelte/icons/check';
	import Lock from '@lucide/svelte/icons/lock';
	import Layers from '@lucide/svelte/icons/layers';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import FileQuestion from '@lucide/svelte/icons/file-question';
	import PkButton from '../picked/PkButton.svelte';
	import PkCourseShell from '../people/sharing/PkCourseShell.svelte';
	import PkUnitMap from '../people/sharing/PkUnitMap.svelte';
	import { EDGES, UNITS } from '../data.ts';

	/**
	 * q36 A–C in the picked look over MATH 251's map. A: a calm banner over the screen naming what still works,
	 * with Reconnect. B: a status dot in the top row (amber while CRAM retries), open on what works right now.
	 * C: no notice; the AI-only actions stay where they are, greyed with a lock and "Needs omp".
	 */
	let { k }: { k: 'A' | 'B' | 'C' } = $props();

	const WORKS = ['Review your due cards', 'Quizzes you already have', 'Pre-baked probes', 'The map and the plan'];
	const WAITS = ['Chatting with the tutor', 'Writing new quizzes', 'Building or growing a course'];
	const unit = UNITS.find((u) => u.id === 'u7')!;
</script>

<PkCourseShell>
	{#snippet children()}
		<div class="col">
			{#if k === 'A'}
				<div class="banner pk-pane" role="note">
					<span class="plug"><Plug /></span>
					<p><strong>omp isn’t connected.</strong> <span class="pk-soft">Review, quizzes and pre-baked probes still work.</span></p>
					<PkButton size="sm">Reconnect</PkButton>
				</div>
			{/if}
			<div class="row">
				<section class="screen pk-pane"><PkUnitMap units={UNITS} edges={EDGES} /></section>
				{#if k === 'C'}
					<aside class="unit pk-pane">
						<header>
							<span class="pk-label">{unit.module}</span>
							<h2 class="pk-h2">{unit.title}</h2>
							<span class="pk-chip" style:--tone="var(--dx-a2)">Learning · 6 due</span>
						</header>
						<div class="acts">
							<PkButton variant="primary" size="lg" wide icon={Layers}>Review · 6 due</PkButton>
							<PkButton size="lg" wide icon={ListChecks}>Take the checkpoint</PkButton>
							<span class="locked"><GraduationCap />Learn with the tutor<span class="needs"><Lock />Needs omp</span></span>
							<span class="locked"><FileQuestion />Make a practice quiz<span class="needs"><Lock />Needs omp</span></span>
						</div>
						<div class="ask">
							<span class="pk-label">Ask about {unit.title}</span>
							<span class="field"><Lock /><span>Needs omp</span></span>
						</div>
					</aside>
				{/if}
			</div>
		</div>
	{/snippet}
	{#snippet overlay()}
		{#if k === 'B'}
			<div class="status">
				<span class="dot-btn"><i class="dot amber"></i>omp</span>
				<div class="pop pk-raised" role="dialog" aria-label="omp status">
					<header>
						<i class="dot amber"></i>
						<div>
							<h2 class="pk-h3">Trying to reach omp</h2>
							<p class="pk-soft">Last seen 4 minutes ago. CRAM keeps trying.</p>
						</div>
					</header>
					<div class="list">
						<p class="pk-label">Works right now</p>
						<ul>
							{#each WORKS as w (w)}<li><Check class="ok" />{w}</li>{/each}
						</ul>
						<p class="pk-label">Back when omp is</p>
						<ul>
							{#each WAITS as w (w)}<li class="wait"><Lock />{w}</li>{/each}
						</ul>
					</div>
					<footer>
						<span class="legend"><i class="dot green"></i>Connected</span>
						<span class="legend"><i class="dot amber"></i>Reconnecting</span>
						<span class="legend"><i class="dot grey"></i>Off</span>
					</footer>
				</div>
			</div>
		{/if}
	{/snippet}
</PkCourseShell>

<style>
	.col {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.row {
		position: relative;
		flex: 1;
		min-block-size: 0;
		display: flex;
		gap: 6px;
	}
	.screen {
		position: relative;
		flex: 1;
		min-inline-size: 0;
	}

	/* A */
	.banner {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 12px 14px 12px 18px;
	}
	.plug {
		display: inline-grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		border-radius: 999px;
		background: color-mix(in oklch, var(--dx-a3) 16%, transparent);
		color: var(--dx-a3);
	}
	.plug :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.banner p {
		flex: 1;
		margin: 0;
		font-size: 14.5px;
	}
	.banner strong {
		font-weight: 600;
	}

	/* B */
	.status {
		position: absolute;
		z-index: 3;
		inset-block-start: 18px;
		inset-inline-end: 362px;
	}
	.dot-btn {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		block-size: 32px;
		padding: 0 12px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-line);
		font: 500 13.5px / 1 var(--pk-ui);
	}
	.dot {
		display: inline-block;
		inline-size: 9px;
		block-size: 9px;
		flex: none;
		border-radius: 999px;
	}
	.green {
		background: oklch(0.78 0.15 150);
	}
	.amber {
		background: oklch(0.83 0.14 78);
		box-shadow: 0 0 0 3px oklch(0.83 0.14 78 / 0.22);
	}
	.grey {
		background: var(--dx-ink-3);
	}
	.pop {
		position: absolute;
		inset-block-start: 44px;
		inset-inline-end: -40px;
		inline-size: 340px;
	}
	.pop header {
		display: flex;
		align-items: baseline;
		gap: 12px;
		padding: 16px 18px 14px;
		border-block-end: 1px solid var(--dx-line);
	}
	.pop header p {
		margin: 3px 0 0;
		font-size: 13px;
	}
	.list {
		display: grid;
		gap: 8px;
		padding: 14px 18px 16px;
	}
	.list .pk-label {
		margin: 4px 0 0;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 7px;
		font-size: 14px;
	}
	li {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	li :global(svg) {
		inline-size: 15px;
		block-size: 15px;
		flex: none;
	}
	li :global(.ok) {
		color: oklch(0.78 0.15 150);
	}
	li.wait {
		color: var(--dx-ink-3);
	}
	.pop footer {
		display: flex;
		gap: 16px;
		padding: 12px 18px;
		border-block-start: 1px solid var(--dx-line);
		color: var(--dx-ink-3);
		font-size: 12.5px;
	}
	.legend {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.legend .dot {
		inline-size: 7px;
		block-size: 7px;
		box-shadow: none;
	}

	/* C */
	.unit {
		inline-size: 380px;
		flex: none;
		display: flex;
		flex-direction: column;
		gap: 24px;
		padding: 22px 20px 20px;
	}
	.unit header {
		display: grid;
		justify-items: start;
		gap: 6px;
	}
	.acts {
		display: grid;
		gap: 8px;
	}
	.locked {
		display: flex;
		align-items: center;
		gap: 8px;
		block-size: 44px;
		padding: 0 14px 0 20px;
		border: 1px dashed var(--dx-line-2);
		border-radius: 999px;
		color: var(--dx-ink-3);
		font: 500 15px / 1 var(--pk-ui);
		white-space: nowrap;
	}
	.locked > :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.needs {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		margin-inline-start: auto;
		padding: 3px 9px;
		border-radius: 999px;
		background: var(--dx-line);
		font-size: 12px;
		white-space: nowrap;
	}
	.needs :global(svg) {
		inline-size: 11px;
		block-size: 11px;
	}
	.ask {
		margin-block-start: auto;
		display: grid;
		gap: 8px;
	}
	.field {
		display: flex;
		align-items: center;
		gap: 8px;
		min-block-size: 44px;
		padding: 0 14px;
		border: 1px dashed var(--dx-line-2);
		border-radius: 14px;
		color: var(--dx-ink-3);
		font-size: 14px;
	}
	.field :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
</style>
