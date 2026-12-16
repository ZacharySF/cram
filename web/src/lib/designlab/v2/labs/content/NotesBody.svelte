<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import Btn from './Btn.svelte';
	import { notes, type Form } from './data.ts';

	/**
	 * The unit's notes in one of three forms. `margin` puts page references in a left gutter like a book; `fold` makes
	 * Summary lines open in place into their Detailed section (stretchtext). `only` limits the sections shown.
	 */
	let { form = 'detailed', margin = false, fold = false, only }: { form?: Form; margin?: boolean; fold?: boolean; only?: string[] } = $props();

	const shown = $derived(only ? notes.filter((s) => only.includes(s.id)) : notes);
	const reveal: Record<string, number> = $state({});
	const answers = new SvelteSet<string>();
	const open = new SvelteSet<string>();
	const steps = (id: string, n: number) => (form === 'interactive' ? Math.min(reveal[id] ?? 1, n) : n);
</script>

<div class="notes" class:margin>
	{#each shown as s (s.id)}
		{@const full = form !== 'summary' || open.has(s.id)}
		<section>
			<div class="gutter"><span class="ref">Stewart {s.page}</span></div>
			<div class="main">
				{#if fold && form === 'summary'}
					<button type="button" class="line" onclick={() => (open.has(s.id) ? open.delete(s.id) : open.add(s.id))}>
						<span class="caret">{open.has(s.id) ? '▾' : '▸'}</span><b>{s.title}</b><span class="short">{s.short}</span>
					</button>
				{:else if !full}
					<p class="sum"><b>{s.title}.</b> {s.short} <span class="ref inline">{s.page}</span></p>
				{:else}
					<h3>{s.title} {#if !margin}<span class="ref inline">Stewart {s.page}</span>{/if}</h3>
				{/if}
				{#if full}
					{#if s.body}<p>{s.body}</p>{/if}
					{#if s.formulas}
						<div class="formulas">{#each s.formulas as f (f)}<span class="m">{f}</span>{/each}</div>
					{/if}
					{#if s.steps}
						{@const n = steps(s.id, s.steps.length)}
						<ol>
							{#each s.steps.slice(0, n) as st, i (i)}
								<li><span class="m">{st.math}</span><span class="why">{st.why}</span></li>
							{/each}
						</ol>
						{#if n < s.steps.length}
							<div class="row">
								<Btn small onclick={() => (reveal[s.id] = n + 1)}>Next step</Btn>
								<Btn small kind="quiet" onclick={() => (reveal[s.id] = 99)}>Show all</Btn>
							</div>
						{/if}
					{/if}
					{#if s.traps}
						<ul class="traps">
							{#each s.traps as t (t.wrong)}
								<li><s class="m">{t.wrong}</s><span class="arrow">→</span><span class="m ok">{t.right}</span><span class="why">{t.why}</span></li>
							{/each}
						</ul>
					{/if}
					{#if form === 'interactive'}
						<div class="check">
							<span class="label">Check yourself</span><span>{s.check.q}</span>
							{#if answers.has(s.id)}<b class="m ok">{s.check.a}</b>{:else}<Btn small onclick={() => answers.add(s.id)}>Show answer</Btn>{/if}
						</div>
					{/if}
				{/if}
			</div>
		</section>
	{/each}
</div>

<style>
	.notes {
		display: grid;
		gap: 18px;
		font: 15px/1.55 var(--dx-sans);
		color: var(--dx-ink);
	}
	section {
		display: grid;
	}
	.margin section {
		grid-template-columns: 120px 1fr;
		gap: 18px;
	}
	.gutter {
		display: none;
	}
	.margin .gutter {
		display: block;
		padding-block-start: 4px;
		border-inline-end: 1px solid var(--dx-line);
	}
	.main {
		display: grid;
		gap: 8px;
		min-inline-size: 0;
	}
	h3 {
		margin: 0;
		font-size: 16px;
		font-weight: 650;
	}
	p {
		margin: 0;
		color: var(--dx-ink-2);
	}
	.sum {
		color: var(--dx-ink);
	}
	.ref {
		font: 400 11px/1.4 var(--dx-mono);
		color: var(--dx-accent);
	}
	.ref.inline {
		margin-inline-start: 8px;
	}
	.m {
		font-family: 'Times New Roman', 'Liberation Serif', serif;
		font-size: 16px;
	}
	.formulas {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.formulas .m {
		padding: 4px 10px;
		border: 1px solid var(--dx-line-2);
		border-radius: 4px;
		background: var(--dx-pane);
	}
	ol,
	.traps {
		display: grid;
		gap: 5px;
		margin: 0;
		padding-inline-start: 22px;
	}
	.traps {
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 12px;
	}
	ol li::marker {
		font: 11px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.why {
		color: var(--dx-ink-3);
		font-size: 13px;
	}
	s.m {
		color: var(--dx-ink-3);
		text-decoration-color: oklch(0.65 0.18 var(--dx-wrong-h));
	}
	.ok {
		color: oklch(0.8 0.13 var(--dx-right-h));
	}
	.arrow {
		color: var(--dx-ink-3);
	}
	.row {
		display: flex;
		gap: 6px;
	}
	.check {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 12px;
		padding: 8px 12px;
		border: 1px dashed var(--dx-line-3);
		border-radius: 4px;
		font-size: 14px;
	}
	.label {
		font: 11px var(--dx-mono);
		color: var(--dx-ink-3);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
	.line {
		display: flex;
		align-items: baseline;
		gap: 10px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--dx-ink);
		font: inherit;
		text-align: start;
		cursor: pointer;
	}
	.line:hover b {
		color: var(--dx-accent);
	}
	.caret {
		font-size: 11px;
		color: var(--dx-ink-3);
	}
	.short {
		color: var(--dx-ink-2);
	}
</style>
