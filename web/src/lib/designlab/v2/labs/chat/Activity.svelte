<script lang="ts" module>
	export type ActivityV = 'full' | 'fold' | 'gutter' | 'live' | 'ticker' | 'chips' | 'note' | 'hidden';
</script>

<script lang="ts">
	import Wrench from '@lucide/svelte/icons/wrench';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Orbit from '#lib/dx/Orbit.svelte';
	import { NOW, STEPS } from './data.ts';

	/** What the agent did for one reply, in style `v`: finished (`live` off) or still working (`live` on). */
	let { v = 'full', live = false }: { v?: ActivityV; live?: boolean } = $props();

	let open = $state(false);
	const done = $derived(live ? [{ what: 'Checked your quizzes', chip: 'Quizzes', at: '11:06' }] : STEPS);
	const now = 'Reading Quiz 4';
</script>

{#if v === 'full'}
	<div class="lines">
		{#each done as s (s.what)}
			<p class="line"><Wrench size={12} aria-hidden="true" /><span>{s.what}</span><time>{s.at}</time></p>
		{/each}
		{#if live}<p class="line"><Wrench size={12} aria-hidden="true" /><span>{now}</span><Orbit size={14} /></p>{/if}
	</div>
{:else if v === 'fold'}
	<div class="lines">
		<button type="button" class="line fold" aria-expanded={open} onclick={() => (open = !open)}>
			{#if live}<Orbit size={14} />{:else}<ChevronRight size={13} aria-hidden="true" class={open ? 'turned' : ''} />{/if}
			<span>{live ? `${now}…` : `${STEPS.length} steps · Read Stewart.pdf and ${STEPS.length - 1} more`}</span>
			<time>{live ? '0:04' : '9s'}</time>
		</button>
		{#if open && !live}
			{#each STEPS as s (s.what)}<p class="line sub"><span>{s.what}</span><time>{s.at}</time></p>{/each}
		{/if}
	</div>
{:else if v === 'gutter'}
	<ol class="gutter">
		{#each done as s (s.what)}<li><i></i><span>{s.what}</span><time>{s.at}</time></li>{/each}
		{#if live}<li class="now"><i></i><span>{now}…</span></li>{/if}
	</ol>
{:else if v === 'live' || v === 'note'}
	{#if live}<p class="line now"><Orbit size={16} /><span>{now}…</span></p>{/if}
{:else if v === 'ticker'}
	{#if live}
		<p class="line now">
			<Orbit size={16} />
			<span class="tick"><span class="roll">{#each [...NOW, NOW[0]] as n, i (i)}<span>{n}…</span>{/each}</span></span>
		</p>
	{:else}
		<p class="line quiet"><span>Worked 9s</span></p>
	{/if}
{:else if v === 'chips'}
	<div class="chips">
		{#each done as s (s.what)}<span class="dx-chip">{s.chip}</span>{/each}
		{#if live}<span class="dx-chip now"><span class="dx-dot"></span>Quiz 4</span>{/if}
	</div>
{:else if live}
	<p class="line now"><Orbit size={16} /><span class="dx-label">Thinking</span></p>
{/if}

<style>
	.lines {
		display: grid;
		gap: 4px;
	}
	.line {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		padding: 0;
		background: none;
		border: 0;
		font: 12.5px/1.4 var(--dx-sans);
		color: var(--dx-ink-3);
		text-align: start;
	}
	.line span {
		flex: 1;
		min-inline-size: 0;
	}
	time {
		font: 11px/1.4 var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.fold {
		cursor: pointer;
	}
	.fold:hover {
		color: var(--dx-ink-2);
	}
	.fold :global(.turned) {
		rotate: 90deg;
	}
	.sub {
		padding-inline-start: 21px;
	}
	.now {
		color: var(--dx-ink-2);
	}
	.quiet span {
		font: 11px/1.4 var(--dx-mono);
	}
	.gutter {
		display: grid;
		gap: 3px;
		margin: 0;
		padding: 0 0 0 14px;
		list-style: none;
		border-inline-start: 1px solid var(--dx-line-2);
		margin-inline-start: 4px;
		font: 12px/1.4 var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.gutter li {
		position: relative;
		display: flex;
		gap: 8px;
	}
	.gutter span {
		flex: 1;
	}
	.gutter i {
		position: absolute;
		inset-inline-start: -18px;
		inset-block-start: 6px;
		inline-size: 7px;
		block-size: 7px;
		background: var(--dx-pane-solid);
		border: 1px solid var(--dx-ink-3);
	}
	.gutter .now {
		color: var(--dx-ink);
	}
	.gutter .now i {
		background: var(--dx-accent);
		border-color: var(--dx-accent);
		animation: blink 1s steps(2) infinite;
	}
	.tick {
		block-size: 1.4em;
		overflow: hidden;
	}
	.roll {
		display: grid;
		animation: roll 4.5s steps(1) infinite;
	}
	.roll span {
		block-size: 1.4em;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 5px;
	}
	.chips .now {
		--tone: var(--dx-accent);
	}
	.chips .now .dx-dot {
		animation: blink 1s steps(2) infinite;
	}
	@keyframes blink {
		50% {
			opacity: 0.25;
		}
	}
	@keyframes roll {
		0% {
			translate: 0 0;
		}
		33% {
			translate: 0 -1.4em;
		}
		66% {
			translate: 0 -2.8em;
		}
	}
</style>
