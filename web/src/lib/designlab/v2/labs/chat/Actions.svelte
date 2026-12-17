<script lang="ts" module>
	export type ActionV = 'text' | 'card' | 'buttons' | 'chips' | 'sticky' | 'link' | 'tray' | 'tile' | 'status';
</script>

<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ClipboardList from '@lucide/svelte/icons/clipboard-list';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import Agent from './Agent.svelte';
	import Bar from './Bar.svelte';
	import Box from './Box.svelte';
	import Btn from './Btn.svelte';
	import Pane from './Pane.svelte';
	import You from './You.svelte';
	import { QUIZ } from './data.ts';

	/** “load up the quiz for me so i can take it”, answered with the quiz offered as `v`. Live: Start does start. */
	let { v, lift = false }: { v: ActionV; lift?: boolean } = $props();

	let started = $state(false);
	let trayOpen = $state(true);
	const start = () => (started = true);
</script>

{#snippet startBtn(kind: 'primary' | 'secondary' = 'primary')}
	<Btn {kind} small onclick={start}>{#if started}Opening…{:else}<Play /> Start{/if}</Btn>
{/snippet}

<Pane {lift}>
	{#snippet head()}
		<Bar />
		{#if v === 'tray'}
			<div class="tray">
				<button type="button" class="pill" onclick={() => (trayOpen = !trayOpen)}>Made in this chat <b>2</b><ChevronDown size={12} /></button>
				{#if trayOpen}
					<div class="menu">
						<p><ListChecks size={13} /><span>{QUIZ.title}</span><em>ready</em>{@render startBtn('secondary')}</p>
						<p><ClipboardList size={13} /><span>Plan to the final</span><em>4 weeks</em><Btn small>Open</Btn></p>
					</div>
				{/if}
			</div>
		{/if}
	{/snippet}
	<Agent><p>The diagnostic quiz is still today’s first step.</p></Agent>
	<You text="load up the quiz for me so i can take it" />
	{#if v === 'text'}
		<Agent>
			<p>I can’t open it for you. To take it, click the line <b>“Practice: Computing limits + 8 more”</b> in my first reply.</p>
		</Agent>
	{:else if v === 'link'}
		<Agent>
			<p>Here it is: <button type="button" class="inl" onclick={start}>{started ? 'Opening…' : `${QUIZ.title}`}<ArrowRight size={13} /></button>, {QUIZ.count} questions, about {QUIZ.minutes} minutes.</p>
		</Agent>
	{:else}
		<Agent>
			<p>{v === 'status' ? 'Writing it now; it’s yours in a moment.' : 'Here it is.'}</p>
			{#if v === 'card'}
				<article class="card">
					<ListChecks size={18} />
					<div class="what">
						<p class="t">{QUIZ.title}</p>
						<p class="s">{QUIZ.count} questions · ~{QUIZ.minutes} min · <span class="ok">ready</span></p>
					</div>
					{@render startBtn()}
				</article>
			{:else if v === 'buttons'}
				<div class="row">{@render startBtn()}<Btn small>See the plan</Btn></div>
			{:else if v === 'tile'}
				<button type="button" class="tile" onclick={start}>
					<span class="tt">{QUIZ.title}</span>
					<span class="ts">{QUIZ.count} questions · ~{QUIZ.minutes} min</span>
					<span class="tg">{started ? 'Opening…' : 'Start ›'}</span>
				</button>
			{:else if v === 'status'}
				<article class="card">
					<ListChecks size={18} />
					<div class="what">
						<p class="t">{QUIZ.title}</p>
						<p class="s">Writing · <span class="count">12</span> of {QUIZ.count}</p>
						<div class="meter"><span></span></div>
					</div>
					<Btn small off>Start</Btn>
				</article>
			{/if}
		</Agent>
	{/if}
	{#snippet foot()}
		<div class="col">
			{#if v === 'chips'}
				<div class="chips">
					<button type="button" class="chip" onclick={start}><Play size={11} /> {started ? 'Opening…' : 'Start the quiz'}</button>
					<button type="button" class="chip">Drill me here instead</button>
					<button type="button" class="chip">Show the plan</button>
				</div>
			{:else if v === 'sticky'}
				<div class="sticky">
					<span class="dot"></span>
					<span class="st">{QUIZ.title} · ready</span>
					{@render startBtn()}
				</div>
			{/if}
			<Box />
		</div>
	{/snippet}
</Pane>

<style>
	.col {
		display: grid;
		gap: 8px;
	}
	.card {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 12px;
		background: var(--dx-pane-2);
		border: 1px solid color-mix(in oklch, var(--dx-accent) 45%, var(--dx-line-2));
		color: var(--dx-ink-2);
	}
	.what {
		flex: 1;
		display: grid;
		gap: 2px;
		min-inline-size: 0;
	}
	.t {
		font-weight: 600;
		font-size: 14.5px;
		color: var(--dx-ink);
	}
	.s {
		font: 11.5px/1.4 var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.ok {
		color: var(--dx-accent-ink);
	}
	.meter {
		block-size: 5px;
		margin-block-start: 4px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line);
	}
	.meter span {
		display: block;
		block-size: 100%;
		inline-size: 60%;
		background: var(--dx-accent);
		mask: var(--d10) 0 0 / 4px 4px;
		animation: grow 6s linear infinite;
	}
	@keyframes grow {
		from {
			inline-size: 20%;
		}
		to {
			inline-size: 95%;
		}
	}
	.row {
		display: flex;
		gap: 6px;
	}
	.inl {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 0 6px;
		background: color-mix(in oklch, var(--dx-accent) 12%, transparent);
		border: 1px solid color-mix(in oklch, var(--dx-accent) 50%, transparent);
		border-radius: var(--dx-r-sm);
		color: var(--dx-accent-ink);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}
	.tile {
		position: relative;
		isolation: isolate;
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 2px 12px;
		padding: 14px 14px 18px;
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line-2);
		border-radius: 0;
		color: var(--dx-ink);
		text-align: start;
		cursor: pointer;
	}
	.tile::after {
		content: '';
		position: absolute;
		z-index: -1;
		inset: 62% 0 0;
		background: linear-gradient(90deg, var(--dx-a1), var(--dx-a2), var(--dx-a3));
		mask: var(--d4) 0 0 / 4px 4px;
		opacity: 0.7;
	}
	.tt {
		font: 18px/1.2 var(--dx-pixel);
	}
	.ts {
		grid-row: 2;
		font: 11.5px/1.4 var(--dx-mono);
		color: var(--dx-ink-2);
	}
	.tg {
		grid-row: span 2;
		align-self: center;
		padding: 6px 12px;
		background: var(--dx-ink);
		color: var(--dx-ground);
		font: 600 12px/1 var(--dx-mono);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-block-size: 26px;
		padding: 0 10px;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r-sm);
		color: var(--dx-ink-2);
		font: 12px/1 var(--dx-mono);
		cursor: pointer;
	}
	.chip:first-child {
		color: var(--dx-ink);
		border-color: color-mix(in oklch, var(--dx-accent) 55%, transparent);
	}
	.sticky {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 6px 6px 6px 12px;
		background: var(--dx-pane-2);
		border: 1px solid color-mix(in oklch, var(--dx-accent) 45%, var(--dx-line-2));
		font: 12px/1 var(--dx-mono);
	}
	.dot {
		inline-size: 6px;
		block-size: 6px;
		background: var(--dx-accent);
	}
	.st {
		flex: 1;
	}
	.tray {
		position: relative;
		display: flex;
		justify-content: flex-end;
		padding: 5px 10px;
		background: var(--dx-pane-solid);
		border-block-end: 1px solid var(--dx-line);
	}
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 3px 8px;
		background: var(--dx-sunk);
		border: 1px solid color-mix(in oklch, var(--dx-accent) 45%, var(--dx-line-2));
		border-radius: var(--dx-r-sm);
		color: var(--dx-ink-2);
		font: 11.5px/1.2 var(--dx-mono);
		cursor: pointer;
	}
	.pill b {
		color: var(--dx-accent-ink);
		font-weight: 500;
	}
	.menu {
		position: absolute;
		z-index: 3;
		inset-block-start: calc(100% + 4px);
		inset-inline-end: 10px;
		display: grid;
		gap: 2px;
		inline-size: 320px;
		padding: 5px;
		background: var(--dx-pane-2);
		border: 1px solid var(--dx-line-2);
		box-shadow: 0 18px 48px -12px oklch(0 0 0 / 0.6);
	}
	.menu p {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 5px 6px;
		font-size: 13px;
	}
	.menu span {
		flex: 1;
	}
	.menu em {
		font: normal 11px var(--dx-mono);
		color: var(--dx-ink-3);
	}
</style>
