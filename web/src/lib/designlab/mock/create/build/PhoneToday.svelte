<script lang="ts">
	import FileText from '@lucide/svelte/icons/file-text';
	import Upload from '@lucide/svelte/icons/upload';
	import X from '@lucide/svelte/icons/x';
	import Button from '#lib/dx/Button.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import { cssVars } from '#lib/dx/theme.svelte.ts';
	import FieldFill from '../../FieldFill.svelte';
	import Phone from '../../picked/Phone.svelte';

	/**
	 * q13 Today: the New course sheet (+layout.svelte's Sheet around NewCourse.svelte) on a 390px phone, where the
	 * sheet goes full screen and every row stacks (both files' `max-width: 600px` rules, 44px taps for a coarse
	 * pointer). Shown twice: as it opens, and scrolled to the end with two photos added from the camera roll.
	 */
	const PHOTOS = [
		{ name: 'IMG_2041.jpg', size: '2.3 MB', kind: 'Notes' },
		{ name: 'IMG_2042.jpg', size: '2.1 MB', kind: 'Notes' }
	];
</script>

{#snippet sheet(end: boolean)}
	<div class="sheet dx-pane dx-raised">
		<header>
			<div>
				<h2 class="dx-title">New course</h2>
				<p class="dx-hint">One screen. The map builds itself while you watch.</p>
			</div>
			<span class="dx-icon close"><X /></span>
		</header>
		<div class="body" class:end>
			<div class="new">
				<section class="row">
					<label class="dx-field"><span class="dx-label">Course</span><input class="dx-input" value="MATH 251" readonly /></label>
					<label class="dx-field"><span class="dx-label">Subject</span><input class="dx-input" placeholder="Calculus III" readonly /></label>
				</section>

				<section class="row">
					<div class="exam-head">
						<span class="dx-label">Exam</span>
						<Toggle checked={false} label="No exam, just keep it fresh" />
					</div>
					<div class="row">
						<input class="dx-input" value="Exam 2" readonly aria-label="Exam name" />
						<input class="dx-input" value="Dec 20, 2026" readonly aria-label="Exam day" />
						<input class="dx-input" value="9:00 AM" readonly aria-label="Exam time" />
					</div>
					<p class="dx-hint">Sun, Dec 20 · 12 days</p>
				</section>

				<section class="row">
					<span class="dx-label">Time a day</span>
					<div class="minutes">
						<input class="dx-input num" value="60" readonly aria-label="Minutes per day" />
						<span class="dx-soft">minutes, every day</span>
						<span class="dx-link">Different by weekday</span>
					</div>
				</section>

				<section class="row">
					<span class="dx-label">Your material</span>
					<div class="drop">
						<Upload size={18} aria-hidden="true" />
						<p>Drop the syllabus, textbooks, slides, notes and past exams here</p>
						<span class="dx-link">or choose files</span>
					</div>
					{#if end}
						<ul class="files">
							{#each PHOTOS as f (f.name)}
								<li>
									<FileText size={14} aria-hidden="true" />
									<span class="name">{f.name}</span>
									<span class="dx-label num">{f.size}</span>
									<span class="dx-chip kind">{f.kind}</span>
									<span class="dx-icon"><X /></span>
								</li>
							{/each}
						</ul>
					{:else}
						<p class="dx-hint">Without files the builder works from the course name and subject alone. You can add files later.</p>
					{/if}
				</section>

				<label class="row dx-field">
					<span class="dx-label">Anything the builder should know <span class="dx-faint">(optional)</span></span>
					<textarea class="dx-textarea" rows="2" placeholder="Only chapters 12–16 are on the final. Lagrange multipliers always show up." readonly></textarea>
				</label>

				<footer>
					<Button variant="quiet">Cancel</Button>
					<Button variant="primary" size="lg">Build my map</Button>
				</footer>
			</div>
		</div>
	</div>
{/snippet}

<div class="dx today" style={cssVars()}>
	<FieldFill />
	<div class="row-phones">
		<Phone scale={0.92} label="As it opens">{@render sheet(false)}</Phone>
		<Phone scale={0.92} label="Scrolled to the end, two photos added">{@render sheet(true)}</Phone>
	</div>
</div>

<style>
	.today {
		position: relative;
		overflow: hidden;
		background: var(--dx-ground);
		--dx-tap: 44px;
	}
	.row-phones {
		position: relative;
		z-index: 1;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 96px;
		block-size: 100%;
	}

	/* dx/Sheet.svelte at max-width 600px: full screen, no border */
	.sheet {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		border: 0;
		box-shadow: none;
	}
	header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
		padding: 18px 18px 14px 22px;
		border-block-end: 1px solid var(--dx-line);
	}
	header p {
		margin-block-start: 6px;
	}
	.body {
		position: relative;
		overflow: hidden;
		padding: 16px;
		display: flex;
		flex-direction: column;
	}
	.body.end {
		justify-content: flex-end;
		padding-block-end: 44px;
	}

	/* components/NewCourse.svelte at max-width 600px */
	.new {
		display: grid;
		gap: 22px;
		flex: none;
	}
	.row {
		display: grid;
		gap: 8px;
	}
	.exam-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px 16px;
	}
	.minutes {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 14px;
	}
	.minutes input {
		inline-size: 92px;
	}
	.drop {
		display: grid;
		justify-items: center;
		gap: 6px;
		padding: 22px 16px;
		border: 1px dashed var(--dx-line-3);
		background: var(--dx-sunk);
		text-align: center;
		color: var(--dx-ink-2);
	}
	.drop p {
		margin: 0;
	}
	.files {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		border: 1px solid var(--dx-line);
	}
	.files li {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 4px 4px 4px 10px;
		border-block-start: 1px solid var(--dx-line);
	}
	.files li:first-child {
		border: 0;
	}
	.files :global(svg) {
		flex: none;
		color: var(--dx-ink-3);
	}
	.name {
		flex: 1;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 13px;
	}
	.kind {
		color: var(--dx-ink);
	}
	footer {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: 10px;
	}
	footer :global(.btn.primary) {
		inline-size: 100%;
	}
</style>
