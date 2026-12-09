<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import FileText from '@lucide/svelte/icons/file-text';
	import Globe from '@lucide/svelte/icons/globe';
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import PkButton from '../../picked/PkButton.svelte';
	import DropZone from './DropZone.svelte';
	import FlowPage from './FlowPage.svelte';
	import MaterialRow from './MaterialRow.svelte';
	import Thumb from './Thumb.svelte';
	import { MATERIAL, NEW_COURSE, PROPOSED_UNITS } from './material.ts';

	/**
	 * q9, the new course flow in the picked direction. A: one page of three numbered blocks with a summary and the
	 * one Build button. B: one question per screen, on step 2 of 5 (material). C: one field, omp answers with a
	 * course card whose chips all change.
	 */
	let { k }: { k: 'A' | 'B' | 'C' } = $props();
	const MINUTES = [15, 30, 45, 60, 90];
</script>

{#snippet itemChip(m: (typeof MATERIAL)[number])}
	<span class="item">
		{#if m.kind === 'photo'}<Thumb w={22} h={22} ramp="down" />{:else if m.kind === 'link'}<Globe />{:else}<FileText />{/if}
		<span>{m.name}</span>
	</span>
{/snippet}

{#if k === 'A'}
	<FlowPage title="Make a new course" hint="Three short steps. omp reads everything and builds it for you." width={1180} top={32}>
		<div class="a">
			<div class="blocks">
				<section class="block pk-pane">
					<header><span class="num">1</span><h2 class="pk-h2">What is it?</h2></header>
					<div class="two">
						<div class="field"><span class="pk-label">Name</span><span class="pk-input filled">{NEW_COURSE.code} {NEW_COURSE.title}</span></div>
						<div class="field">
							<span class="pk-label">Exam date</span>
							<span class="pk-input filled"><CalendarDays />Sun, Dec 20<span class="grow"></span><span class="pk-faint">12 days</span></span>
						</div>
					</div>
				</section>
				<section class="block pk-pane">
					<header><span class="num">2</span><h2 class="pk-h2">Your material</h2><span class="pk-faint aside">Files, photos of notes, links</span></header>
					<DropZone compact height={96} line="Drop files, photos or links" />
					<div class="items">
						{#each MATERIAL as m (m.name)}{@render itemChip(m)}{/each}
					</div>
				</section>
				<section class="block pk-pane">
					<header><span class="num">3</span><h2 class="pk-h2">How you study</h2></header>
					<div class="study">
						<div class="srow">
							<span class="pk-toggle on"></span>
							<span class="what"><span class="pk-h3">Short videos from YouTube</span><span class="pk-faint">A few per unit, picked by omp</span></span>
						</div>
						<div class="srow">
							<span class="what"><span class="pk-h3">Minutes a day</span><span class="pk-faint">Change it any day</span></span>
							<span class="mins">
								{#each MINUTES as n (n)}<span class="pk-chip" class:on={n === NEW_COURSE.minutes}>{n}</span>{/each}
							</span>
						</div>
					</div>
				</section>
			</div>
			<aside class="summary pk-pane">
				<span class="pk-label">Your course</span>
				<div class="sum-head">
					<h2 class="code">{NEW_COURSE.code}</h2>
					<p class="pk-soft">{NEW_COURSE.title}</p>
				</div>
				<dl>
					<div><dt class="pk-faint">Exam</dt><dd>{NEW_COURSE.examWords}</dd></div>
					<div><dt class="pk-faint">Material</dt><dd>3 files and 1 link</dd></div>
					<div><dt class="pk-faint">Videos</dt><dd>Short ones</dd></div>
					<div><dt class="pk-faint">Each day</dt><dd>{NEW_COURSE.minutes} minutes</dd></div>
				</dl>
				<p class="pk-soft note">omp builds your map in about five minutes. You can watch it grow.</p>
				<PkButton variant="primary" size="lg" wide>Build with omp</PkButton>
			</aside>
		</div>
	</FlowPage>
{:else if k === 'B'}
	<FlowPage title="What should omp read?" hint="Slides, notes, photos of the board, links. Anything helps." width={760} step={2} top={56}>
		<DropZone height={170} />
		<ul class="list pk-pane">
			{#each MATERIAL as m (m.name)}<MaterialRow {m} status={false} />{/each}
		</ul>
		{#snippet foot()}
			<PkButton variant="quiet" size="lg" icon={ArrowLeft}>Back</PkButton>
			<span class="grow"></span>
			<span class="pk-faint">Next: the exam</span>
			<PkButton variant="primary" size="lg">Next <ArrowRight /></PkButton>
		{/snippet}
	</FlowPage>
{:else}
	<FlowPage width={840} top={44}>
		<h1 class="ask">What are you studying?</h1>
		<div class="tell">
			<p class="typed">Calc III, MATH 251. Exam 2 is on Dec 20 and I can do about 45 minutes a day. Here are my slides and notes.</p>
			<div class="tell-foot">
				<span class="items">
					{#each MATERIAL.filter((m) => m.kind !== 'link') as m (m.name)}{@render itemChip(m)}{/each}
				</span>
				<span class="grow"></span>
				<span class="clip"><Paperclip /></span>
				<span class="send"><ArrowUp /></span>
			</div>
		</div>
		<div class="reply">
			<p class="says"><span class="pk-avatar omp">o</span><span><b>omp</b> <span class="pk-soft">Here’s the course I’d build. Tap any chip to change it.</span></span></p>
			<section class="card pk-pane">
				<header class="card-head">
					<h2 class="pk-h2">{NEW_COURSE.code} <span class="pk-soft">{NEW_COURSE.title}</span></h2>
				</header>
				<dl class="facts">
					<div>
						<dt class="pk-faint">Units</dt>
						<dd class="chips">
							{#each PROPOSED_UNITS as u (u)}<span class="pk-chip pick">{u}</span>{/each}
							<span class="pk-chip pick">+ 7 more</span>
						</dd>
					</div>
					<div><dt class="pk-faint">Exam</dt><dd class="chips"><span class="pk-chip pick">Exam 2 · Sun, Dec 20<ChevronDown /></span></dd></div>
					<div><dt class="pk-faint">Videos</dt><dd class="chips"><span class="pk-chip pick">Short ones from YouTube<ChevronDown /></span></dd></div>
					<div><dt class="pk-faint">Each day</dt><dd class="chips"><span class="pk-chip pick">45 minutes<ChevronDown /></span></dd></div>
					<div><dt class="pk-faint">Reads</dt><dd class="chips"><span class="pk-chip pick">Lecture 7 slides.pdf</span><span class="pk-chip pick">Notes p.12.jpg</span><span class="pk-chip pick">Syllabus.docx</span></dd></div>
				</dl>
				<footer class="card-foot">
					<span class="pk-faint">About five minutes to build.</span>
					<span class="grow"></span>
					<PkButton variant="quiet" size="lg">Start over</PkButton>
					<PkButton variant="primary" size="lg">Build with omp</PkButton>
				</footer>
			</section>
		</div>
	</FlowPage>
{/if}

<style>
	.grow {
		flex: 1;
	}
	/* A */
	.a {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 360px;
		gap: 20px;
		align-items: start;
	}
	.blocks {
		display: grid;
		gap: 12px;
	}
	.block {
		display: grid;
		gap: 16px;
		padding: 20px 24px 22px;
	}
	.block header {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.num {
		display: grid;
		place-items: center;
		inline-size: 28px;
		block-size: 28px;
		border-radius: 999px;
		background: var(--dx-ink);
		color: var(--dx-ground);
		font: 600 14px / 1 var(--pk-ui);
	}
	.aside {
		margin-inline-start: auto;
		font-size: 13.5px;
	}
	.two {
		display: grid;
		grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
		gap: 14px;
	}
	.field {
		display: grid;
		gap: 6px;
	}
	.field .pk-input {
		min-block-size: 42px;
		font-size: 15px;
	}
	.items {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.item {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		block-size: 32px;
		padding: 0 12px 0 6px;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-pane-2);
		font-size: 13px;
		white-space: nowrap;
	}
	.item > :global(svg) {
		inline-size: 15px;
		block-size: 15px;
		margin-inline-start: 4px;
		color: var(--dx-ink-3);
	}
	.item :global(.thumb) {
		border-radius: 999px;
	}
	.study {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 14px;
	}
	.srow {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.what {
		display: grid;
		gap: 2px;
		font-size: 13px;
	}
	.mins {
		display: flex;
		gap: 6px;
	}
	.mins .pk-chip {
		padding: 4px 12px;
		font-size: 13.5px;
	}
	.summary {
		display: grid;
		gap: 18px;
		padding: 24px;
	}
	.sum-head {
		display: grid;
		gap: 2px;
	}
	.code {
		margin: 0;
		font: 300 40px / 1.05 var(--pk-ui);
		letter-spacing: -0.02em;
	}
	.sum-head p {
		margin: 0;
	}
	dl {
		margin: 0;
		display: grid;
	}
	dl > div {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		padding: 10px 0;
		border-block-start: 1px solid var(--dx-line);
		font-size: 14px;
	}
	dd {
		margin: 0;
		text-align: end;
	}
	.note {
		margin: 0;
		font-size: 14px;
	}
	/* B */
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	/* C */
	.ask {
		margin: 0;
		text-align: center;
		font: 600 48px / 1.1 var(--pk-ui);
		letter-spacing: -0.025em;
	}
	.tell {
		display: grid;
		gap: 14px;
		padding: 18px 18px 14px 22px;
		border: 1px solid var(--dx-accent);
		border-radius: 14px;
		background: var(--dx-sunk);
		box-shadow: 0 0 0 4px color-mix(in oklch, var(--dx-accent) 12%, transparent);
	}
	.typed {
		margin: 0;
		font-size: 18px;
		line-height: 1.5;
	}
	.tell-foot {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.clip,
	.send {
		display: grid;
		place-items: center;
		inline-size: 36px;
		block-size: 36px;
		border-radius: 999px;
		color: var(--dx-ink-3);
	}
	.send {
		background: var(--dx-ink);
		color: var(--dx-ground);
	}
	.clip :global(svg),
	.send :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	.reply {
		display: grid;
		gap: 12px;
	}
	.says {
		margin: 0;
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 15px;
	}
	.omp {
		--tone: var(--dx-accent);
		inline-size: 26px;
		block-size: 26px;
		font: 600 14px / 1 var(--pk-word);
	}
	.card {
		display: grid;
	}
	.card-head {
		padding: 18px 22px 14px;
		border-block-end: 1px solid var(--dx-line);
	}
	.card-head .pk-soft {
		font-weight: 400;
	}
	.facts {
		padding: 4px 22px;
	}
	.facts > div {
		align-items: center;
		justify-content: flex-start;
		gap: 20px;
		padding: 11px 0;
	}
	.facts > div:first-child {
		border: 0;
	}
	.facts dt {
		inline-size: 72px;
		flex: none;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		text-align: start;
	}
	.pick {
		gap: 4px;
		padding: 4px 12px;
		border-style: dotted;
		border-color: var(--dx-line-3);
		color: var(--dx-ink);
		font-size: 13px;
	}
	.pick :global(svg) {
		inline-size: 14px;
		block-size: 14px;
		margin-inline-end: -3px;
		color: var(--dx-ink-3);
	}
	.card-foot {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 14px 16px 14px 22px;
		border-block-start: 1px solid var(--dx-line);
	}
</style>
