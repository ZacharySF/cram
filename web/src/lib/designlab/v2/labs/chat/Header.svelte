<script lang="ts" module>
	export type HeaderV = 'tabs' | 'title' | 'crumbs' | 'roles' | 'rail' | 'float' | 'rows' | 'bottom';
</script>

<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import Plus from '@lucide/svelte/icons/plus';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Columns2 from '@lucide/svelte/icons/columns-2';
	import Maximize2 from '@lucide/svelte/icons/maximize-2';
	import Agent from './Agent.svelte';
	import Box from './Box.svelte';
	import Pane from './Pane.svelte';
	import You from './You.svelte';
	import { COURSE } from './data.ts';

	/**
	 * The bar over a chat in style `v`, twice: the dock at full screen on top, the side dock beside a course page
	 * below. Live: tabs switch.
	 */
	let { v, lift = false }: { v: HeaderV; lift?: boolean } = $props();

	const TABS = [
		{ t: 'Questions', r: 'G' },
		{ t: 'Chain rule', r: 'T' },
		{ t: 'Map edits', r: 'B' }
	];
	let on = $state(0);
	const tone = (r: string) => (r === 'T' ? 'var(--dx-accent)' : r === 'G' ? 'var(--dx-a3)' : 'var(--dx-a2)');
</script>

