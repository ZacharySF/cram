<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Import from '@lucide/svelte/icons/import';
	import Download from '@lucide/svelte/icons/download';
	import LinkIcon from '@lucide/svelte/icons/link';
	import Button from '#lib/dx/Button.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import { cssVars } from '#lib/dx/theme.svelte.ts';
	import FieldFill from '../FieldFill.svelte';
	import { COURSE } from '../data.ts';
	import TodayNewCourse from '../create/flow/TodayNewCourse.svelte';

	/**
	 * q35 Today, the same three places in today's look: Home with no courses is the first-run intro over its dot band
	 * with New course embedded (routes/+page.svelte); a course's Quizzes with none is one plain line
	 * (quizzes/+page.svelte); CRAM has no friends, so the third place is what stands in for them, Share's file or link.
	 */
</script>

<div class="dx today" style={cssVars()}>
	<FieldFill />
	<div class="trio">
		<section class="col">
			<p class="caption dx-label">No courses</p>
			<div class="panel home">
				<header class="top">
					<h1 class="mark dx-pixel">CRAM</h1>
					<span class="grow"></span>
					<Button variant="secondary">{#snippet icon()}<Import />{/snippet}Import</Button>
				</header>
				<div class="intro">
					<div class="band" aria-hidden="true"><DotField energy={0.2} /></div>
					<h2 class="dx-title">What are you studying for?</h2>
					<p class="dx-soft">
						Drop in the syllabus and the textbook, set the exam date, and CRAM builds a map of units, teaches each one, and only asks about something when you’re about to forget it.
					</p>
				</div>
				<div class="dx-pane form"><TodayNewCourse /></div>
			</div>
		</section>

		<section class="col">
			<p class="caption dx-label">No quizzes</p>
			<div class="panel dx-pane page">
				<header class="head">
					<div>
						<h1 class="dx-title">Quizzes</h1>
						<p class="dx-soft">Checkpoints unlock what comes next. Practice and mock exams show what an exam would.</p>
					</div>
					<Button variant="secondary">{#snippet icon()}<Plus />{/snippet}New quiz</Button>
				</header>
				<p class="dx-soft">No quizzes yet. Open a unit on the map and take its checkpoint, or make a practice quiz on anything.</p>
			</div>
		</section>

		<section class="col">
			<p class="caption dx-label">No friends</p>
			<div class="panel dx-pane page">
				<header>
					<h1 class="dx-title">Share {COURSE.code}</h1>
					<p class="dx-hint">Others get the map and the cards and start with fresh progress. Your progress, reviews and quiz answers stay here.</p>
				</header>
				<div class="send">
					<Button variant="secondary">{#snippet icon()}<Download />{/snippet}Download .cram</Button>
					<Button variant="primary">{#snippet icon()}<LinkIcon />{/snippet}Get a link</Button>
				</div>
				<p class="none dx-label">There is no friends list: a course goes to someone as a file or a link you send yourself.</p>
			</div>
		</section>
	</div>
</div>

<style>
	.today {
		position: relative;
		overflow: hidden;
		background: var(--dx-ground);
		font-family: var(--dx-sans);
		color: var(--dx-ink);
	}
	.trio {
		position: relative;
		z-index: 1;
		block-size: 100%;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 24px;
		padding: 36px 44px 44px;
	}
	.col {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		gap: 10px;
		min-inline-size: 0;
		min-block-size: 0;
	}
	.caption {
		margin: 0;
	}
	.panel {
		position: relative;
		overflow: hidden;
		min-block-size: 0;
	}
	.home {
		display: grid;
		align-content: start;
		gap: 18px;
		border: 1px dashed var(--dx-line);
		padding: 14px 16px 0;
		mask-image: linear-gradient(to bottom, #000 78%, transparent);
	}
	.top {
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 44px;
	}
	.mark {
		margin: 0;
		font-size: 30px;
		line-height: 1;
		letter-spacing: 0.02em;
	}
	.grow {
		flex: 1;
	}
	.intro {
		position: relative;
		display: grid;
		gap: 12px;
		padding-block-start: 30px;
	}
	.intro .dx-title {
		font-size: 26px;
	}
	.intro p {
		margin: 0;
		font-size: 14px;
	}
	.band {
		position: absolute;
		inset: -10px -16px auto;
		block-size: 60px;
		pointer-events: none;
	}
	.form {
		padding: 16px;
	}
	.page {
		padding: 22px 24px;
		display: grid;
		align-content: start;
		gap: 20px;
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 12px;
	}
	.head p,
	header .dx-hint {
		margin-block-start: 6px;
	}
	.send {
		display: flex;
		gap: 8px;
	}
	.none {
		margin: 0;
		padding-block-start: 14px;
		border-block-start: 1px dashed var(--dx-line-2);
	}
</style>
