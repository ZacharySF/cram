<script lang="ts" module>
	/**
	 * The unit's goals: `tick` you tick each yourself; `strength` how well you know each, from your answers; `jump` a
	 * plain link to its part of the notes (none when no part covers it); `quiz` and `tutor` start a quiz or a lesson on
	 * it; `menu` asks which of the three; `top` a checklist across the page; `tucked` folded under one line.
	 */
	export type GoalsV = 'tick' | 'strength' | 'jump' | 'quiz' | 'tutor' | 'menu' | 'top' | 'tucked';
</script>

<script lang="ts">
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Check from '@lucide/svelte/icons/check';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import PencilLine from '@lucide/svelte/icons/pencil-line';
	import Markdown from '#lib/components/Markdown.svelte';
	import { BAND_LABEL, bandMask } from '#lib/components/exam/band.ts';
	import type { ReadinessBand } from '#lib/api/bindings.ts';
	import { GOALS } from './data.ts';

	let { v, label = true }: { v: GoalsV; label?: boolean } = $props();

	// what you ticked, and the goal whose quiz, lesson or menu is open: this mock's own, nothing is saved
	let ticked = $state<number[]>([0, 2]);
	let open = $state<number | null>(null);
	let folded = $state(true);
	const toggle = (i: number) => (open = open === i ? null : i);
	const counts = GOALS.reduce((c, g) => ((c[g.band] += 1), c), { strong: 0, shaky: 0, notStarted: 0 } as Record<ReadinessBand, number>);
	const countLine = [`${counts.strong} strong`, `${counts.shaky} shaky`, `${counts.notStarted} new`].filter((s) => !s.startsWith('0 ')).join(' · ');
</script>

