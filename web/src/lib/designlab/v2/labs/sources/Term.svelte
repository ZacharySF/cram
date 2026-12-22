<script lang="ts">
	import { EFFORTS, EFFORT_LABEL } from '#lib/components/EffortSlider.svelte';
	import { BUILT, FRESH, KIND_LABEL, SOURCES, TOTAL, groupBy, stackRuns } from './data.ts';
	import { getUi } from './ui.ts';

	/**
	 * The terminal look, the one he picked for the Review card: one `part` of the page as a mono listing. The list is
	 * an `ls` per type (size, day, name, type) with a cursor row whose keys show under it; adding is a prompt with a
	 * block cursor; the map is a command with its effort as a row of cells. A click moves the cursor, opens the run of
	 * photos or sets the effort.
	 */
	let { part }: { part: 'list' | 'add' | 'map' } = $props();
	const ui = getUi();
	const at = $derived(ui.hover ?? 'stewart');
	const cursor = $derived(SOURCES.find((s) => s.id === at) ?? SOURCES[0]);
	const effortAt = $derived(EFFORTS.indexOf(ui.effort));
	const tag = (k: keyof typeof KIND_LABEL) => KIND_LABEL[k].toLowerCase().replace(' ', '-');
</script>

{#if part === 'list'}
	<div class="ls">
		<div class="cmd"><span class="p">$</span> ls --by type <span class="c"># {SOURCES.length} sources, {TOTAL}</span></div>
		{#each groupBy(SOURCES, 'type') as g (g.key)}
			<div class="gh">## {g.label.toLowerCase()} <span class="c">({g.items.length})</span></div>
			{#each stackRuns(g.items) as r (r.id)}
				{@const items = 'items' in r ? r.items : null}
				{@const here = at === r.id}
				<button type="button" class="line" class:here onclick={() => (items ? (ui.stack = !ui.stack) : (ui.hover = r.id))}>
					<span class="mk">{here ? '›' : items ? (ui.stack ? '−' : '+') : ' '}</span>
					<span class="sz">{r.size.replace(' ', '')}</span>
					<span class="dt">{r.added.slice(5)}</span>
					<span class="nm">{r.name}{#if items}<span class="c">&nbsp;({items.length} photos)</span>{/if}</span>
					<span class="tg">{tag(r.kind)}</span>
					<span class="fl">{ui.prio.includes(r.id) ? '★' : ''}{r.voice ? ' ♪' : ''}</span>
				</button>
				{#if items && ui.stack}
					{#each items as p (p.id)}
						<button type="button" class="line sub" class:here={at === p.id} onclick={() => (ui.hover = p.id)}>
							<span class="mk">{at === p.id ? '›' : ' '}</span><span class="sz">{p.size.replace(' ', '')}</span><span class="dt">{p.added.slice(5)}</span><span class="nm">└ {p.name}</span><span class="tg">{tag(p.kind)}</span><span class="fl"></span>
						</button>
					{/each}
				{/if}
			{/each}
		{/each}
		<div class="keys">
			<span class="c">{cursor.name}:</span>
			<span><b>[p]</b> prioritize</span><span><b>[c]</b> comment</span>
			{#if cursor.voice}<span><b>[v]</b> voice</span>{/if}
			<span><b>[t]</b> type</span><span><b>[o]</b> open</span><span><b>[x]</b> remove</span>
		</div>
	</div>
{:else if part === 'add'}
	<div class="box">
		<div class="bh">add</div>
		<div class="prompt"><span class="p">&gt;</span> <span class="ph">drop files, paste a link or text</span><span class="caret"></span></div>
		<div class="c">a link adds the page · text becomes a note · <b class="k">[o]</b> choose files</div>
	</div>
{:else}
	<div class="box">
		<div class="bh">map</div>
		<div class="kv"><span class="c">built</span><span>{BUILT.on.toLowerCase()} · <b class="acc">{FRESH.length} new</b> since</span></div>
		<div class="kv"><span class="c">note</span><span class="ph">&gt; anything it should know_</span></div>
		<div class="kv">
			<span class="c">effort</span>
			<span class="eff">
				[{#each EFFORTS as e, i (e)}<button type="button" class:lit={i <= effortAt} aria-label={EFFORT_LABEL[e]} onclick={() => (ui.effort = e)}>{i <= effortAt ? '■' : '·'}</button>{/each}]
				{EFFORT_LABEL[ui.effort].toLowerCase()}
			</span>
		</div>
		<button type="button" class="run"><span class="p">$</span> rebuild map <span class="c">↵</span></button>
	</div>
{/if}

<style>
	.ls,
	.box {
		display: grid;
		gap: 2px;
		font-family: var(--dx-mono);
		font-size: 13px;
		line-height: 1.6;
		color: var(--dx-ink-2);
	}
	.p,
	.acc {
		color: var(--dx-accent-ink);
	}
	.c {
		color: var(--dx-ink-3);
	}
	b {
		font-weight: 400;
	}
	.cmd {
		margin-block-end: 8px;
		color: var(--dx-ink);
	}
	.gh {
		margin-block: 12px 2px;
		color: var(--dx-accent-ink);
	}
	.line {
		display: grid;
		grid-template-columns: 2ch 7ch 8ch minmax(0, 1fr) 11ch 4ch;
		gap: 1.5ch;
		padding: 3px 8px;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		text-align: start;
		cursor: pointer;
	}
	.line:hover {
		background: color-mix(in oklch, var(--dx-ink) 4%, transparent);
	}
	.line.here {
		background: color-mix(in oklch, var(--dx-accent) 16%, transparent);
		color: var(--dx-ink);
	}
	.mk {
		color: var(--dx-accent-ink);
	}
	.sz {
		text-align: end;
	}
	.nm {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		color: var(--dx-ink);
	}
	.tg {
		color: var(--dx-ink-3);
	}
	.sub .nm {
		color: var(--dx-ink-2);
	}
	.keys {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 2ch;
		margin-block-start: 14px;
		padding-block-start: 10px;
		border-block-start: 1px dashed var(--dx-line-2);
	}
	.keys b,
	.k {
		color: var(--dx-accent-ink);
	}

	/* a box drawn as a terminal pane: a hairline with its name in the top edge */
	.box {
		position: relative;
		gap: 8px;
		padding: 18px 16px 14px;
		border: 1px solid var(--dx-line-2);
	}
	.bh {
		position: absolute;
		inset-block-start: -0.8em;
		inset-inline-start: 12px;
		padding-inline: 6px;
		background: var(--dx-ground);
		color: var(--dx-ink);
	}
	.prompt {
		padding: 12px;
		border: 1px dashed var(--dx-line-3);
		color: var(--dx-ink);
	}
	.ph {
		color: var(--dx-ink-3);
	}
	.caret {
		display: inline-block;
		inline-size: 0.6em;
		block-size: 1.1em;
		margin-inline-start: 2px;
		vertical-align: -0.2em;
		background: var(--dx-accent);
		animation: blink 1.1s steps(1) infinite;
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
	.kv {
		display: grid;
		grid-template-columns: 7ch minmax(0, 1fr);
		gap: 1ch;
	}
	.eff button {
		padding: 0 1px;
		border: 0;
		background: none;
		color: var(--dx-ink-3);
		font: inherit;
		cursor: pointer;
	}
	.eff button.lit {
		color: var(--dx-accent-ink);
	}
	.run {
		justify-self: start;
		margin-block-start: 6px;
		padding: 6px 12px;
		border: 1px solid var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 14%, transparent);
		color: var(--dx-ink);
		font: inherit;
		cursor: pointer;
	}
</style>
