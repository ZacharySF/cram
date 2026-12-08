<script lang="ts">
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import PkButton from '../picked/PkButton.svelte';
	import PkCourseShell from '../people/sharing/PkCourseShell.svelte';
	import PkSegment from '../people/sharing/PkSegment.svelte';
	import Stepper from './Stepper.svelte';
	import { COURSE } from '../data.ts';
	import { PALETTE, PALETTE_OPTIONS, S, VISIBLE, WHO, WHO_SAYS } from './settings.ts';

	/**
	 * q32 A: settings in grouped sections with headings (Exam, Pace, Who can see it, Look, Danger); every setting is
	 * one line: its name and a hint on the left, its control on the right.
	 */
</script>

<PkCourseShell active="settings">
	<section class="screen pk-pane">
		<div class="col">
			<header class="head">
				<h1 class="pk-title">Settings</h1>
				<span class="pk-faint">{COURSE.code} · {COURSE.title} · changes save as you go</span>
			</header>

			<section class="group">
				<h2 class="pk-h2">Exam</h2>
				<div class="rows">
					<div class="row">
						<span class="what"><span class="name">Exam day</span><span class="hint">Every card gets seen in the 36 hours before.</span></span>
						<span class="pk-input filled pick"><CalendarDays />{S.exam}</span>
					</div>
					<div class="row">
						<span class="what"><span class="name">No exam, just keep it fresh</span><span class="hint">Plans a rolling two weeks instead of counting down.</span></span>
						<span class="pk-toggle"></span>
					</div>
				</div>
			</section>

			<section class="group">
				<h2 class="pk-h2">Pace</h2>
				<div class="rows">
					<div class="row">
						<span class="what"><span class="name">Time each day</span><span class="hint">{S.dailyDays}. Change one day from the Plan.</span></span>
						<span class="pk-input filled pick">{S.daily} most days<ChevronDown /></span>
					</div>
					<div class="row">
						<span class="what"><span class="name">New cards a day</span><span class="hint">More learns faster now and means more reviews later.</span></span>
						<Stepper value={S.newCards} />
					</div>
					<div class="row">
						<span class="what"><span class="name">Target recall</span><span class="hint">Balanced: you’d forget about 1 card in 10 before its review.</span></span>
						<span class="slider"><span class="track"><i style:width="74%"></i><b style:left="74%"></b></span><span class="val">{S.recall}</span></span>
					</div>
				</div>
			</section>

			<section class="group">
				<h2 class="pk-h2">Who can see it</h2>
				<div class="rows">
					<div class="row">
						<span class="what"><span class="name">Visible to</span><span class="hint">{WHO_SAYS[VISIBLE]}</span></span>
						<PkSegment options={WHO} value={VISIBLE} />
					</div>
				</div>
			</section>

			<section class="group">
				<h2 class="pk-h2">Look</h2>
				<div class="rows">
					<div class="row">
						<span class="what"><span class="name">Palette</span><span class="hint">On this device, for every course.</span></span>
						<PkSegment options={PALETTE_OPTIONS} value={PALETTE} />
					</div>
					<div class="row">
						<span class="what"><span class="name">Reduce motion</span><span class="hint">Dissolves become instant.</span></span>
						<span class="pk-toggle"></span>
					</div>
				</div>
			</section>

			<section class="group danger">
				<h2 class="pk-h2">Danger</h2>
				<div class="rows">
					<div class="row">
						<span class="what"><span class="name">Delete this course</span><span class="hint">Units, cards, reviews, quizzes, chats and files all go.</span></span>
						<span class="warn"><PkButton>Delete…</PkButton></span>
					</div>
				</div>
			</section>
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
		gap: 18px;
		max-inline-size: 940px;
		margin-inline: auto;
	}
	.head {
		display: grid;
		gap: 4px;
		padding-block-end: 4px;
	}
	.group {
		display: grid;
		grid-template-columns: 200px minmax(0, 1fr);
		gap: 24px;
		padding-block-start: 18px;
		border-block-start: 1px solid var(--dx-line);
	}
	.group h2 {
		padding-block-start: 14px;
		font-size: 17px;
	}
	.rows {
		display: grid;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 24px;
		min-block-size: 52px;
		padding-block: 6px;
	}
	.row + .row {
		border-block-start: 1px solid color-mix(in oklch, var(--dx-line) 70%, transparent);
	}
	.what {
		flex: 1;
		min-inline-size: 0;
		display: grid;
		gap: 2px;
	}
	.name {
		font: 500 15px / 1.3 var(--pk-ui);
	}
	.hint {
		color: var(--dx-ink-3);
		font-size: 13px;
		line-height: 1.35;
	}
	.pick {
		flex: none;
		gap: 8px;
		min-inline-size: 220px;
	}
	.pick :global(svg) {
		color: var(--dx-ink-3);
	}
	.pick :global(svg:last-child:not(:first-child)) {
		margin-inline-start: auto;
	}
	.slider {
		display: inline-flex;
		align-items: center;
		gap: 14px;
		inline-size: 220px;
	}
	.track {
		position: relative;
		flex: 1;
		block-size: 4px;
		border-radius: 999px;
		background: var(--dx-line-2);
	}
	.track i {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
		border-radius: 999px;
		background: var(--dx-accent);
	}
	.track b {
		position: absolute;
		inset-block-start: 50%;
		inline-size: 16px;
		block-size: 16px;
		border-radius: 999px;
		background: var(--dx-ink);
		transform: translate(-50%, -50%);
	}
	.val {
		min-inline-size: 34px;
		font: 500 14px / 1 var(--pk-ui);
		font-variant-numeric: tabular-nums;
	}
	.danger h2 {
		color: var(--dx-a2);
	}
	.warn :global(.btn) {
		color: var(--dx-a2);
		border-color: color-mix(in oklch, var(--dx-a2) 45%, transparent);
	}
</style>
