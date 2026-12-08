<script lang="ts">
	import Lock from '@lucide/svelte/icons/lock';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import PkFrame from '../../picked/PkFrame.svelte';
	import { MY_COURSES } from '../people.ts';
	import NewCourseCheck from './NewCourseCheck.svelte';

	/**
	 * q19 A: one “Show on my profile” toggle in the new course flow, off by default; every private course carries a
	 * lock wherever it is listed (here, your courses on home).
	 */
	const TONES: Record<string, string> = { 'MATH 251': 'var(--dx-a3)', 'ECEN 214': 'var(--dx-accent)', 'CHEM 107': 'var(--dx-a2)', 'OCEN 261': 'var(--dx-a1)' };
	const LIST = [...MY_COURSES.map((c) => ({ code: c.code, title: c.title, shown: c.visibility !== 'private', meta: `${c.units} units` })), { code: 'OCEN 261', title: 'Fluid Mechanics', shown: false, meta: 'Building…' }];
</script>

<PkFrame>
	<div class="page">
		<header class="bar"><span class="pk-word">cram<span class="bang">!</span></span></header>
		<div class="cols">
			<div class="col">
				<span class="pk-label cap">In the new course flow</span>
				<NewCourseCheck>
					{#snippet who()}
						<div class="toggle-row">
							<div class="words">
								<span class="pk-h3">Show on my profile</span>
								<span class="pk-faint">Off: only you see this course. Turn it on to let friends find it on your profile.</span>
							</div>
							<span class="pk-toggle"></span>
						</div>
					{/snippet}
				</NewCourseCheck>
			</div>

			<div class="col">
				<span class="pk-label cap">Everywhere a course is listed</span>
				<section class="list pk-pane">
					<h2 class="pk-h2">Your courses</h2>
					<ul>
						{#each LIST as c (c.code)}
							<li style:--tone={TONES[c.code]}>
								<span class="pk-dot"></span>
								<span class="name">
									<span class="code">{c.code}{#if !c.shown}<span class="lock" title="Only you"><Lock /></span>{/if}</span>
									<span class="pk-faint">{c.title} · {c.meta}</span>
								</span>
								<ArrowRight />
							</li>
						{/each}
					</ul>
					<p class="pk-faint key"><Lock />Private: only you see it. Everything else shows on your profile.</p>
				</section>
			</div>
		</div>
	</div>
</PkFrame>

<style>
	.page {
		block-size: 100%;
		display: grid;
		grid-template-rows: 64px minmax(0, 1fr);
		padding: 0 48px;
	}
	.bar {
		display: flex;
		align-items: center;
	}
	.cols {
		display: grid;
		grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
		gap: 40px;
		padding-block-start: 120px;
		align-items: start;
	}
	.col {
		display: grid;
		gap: 12px;
	}
	.cap {
		padding-inline-start: 4px;
	}
	.toggle-row {
		display: flex;
		align-items: center;
		gap: 24px;
		padding: 16px 18px;
		border-radius: 14px;
		background: var(--dx-sunk);
	}
	.words {
		flex: 1;
		display: grid;
		gap: 4px;
	}
	.words .pk-faint {
		font-size: 13.5px;
	}
	.toggle-row .pk-toggle {
		inline-size: 44px;
		block-size: 24px;
	}
	.toggle-row .pk-toggle::after {
		inline-size: 20px;
		block-size: 20px;
	}
	.list {
		display: grid;
		gap: 16px;
		padding: 28px 28px 22px;
		background: var(--dx-pane-solid, var(--dx-pane));
	}
	ul {
		display: grid;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 14px 4px;
		border-block-start: 1px solid var(--dx-line);
	}
	li > :global(svg) {
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-ink-3);
	}
	.name {
		flex: 1;
		display: grid;
		gap: 2px;
		font-size: 13.5px;
	}
	.code {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font: 600 16px / 1.25 var(--pk-ui);
	}
	.lock {
		display: inline-grid;
		place-items: center;
		inline-size: 22px;
		block-size: 22px;
		border-radius: 999px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-2);
		color: var(--dx-ink-2);
	}
	.lock :global(svg) {
		inline-size: 12px;
		block-size: 12px;
	}
	.key {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		font-size: 13px;
	}
	.key :global(svg) {
		inline-size: 13px;
		block-size: 13px;
	}
</style>
