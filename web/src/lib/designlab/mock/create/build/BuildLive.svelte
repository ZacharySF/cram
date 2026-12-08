<script lang="ts">
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Loader from '#lib/dx/Loader.svelte';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import { COURSE, UNITS } from '../../data.ts';
	import BuildMap from './BuildMap.svelte';
	import { FOUND, JUST, NEXT } from './build.ts';

	/**
	 * q12 C: the course's map filling in live as units appear (newest lit, next slot dashed), and the tutor in a
	 * column beside it talking you through what it found, with the units it names as chips.
	 */
	const title = (id: string) => UNITS.find((u) => u.id === id)!.title;
	const SAID = [
		{ text: 'I’ve read your syllabus and chapters 12–16. Exam 2 covers 12 to 14, so I’m starting there.' },
		{ text: 'Three units on the geometry of space first. You’ll need them for everything after.', units: ['u1', 'u2', 'u3'] },
		{ text: 'Your notes spend a lot of time on vector functions, so Curves gets a module of its own.', units: ['u4'] },
		{ text: 'Partial derivatives look like the heart of Exam 2: they’re in 6 of the 9 questions on last year’s paper. Chain rule just went in after them.', units: ['u6', 'u7'] }
	];
</script>

<PkFrame>
	<div class="page">
		<header class="top">
			<span class="pk-word mark">cram<span class="bang">!</span></span>
			<span class="course"><span class="pk-h2">{COURSE.code}</span><span class="pk-soft">{COURSE.title}</span></span>
			<span class="pk-chip on"><Loader kind="spiral" size={12} label="Building" />Building · {FOUND.length} units so far</span>
			<span class="grow"></span>
			<PkButton variant="quiet">Back to my courses</PkButton>
		</header>

		<main class="main">
			<section class="board pk-pane" aria-label="Map">
				<BuildMap shown={FOUND} fresh={JUST} next={NEXT} pad={56} />
			</section>

			<aside class="tutor pk-pane" aria-label="Tutor">
				<header class="head">
					<span class="pk-avatar" style:--tone="var(--dx-accent)">t</span>
					<span class="who"><span class="pk-h3">Tutor</span><span class="pk-faint">Telling you what it finds</span></span>
				</header>
				<div class="log">
					{#each SAID as m, i (i)}
						<article class="msg">
							<p>{m.text}</p>
							{#if m.units}
								<div class="chips">
									{#each m.units as u (u)}<span class="pk-chip" class:on={JUST.includes(u)}><span class="pk-dot"></span>{title(u)}</span>{/each}
								</div>
							{/if}
						</article>
					{/each}
					<p class="working pk-faint"><Loader kind="scan" size={14} label="Working" /> Looking for the next unit…</p>
				</div>
				<footer class="compose">
					<div class="pk-input field">
						<span class="hold">Ask, or tell it what to leave out…</span>
						<PkButton variant="primary" size="sm" icon={ArrowUp}>Send</PkButton>
					</div>
				</footer>
			</aside>
		</main>
	</div>
</PkFrame>

<style>
	.page {
		block-size: 100%;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		gap: 14px;
		padding: 18px 24px 24px;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 18px;
		min-block-size: 44px;
	}
	.mark {
		font-size: 30px;
	}
	.course {
		display: flex;
		align-items: baseline;
		gap: 10px;
		padding-inline-start: 18px;
		border-inline-start: 1px solid var(--dx-line-2);
		font-size: 14px;
	}
	.pk-chip {
		gap: 8px;
		padding: 4px 12px;
		font-size: 12.5px;
	}
	.grow {
		flex: 1;
	}
	.main {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 420px;
		gap: var(--dx-gap);
		min-block-size: 0;
	}
	.board {
		position: relative;
		background: oklch(0.1 var(--dx-c) var(--dx-h) / 0.88);
	}
	.tutor {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		min-block-size: 0;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 14px 18px;
		border-block-end: 1px solid var(--dx-line);
	}
	.who {
		display: grid;
		font-size: 13px;
	}
	.log {
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 20px;
		padding: 20px 22px;
		overflow: hidden;
		font-size: 15px;
		line-height: 1.55;
	}
	.msg {
		display: grid;
		gap: 10px;
	}
	.msg p {
		margin: 0;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.working {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 0;
		font-size: 13.5px;
	}
	.compose {
		padding: 12px;
		border-block-start: 1px solid var(--dx-line);
	}
	.field {
		min-block-size: 44px;
		padding: 0 6px 0 14px;
	}
	.hold {
		flex: 1;
	}
</style>
