<script lang="ts">
	import Slider from '#lib/dx/Slider.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import { WEEKDAYS, pct } from '#lib/format.ts';
	import TodayShell from '../TodayShell.svelte';
	import { COURSE } from '../data.ts';

	/**
	 * `routes/c/[id]/(shell)/settings/+page.svelte`, static, as it opens: Course (name, exam), Time and the start of
	 * Memory. Agents, Sharing, This device (the app's look) and Delete follow below the fold.
	 */
	const MINUTES = [45, 45, 45, 45, 30, 0, 60];
</script>

<TodayShell active="settings">
	<section class="page dx-pane">
		<div class="form">
			<h1 class="dx-title">Settings</h1>

			<fieldset>
				<legend class="dx-label">Course</legend>
				<div class="two">
					<label class="dx-field"><span class="dx-label">Name</span><input class="dx-input" value={COURSE.code} tabindex="-1" readonly /></label>
					<label class="dx-field"><span class="dx-label">Subject</span><input class="dx-input" value={COURSE.title} tabindex="-1" readonly /></label>
				</div>
				<Toggle checked={false} label="No exam, just keep it fresh" hint="Plans a rolling two weeks instead of counting down." />
				<div class="three">
					<label class="dx-field"><span class="dx-label">Exam</span><input class="dx-input" value="Exam 2" tabindex="-1" readonly /></label>
					<label class="dx-field"><span class="dx-label">Day</span><input class="dx-input" type="date" value="2026-12-20" tabindex="-1" readonly /></label>
					<label class="dx-field"><span class="dx-label">Time</span><input class="dx-input" type="time" value="09:00" tabindex="-1" readonly /></label>
				</div>
				<p class="dx-hint">Sun, Dec 20 · {COURSE.daysLeft} days. Reviews are spaced so every card is seen in the 36 hours before.</p>
			</fieldset>

			<fieldset>
				<legend class="dx-label">Time</legend>
				<div class="week">
					{#each WEEKDAYS as d, i (d)}
						<label class="day"><span class="dx-label">{d}</span><input class="dx-input num" type="number" value={MINUTES[i]} tabindex="-1" readonly /></label>
					{/each}
				</div>
				<p class="dx-hint">Minutes you can study each weekday; 0 is a rest day. Change a single day from the Plan.</p>
				<div class="two">
					<label class="dx-field">
						<span class="dx-label">One session, minutes</span>
						<input class="dx-input num" type="number" value={25} tabindex="-1" readonly />
						<span class="dx-hint">A review ends here with a clear stop, even if more is due.</span>
					</label>
					<label class="dx-field">
						<span class="dx-label">New cards a day</span>
						<input class="dx-input num" type="number" value={20} tabindex="-1" readonly />
						<span class="dx-hint">More learns faster today and means more reviews later.</span>
					</label>
					<label class="dx-field">
						<span class="dx-label">Mock exam, days before</span>
						<input class="dx-input num" type="number" value={3} tabindex="-1" readonly />
						<span class="dx-hint">Leaves time to fix what it finds. 0 skips it.</span>
					</label>
				</div>
			</fieldset>

			<fieldset>
				<legend class="dx-label">Memory</legend>
				<div class="dx-field">
					<span class="dx-label">Target recall</span>
					<Slider value={0.9} min={0.7} max={0.97} step={0.01} label="Target recall" format={pct} />
					<span class="dx-hint">Balanced: you’d forget about 10% of cards before each review.</span>
				</div>
				<Toggle checked={true} label="Ask how sure I am before showing the answer" hint="Sure-but-wrong answers get flagged and come back within a day; it also shows you how well you know what you know." />
			</fieldset>
		</div>
	</section>
</TodayShell>

<style>
	.page {
		position: absolute;
		inset: 0;
		overflow: hidden;
		padding: 22px 24px 48px;
		display: grid;
		align-content: start;
		gap: 24px;
	}
	.form {
		display: grid;
		gap: 18px;
		max-inline-size: 760px;
	}
	fieldset {
		margin: 0;
		padding: 16px 18px 18px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
		display: grid;
		gap: 16px;
		min-inline-size: 0;
	}
	legend {
		padding: 0 6px;
	}
	.two {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: 14px;
	}
	.three {
		display: grid;
		grid-template-columns: 1.4fr 1fr 0.8fr;
		gap: 10px;
	}
	.week {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 6px;
	}
	.day {
		display: grid;
		gap: 4px;
	}
	.day input {
		text-align: center;
		padding: 0 4px;
	}
</style>
