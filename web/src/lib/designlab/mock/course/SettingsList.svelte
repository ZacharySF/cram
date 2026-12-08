<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import PkButton from '../picked/PkButton.svelte';
	import PkCourseShell from '../people/sharing/PkCourseShell.svelte';
	import Stepper from './Stepper.svelte';
	import { COURSE } from '../data.ts';
	import { PALETTE_NAME, S, WHO_WORD } from './settings.ts';

	/**
	 * q32 B: settings as one column list like a phone's: rows with their value on the right; a row opens a small
	 * sheet. “New cards a day” is open.
	 */
	const GROUPS: { name: string; rows: { label: string; value: string; open?: boolean }[] }[] = [
		{ name: 'Course', rows: [{ label: 'Name', value: COURSE.code }, { label: 'Exam', value: `${S.examShort}, 9:00` }] },
		{
			name: 'Pace',
			rows: [
				{ label: 'Time each day', value: S.daily },
				{ label: 'One session', value: S.session },
				{ label: 'New cards a day', value: String(S.newCards), open: true },
				{ label: 'Target recall', value: S.recall }
			]
		},
		{ name: 'Sharing', rows: [{ label: 'Who can see it', value: WHO_WORD }] },
		{ name: 'This device', rows: [{ label: 'Palette', value: PALETTE_NAME }, { label: 'Reduce motion', value: 'Off' }] }
	];
</script>

<PkCourseShell active="settings">
	<section class="screen pk-pane">
		<div class="col">
			<h1 class="pk-title">Settings</h1>
			{#each GROUPS as g (g.name)}
				<section class="group">
					<h2 class="pk-label">{g.name}</h2>
					<ul class="rows pk-pane">
						{#each g.rows as r (r.label)}
							<li class:open={r.open}>
								<span class="label">{r.label}</span>
								<span class="value">{r.value}</span>
								<ChevronRight />
							</li>
						{/each}
					</ul>
				</section>
			{/each}
			<ul class="rows pk-pane">
				<li class="delete"><span class="label">Delete this course…</span></li>
			</ul>
		</div>

		<div class="dim"></div>
		<div class="sheet pk-raised">
			<div class="top">
				<h2 class="pk-h2">New cards a day</h2>
				<p class="pk-faint">More learns faster now and means more reviews later.</p>
			</div>
			<Stepper value={S.newCards} size="lg" />
			<div class="quick">
				{#each [10, 20, 30] as n (n)}<span class="pk-chip" class:on={n === S.newCards}>{n}</span>{/each}
			</div>
			<PkButton variant="primary" size="lg" wide>Done</PkButton>
		</div>
	</section>
</PkCourseShell>

<style>
	.screen {
		position: absolute;
		inset: 0;
		overflow: hidden;
		padding: 26px 40px;
	}
	.col {
		display: grid;
		gap: 16px;
		max-inline-size: 600px;
		margin-inline: auto;
	}
	.group {
		display: grid;
		gap: 8px;
	}
	.group h2 {
		margin: 0;
		padding-inline-start: 16px;
	}
	.rows {
		list-style: none;
		margin: 0;
		padding: 0;
		background: var(--dx-pane-solid, var(--dx-pane));
	}
	.rows li {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 48px;
		padding: 0 12px 0 16px;
		font-size: 15px;
	}
	.rows li + li {
		border-block-start: 1px solid var(--dx-line);
	}
	.rows li.open {
		background: color-mix(in oklch, var(--dx-accent) 12%, transparent);
	}
	.label {
		flex: 1;
	}
	.value {
		color: var(--dx-ink-2);
	}
	.rows :global(svg) {
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-ink-3);
	}
	.delete {
		justify-content: center;
		color: var(--dx-a2);
	}
	.delete .label {
		flex: none;
	}
	.dim {
		position: absolute;
		inset: 0;
		background: oklch(0 0 0 / 0.38);
	}
	.sheet {
		position: absolute;
		inset-block-end: 28px;
		inset-inline-start: calc(50% - 190px);
		inline-size: 380px;
		display: grid;
		justify-items: center;
		gap: 20px;
		padding: 26px 26px 22px;
		text-align: center;
		background: var(--dx-pane-solid, var(--dx-pane-2));
	}
	.top {
		display: grid;
		gap: 6px;
	}
	.top p {
		margin: 0;
		font-size: 13.5px;
	}
	.quick {
		display: flex;
		gap: 8px;
	}
	.quick .pk-chip {
		padding: 3px 14px;
		font-size: 13px;
	}
</style>