{#snippet band(b: ReadinessBand)}
	<span class="band" class:none={b === 'notStarted'} style:mask={bandMask(b)} title={BAND_LABEL[b]}></span>
{/snippet}

{#snippet text(t: string)}<span class="t"><Markdown text={t} inline /></span>{/snippet}

<div class="goals {v}">
	{#if v === 'tucked'}
		<button type="button" class="fold" aria-expanded={!folded} onclick={() => (folded = !folded)}>
			<ChevronRight class={folded ? '' : 'down'} />Goals · {GOALS.length}
		</button>
	{:else if label}
		<span class="dx-label head"
			>Goals{#if v === 'tick'}<span class="count">{ticked.length} of {GOALS.length}</span>{:else if v === 'strength' || v === 'top' || v === 'menu'}<span class="count"
					>{countLine}</span
				>{/if}</span
		>
	{/if}

	{#if v !== 'tucked' || !folded}
		<ul>
			{#each GOALS as g, i (i)}
				<li>
					{#if v === 'tick'}
						{@const on = ticked.includes(i)}
						<button type="button" class="row" class:on aria-pressed={on} onclick={() => (ticked = on ? ticked.filter((x) => x !== i) : [...ticked, i])}>
							<span class="box">{#if on}<Check />{/if}</span>{@render text(g.text)}
						</button>
					{:else if v === 'strength' || v === 'top'}
						{#if g.part}<a class="row" href="#{g.part}">{@render band(g.band)}{@render text(g.text)}</a>
						{:else}<span class="row">{@render band(g.band)}{@render text(g.text)}</span>{/if}
					{:else if v === 'jump' || v === 'tucked'}
						{#if g.part}<a class="row link" href="#{g.part}">{@render text(g.text)}<span class="at">§{g.part.split('-')[1]}</span></a>
						{:else}<span class="row plain">{@render text(g.text)}<span class="at">not in the notes</span></span>{/if}
					{:else}
						<button type="button" class="row" aria-expanded={open === i} onclick={() => toggle(i)}>
							{#if v === 'menu'}{@render band(g.band)}{:else if v === 'quiz'}<PencilLine class="ic" />{:else}<GraduationCap class="ic" />{/if}{@render text(g.text)}
						</button>
						{#if open === i}
							<div class="pop dx-pane dx-raised">
								{#if v === 'quiz'}
									<span>5 questions on this goal</span><button type="button" class="go">Start</button>
								{:else if v === 'tutor'}
									<span>A short lesson on this goal, in the dock</span><button type="button" class="go">Start</button>
								{:else}
									{#if g.part}<a href="#{g.part}" class="opt"><BookOpen />Read it</a>{/if}
									<button type="button" class="opt"><PencilLine />Quiz me on it</button>
									<button type="button" class="opt"><GraduationCap />Learn it</button>
								{/if}
							</div>
						{/if}
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.goals {
		display: grid;
		gap: 8px;
		font-size: 13px;
		min-inline-size: 0;
	}
	.head {
		display: flex;
		justify-content: space-between;
		gap: 8px;
	}
	.count {
		color: var(--dx-ink-3);
		text-transform: none;
		letter-spacing: 0;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 4px;
	}
	li {
		position: relative;
	}
	.row {
		display: flex;
		align-items: baseline;
		gap: 9px;
		inline-size: 100%;
		padding: 4px 6px;
		margin-inline: -6px;
		border: 0;
		border-radius: var(--dx-r);
		background: none;
		color: var(--dx-ink-2);
		font: inherit;
		line-height: 1.4;
		text-align: start;
		text-decoration: none;
		cursor: pointer;
	}
	button.row:hover,
	a.row:hover {
		color: var(--dx-ink);
		background: var(--dx-sunk);
	}
	span.row {
		cursor: default;
	}
	.t {
		flex: 1;
		min-inline-size: 0;
	}
	.box {
		flex: none;
		display: grid;
		place-items: center;
		inline-size: 14px;
		block-size: 14px;
		border: 1px solid var(--dx-line-3);
		border-radius: 3px;
		transform: translateY(2px);
	}
	.on .box {
		border-color: var(--dx-accent);
		background: var(--dx-accent);
		color: var(--dx-ground);
	}
	.box :global(svg) {
		inline-size: 11px;
		block-size: 11px;
		stroke-width: 3;
	}
	.on {
		color: var(--dx-ink-3);
	}
	.band {
		flex: none;
		inline-size: 11px;
		block-size: 11px;
		background: var(--dx-accent);
		transform: translateY(1px);
	}
	.band.none {
		background: none;
		border: 1px solid var(--dx-line-3);
	}
	.row :global(.ic) {
		flex: none;
		inline-size: 13px;
		block-size: 13px;
		color: var(--dx-ink-3);
		transform: translateY(2px);
	}
	.link {
		color: var(--dx-ink-2);
	}
	.plain {
		color: var(--dx-ink-3);
	}
	.at {
		flex: none;
		font: 11px var(--dx-mono);
		color: var(--dx-accent-ink);
	}
	.plain .at {
		color: var(--dx-ink-3);
	}
	.pop {
		position: relative;
		z-index: 3;
		display: grid;
		gap: 2px;
		margin: 4px 0 6px;
		padding: 8px;
		font-size: 13px;
	}
	.quiz .pop,
	.tutor .pop {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	.go {
		padding: 4px 10px;
		border: 1px solid var(--dx-ink);
		background: var(--dx-ink);
		color: var(--dx-ground);
		font: 12px var(--dx-mono);
		cursor: pointer;
	}
	.opt {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 5px 6px;
		border: 0;
		background: none;
		color: var(--dx-ink-2);
		font: inherit;
		text-align: start;
		text-decoration: none;
		cursor: pointer;
	}
	.opt:hover {
		background: var(--dx-sunk);
		color: var(--dx-ink);
	}
	.opt :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.fold {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 4px 0;
		border: 0;
		background: none;
		color: var(--dx-ink-2);
		font: 12px var(--dx-mono);
		cursor: pointer;
	}
	.fold :global(svg) {
		inline-size: 14px;
		block-size: 14px;
		transition: transform 0.15s;
	}
	.fold :global(svg.down) {
		transform: rotate(90deg);
	}
	/* across the page: two columns of goals, bigger */
	.top ul {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 4px 28px;
	}
	.top {
		font-size: 14px;
	}
</style>