{#snippet icons(full: boolean, add = true)}
	{#if add}<span class="ic"><Plus size={14} /></span>{/if}
	<span class="ic"><Columns2 size={14} /></span>
	<span class="ic" class:pressed={full}><Maximize2 size={14} /></span>
{/snippet}

{#snippet tabs(roles: boolean)}
	<span class="tabs">
	{#each TABS as x, i (x.t)}
		<button type="button" class="tab" class:on={on === i} onclick={() => (on = i)}>
			{#if roles}<span class="tile" style:background={tone(x.r)}>{x.r}</span>{/if}{x.t}<X size={11} />
		</button>
	{/each}
	</span>
{/snippet}

{#snippet all()}
	<span class="pick">All chats <b>6</b><ChevronDown size={12} /></span>
{/snippet}

{#snippet crumbs(narrow: boolean)}
	<span class="crumbs">
		{#if !narrow}<span>{COURSE}</span><i>›</i>{/if}<span>Limits</span><i>›</i><b>{TABS[on].t}</b><ChevronDown size={13} />
	</span>
	<span class="chip">Guide</span>
{/snippet}

{#snippet bar(narrow: boolean)}
	{#if v === 'tabs'}
		<div class="bar">{@render tabs(false)}<span class="ic"><Plus size={14} /></span><span class="grow"></span>{@render all()}{@render icons(!narrow, false)}</div>
	{:else if v === 'title'}
		<div class="bar"><b class="title">{TABS[on].t}</b><ChevronDown size={14} /><span class="chip">Guide</span><span class="grow"></span>{@render icons(!narrow)}</div>
	{:else if v === 'crumbs'}
		<div class="bar">{@render crumbs(narrow)}<span class="grow"></span>{@render icons(!narrow)}</div>
	{:else if v === 'roles'}
		<div class="bar">{@render tabs(true)}<span class="ic"><Plus size={14} /></span><span class="grow"></span>{@render all()}{@render icons(!narrow, false)}</div>
	{:else if v === 'rail'}
		<div class="bar"><b class="title">{TABS[on].t}</b><span class="chip">Guide</span><span class="grow"></span>{#if narrow}{@render all()}{/if}{@render icons(!narrow)}</div>
	{:else if v === 'rows'}
		<div class="bar">{@render crumbs(narrow)}<span class="grow"></span>{@render all()}{@render icons(!narrow, false)}</div>
		<div class="bar sub">{@render tabs(false)}<span class="ic"><Plus size={14} /></span></div>
	{/if}
{/snippet}

{#snippet chat(narrow: boolean)}
	{#if v === 'float'}
		<div class="float">
			<span class="ghost">{TABS[on].t}</span><span class="grow"></span>
			{@render all()}{@render icons(!narrow)}
		</div>
	{/if}
	<Agent><p>Limits first: most of your recent mistakes are there, and everything after builds on them.</p></Agent>
	<You text="ok, what about the chain rule?" />
	<Agent><p>That’s week two. I’ll ask the tutor to open a lesson on it when you get there.</p></Agent>
{/snippet}

{#snippet bottomFoot(narrow: boolean)}
	<div class="bfoot">
		<div class="fcol"><Box /></div>
		<div class="bar low">{@render tabs(false)}<span class="ic"><Plus size={14} /></span><span class="grow"></span>{@render all()}{@render icons(!narrow, false)}</div>
	</div>
{/snippet}

<div class="both">
	<div class="full">
		{#if v === 'rail'}
			<Pane {lift} raw box={false}>
				{#snippet head()}{@render bar(false)}{/snippet}
				<div class="railed">
					<nav class="rail">
						<p class="k">Guide</p>
						<button type="button" class:on={on === 0} onclick={() => (on = 0)}>Questions</button>
						<p class="k">Tutor</p>
						<button type="button" class:on={on === 1} onclick={() => (on = 1)}>Chain rule</button>
						<button type="button">Limits review</button>
						<p class="k">Builder</p>
						<button type="button" class:on={on === 2} onclick={() => (on = 2)}>Map edits</button>
					</nav>
					<div class="colwrap">
						<div class="msgs">{@render chat(false)}</div>
						<Box wide />
					</div>
				</div>
			</Pane>
		{:else}
			<Pane {lift} bar={false}>
				{#snippet head()}{@render bar(false)}{/snippet}
				{@render chat(false)}
				{#snippet foot()}{#if v === 'bottom'}{@render bottomFoot(false)}{:else}<div class="fcol"><Box /></div>{/if}{/snippet}
			</Pane>
		{/if}
	</div>
	<div class="side">
		<div class="course">
			<p class="k">{COURSE} · Calculus 1</p>
			<h3>Limits</h3>
			<span class="ln" style:inline-size="80%"></span><span class="ln" style:inline-size="66%"></span><span class="ln" style:inline-size="72%"></span>
			<span class="ln" style:inline-size="40%"></span>
		</div>
		<div class="dock">
			<Pane bar={false}>
				{#snippet head()}{@render bar(true)}{/snippet}
				{@render chat(true)}
				{#snippet foot()}{#if v === 'bottom'}{@render bottomFoot(true)}{:else}<Box />{/if}{/snippet}
			</Pane>
		</div>
	</div>
</div>

<style>
	.both {
		display: grid;
		grid-template-rows: 300px minmax(0, 1fr);
		gap: 10px;
		block-size: 100%;
		background: oklch(0.04 0 0);
	}
	.full,
	.dock {
		min-block-size: 0;
		block-size: 100%;
	}
	.side {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 480px;
		min-block-size: 0;
		background: var(--dx-ground);
	}
	.course {
		display: grid;
		align-content: start;
		gap: 10px;
		padding: 28px 40px;
		opacity: 0.45;
		background: oklch(0.1 0.01 255);
	}
	.course h3 {
		margin: 0 0 8px;
		font: 26px/1.1 var(--dx-pixel);
		color: oklch(0.9 0 0);
	}
	.ln {
		display: block;
		block-size: 9px;
		background: oklch(0.3 0.01 255);
	}
	.dock {
		border-inline-start: 1px solid var(--dx-line-2, oklch(0.4 0 0));
	}
	.k {
		font: 11px/1.4 var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 4px;
		min-block-size: 39px;
		padding: 5px 6px;
		border-block-end: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
		color: var(--dx-ink-3);
		font-size: 13px;
		white-space: nowrap;
		overflow: hidden;
	}
	.bar.sub {
		min-block-size: 0;
		padding-block: 3px;
		background: var(--dx-pane);
	}
	.bar.low {
		border-block: 1px solid var(--dx-line);
		margin-inline: -16px;
		margin-block-end: -12px;
	}
	.grow {
		flex: 1;
	}
	.tabs {
		display: flex;
		gap: 2px;
		min-inline-size: 0;
		overflow: hidden;
	}
	.tab {
		flex: none;
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-block-size: 28px;
		padding: 0 6px 0 10px;
		background: none;
		border: 1px solid transparent;
		border-radius: var(--dx-r);
		color: var(--dx-ink-3);
		font-size: 13px;
		cursor: pointer;
	}
	.tab.on {
		color: var(--dx-ink);
		border-color: var(--dx-line-2);
	}
	.tab.on::after {
		content: '';
		position: absolute;
		inset: auto 0 0;
		block-size: 4px;
		background: var(--dx-accent);
		mask: var(--d6) left bottom / 4px 4px;
		opacity: 0.7;
	}
	.tile {
		display: grid;
		place-items: center;
		inline-size: 15px;
		block-size: 15px;
		color: var(--dx-ground);
		font: 10px/1 var(--dx-pixel);
	}
	.ic {
		flex: none;
		display: grid;
		place-items: center;
		inline-size: 28px;
		block-size: 28px;
		border: 1px solid transparent;
		border-radius: var(--dx-r);
	}
	.ic.pressed {
		color: var(--dx-ink);
		border-color: var(--dx-line-2);
	}
	.pick {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 0 8px;
		font: 11.5px/1 var(--dx-mono);
	}
	.pick b {
		font-weight: 400;
		color: var(--dx-ink-2);
	}
	.title {
		padding-inline-start: 8px;
		color: var(--dx-ink);
		font-weight: 600;
		font-size: 14px;
	}
	.crumbs {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		padding-inline-start: 8px;
		font: 12px/1 var(--dx-mono);
	}
	.crumbs i {
		font-style: normal;
		opacity: 0.6;
	}
	.crumbs b {
		font: 600 14px/1 var(--dx-sans);
		color: var(--dx-ink);
	}
	.chip {
		margin-inline-start: 8px;
		padding: 2px 7px;
		font: 11px/1.4 var(--dx-mono);
		color: var(--dx-a3);
		border: 1px solid color-mix(in oklch, var(--dx-a3) 40%, transparent);
		border-radius: var(--dx-r-sm);
		background: var(--dx-sunk);
	}
	.float {
		position: absolute;
		inset: 8px 8px auto 16px;
		display: flex;
		align-items: center;
		gap: 4px;
		color: var(--dx-ink-3);
	}
	.ghost {
		font: 12px/1 var(--dx-mono);
	}
	.railed {
		display: grid;
		grid-template-columns: 220px minmax(0, 1fr);
		block-size: 100%;
	}
	.rail {
		display: grid;
		align-content: start;
		gap: 1px;
		padding: 12px 10px;
		border-inline-end: 1px solid var(--dx-line);
		background: color-mix(in oklch, var(--dx-pane-solid) 70%, transparent);
	}
	.rail .k {
		margin-block-start: 8px;
	}
	.rail button {
		padding: 4px 8px;
		background: none;
		border: 0;
		border-radius: var(--dx-r);
		color: var(--dx-ink-2);
		font-size: 13px;
		text-align: start;
		cursor: pointer;
	}
	.rail button.on {
		color: var(--dx-ink);
		background: var(--dx-sunk);
		box-shadow: inset 2px 0 0 var(--dx-accent);
	}
	.colwrap {
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto;
		gap: 10px;
		inline-size: min(760px, 100% - 32px);
		margin-inline: auto;
		padding-block-end: 12px;
	}
	.msgs {
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 18px;
		overflow: hidden;
		min-block-size: 0;
	}
	.bfoot {
		display: grid;
		gap: 10px;
	}
	.fcol {
		inline-size: 100%;
		max-inline-size: 760px;
		margin-inline: auto;
	}
</style>
