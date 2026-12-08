<script lang="ts">
	import Camera from '@lucide/svelte/icons/camera';
	import Check from '@lucide/svelte/icons/check';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import FileText from '@lucide/svelte/icons/file-text';
	import Link from '@lucide/svelte/icons/link';
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import Phone from '../../picked/Phone.svelte';
	import { COURSE } from '../../data.ts';
	import Keyboard from './Keyboard.svelte';
	import PagePhoto from './PagePhoto.svelte';

	/**
	 * q13 A: the whole New course flow on the phone, one question per screen, progress dots at the top and the one
	 * Next button low in thumb reach (above the keyboard when it is up). Three of the four steps side by side: the
	 * name, the material (camera first), and the check before building.
	 */
	const SUMMARY = [
		{ label: 'Course', value: `${COURSE.code} · ${COURSE.title}` },
		{ label: 'Exam', value: 'Exam 2 · Sun, Dec 20 · 12 days' },
		{ label: 'Material', value: '2 photos and the syllabus' },
		{ label: 'Each day', value: '45 minutes' },
		{ label: 'Videos', value: 'Short ones' }
	];
</script>

{#snippet top(step: number)}
	<div class="bar">
		<span class="back" class:hide={step === 1}><ChevronLeft /></span>
		<span class="dots" aria-label={`Step ${step} of 4`}>{#each [1, 2, 3, 4] as d (d)}<i class:on={d === step} class:past={d < step}></i>{/each}</span>
		<span class="pk-faint count">{step} of 4</span>
	</div>
{/snippet}

<PkFrame>
	<div class="row-phones">
		<Phone scale={0.9} label="1 · The name">
			<div class="screen">
				{@render top(1)}
				<div class="ask">
					<h2 class="q">What are you studying?</h2>
					<div class="pk-input filled focus big">{COURSE.code}<i class="caret"></i></div>
					<p class="pk-faint hint">A course code or a name. You can change it later.</p>
				</div>
				<div class="next above-kb"><PkButton variant="primary" size="lg" wide>Next</PkButton></div>
				<Keyboard />
			</div>
		</Phone>

		<Phone scale={0.9} label="2 · Your material">
			<div class="screen">
				{@render top(2)}
				<div class="ask">
					<h2 class="q">Add your material</h2>
					<div class="camera">
						<span class="lens"><Camera /></span>
						<span class="pk-h3">Take photos of pages</span>
						<span class="pk-faint">Notes, handouts, the whiteboard</span>
					</div>
					<div class="doors">
						<PkButton icon={Paperclip}>Choose files</PkButton>
						<PkButton icon={Link}>Paste a link</PkButton>
					</div>
					<ul class="added">
						<li><span class="thumb"><PagePhoto seed={2} /></span><span class="name">Photo of notes</span><span class="ok"><Check /></span></li>
						<li><span class="thumb"><PagePhoto seed={5} /></span><span class="name">Photo of notes</span><span class="ok"><Check /></span></li>
						<li><span class="thumb doc"><FileText /></span><span class="name">MATH 251 syllabus.pdf</span><span class="ok"><Check /></span></li>
					</ul>
				</div>
				<div class="next"><PkButton variant="primary" size="lg" wide>Next</PkButton></div>
			</div>
		</Phone>

		<Phone scale={0.9} label="4 · Ready to build">
			<div class="screen">
				{@render top(4)}
				<div class="ask">
					<h2 class="q">Ready to build</h2>
					<dl class="sum pk-pane">
						{#each SUMMARY as s (s.label)}
							<div class="line">
								<dt class="pk-label">{s.label}</dt>
								<dd>{s.value}</dd>
								<span class="change">Change</span>
							</div>
						{/each}
					</dl>
					<p class="pk-soft hint">omp reads everything and builds your map. It takes about 4 minutes, and we’ll let you know.</p>
				</div>
				<div class="next"><PkButton variant="primary" size="lg" wide>Build with omp</PkButton></div>
			</div>
		</Phone>
	</div>
</PkFrame>

<style>
	.row-phones {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 56px;
		block-size: 100%;
	}
	.screen {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
	}
	.bar {
		display: grid;
		grid-template-columns: 44px 1fr 44px;
		align-items: center;
		block-size: 48px;
		padding: 0 14px;
	}
	.back {
		display: grid;
		place-items: center;
		inline-size: 36px;
		block-size: 36px;
		color: var(--dx-ink-2);
	}
	.back.hide {
		visibility: hidden;
	}
	.back :global(svg) {
		inline-size: 22px;
		block-size: 22px;
	}
	.dots {
		display: flex;
		justify-content: center;
		gap: 6px;
	}
	.dots i {
		inline-size: 7px;
		block-size: 7px;
		border-radius: 999px;
		background: var(--dx-line-3);
	}
	.dots i.past {
		background: var(--dx-ink-3);
	}
	.dots i.on {
		inline-size: 22px;
		background: var(--dx-accent);
	}
	.count {
		justify-self: end;
		font-size: 12.5px;
	}
	.ask {
		display: flex;
		flex-direction: column;
		gap: 18px;
		padding: 28px 24px 0;
		min-block-size: 0;
	}
	.q {
		margin: 0 0 6px;
		font: 600 30px / 1.15 var(--pk-ui);
		letter-spacing: -0.02em;
	}
	.big {
		min-block-size: 56px;
		padding: 0 16px;
		font-size: 20px;
		border-radius: 10px;
	}
	.caret {
		inline-size: 2px;
		block-size: 24px;
		margin-inline-start: -6px;
		background: var(--dx-accent);
	}
	.hint {
		margin: 0;
		font-size: 14px;
	}
	.next {
		padding: 12px 20px 40px;
	}
	.next :global(.btn) {
		block-size: 54px;
		font-size: 17px;
	}
	.above-kb {
		position: absolute;
		inset-inline: 0;
		inset-block-end: 264px;
		z-index: 4;
		padding-block-end: 12px;
	}
	.camera {
		display: grid;
		justify-items: center;
		gap: 6px;
		padding: 26px 16px 22px;
		border: 1px solid var(--dx-accent);
		border-radius: 16px;
		background: color-mix(in oklch, var(--dx-accent) 10%, var(--dx-sunk));
		text-align: center;
		font-size: 13.5px;
	}
	.lens {
		display: grid;
		place-items: center;
		inline-size: 60px;
		block-size: 60px;
		margin-block-end: 6px;
		border-radius: 999px;
		background: var(--dx-ink);
		color: var(--dx-ground);
	}
	.lens :global(svg) {
		inline-size: 28px;
		block-size: 28px;
	}
	.doors {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	.doors :global(.btn) {
		block-size: 44px;
	}
	.added {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane);
	}
	.added li {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 8px 12px 8px 8px;
		border-block-start: 1px solid var(--dx-line);
		font-size: 14px;
	}
	.added li:first-child {
		border: 0;
	}
	.thumb {
		display: grid;
		place-items: center;
		inline-size: 36px;
		block-size: 44px;
		overflow: hidden;
		border-radius: 4px;
		background: var(--dx-sunk);
		color: var(--dx-ink-3);
		flex: none;
	}
	.thumb :global(svg) {
		inline-size: 100%;
		block-size: 100%;
	}
	.thumb.doc :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	.name {
		flex: 1;
		min-inline-size: 0;
	}
	.ok {
		display: grid;
		place-items: center;
		inline-size: 22px;
		block-size: 22px;
		border-radius: 999px;
		background: var(--dx-accent);
		color: var(--dx-ground);
	}
	.ok :global(svg) {
		inline-size: 14px;
		block-size: 14px;
		stroke-width: 3;
	}
	.sum {
		margin: 0;
		display: grid;
	}
	.line {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 2px 12px;
		padding: 12px 14px;
		border-block-start: 1px solid var(--dx-line);
	}
	.line:first-child {
		border: 0;
	}
	.line dt {
		grid-column: 1;
	}
	.line dd {
		grid-column: 1;
		margin: 0;
		font-size: 15px;
	}
	.change {
		grid-column: 2;
		grid-row: 1 / span 2;
		align-self: center;
		color: var(--dx-accent-ink);
		font-size: 13.5px;
	}
</style>
