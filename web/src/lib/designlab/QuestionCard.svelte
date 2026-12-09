<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import Pills from './Pills.svelte';
	import Screen from './Screen.svelte';
	import type { Question } from './spec.ts';

	/**
	 * One question: Today, then one mock per option under the spec's letters. "Picked and new" shows Today,
	 * the pick so far and round 2's options; side by side shows them all; actual size shows one at a time at
	 * 1440px, scaled only when the window is narrower.
	 */
	let { section, q, mock }: { section: string; q: Question; mock: Snippet<[string]> } = $props();

	type View = { k: string; text: string; fresh?: boolean };
	const views = $derived<View[]>([{ k: 'today', text: q.today }, ...q.options]);
	const picks = $derived(q.picked === undefined ? [] : Array.isArray(q.picked) ? q.picked : [q.picked]);
	const focus = $derived(views.filter((v) => v.k === 'today' || picks.includes(v.k) || v.fresh));
	const hasFocus = $derived(focus.length > 1);
	let mode = $state(untrack(() => (hasFocus ? 'focus' : 'side')));
	let shown = $state(untrack(() => picks[0] ?? 'today'));
	const listed = $derived(mode === 'focus' ? focus : views);
	const current = $derived(views.find((v) => v.k === shown) ?? views[0]);
	const name = (k: string) => (k === 'today' ? 'Today' : k);
	const modes = $derived([
		...(hasFocus ? [{ id: 'focus', label: 'Picked and new' }] : []),
		{ id: 'side', label: 'Side by side' },
		{ id: 'actual', label: 'Actual size' }
	]);
</script>

{#snippet caption(view: View)}
	<p class="caption">
		<span class="letter" class:today={view.k === 'today'}>{name(view.k)}</span>
		<span class="text">
			{#if picks.includes(view.k)}<b class="tag picked">Picked</b>{/if}
			{#if view.fresh}<b class="tag fresh">New</b>{/if}
			{view.text}
		</span>
	</p>
{/snippet}

<article class="card" id={`${section}:${q.id}`} aria-labelledby={`${section}-${q.id}-title`}>
	<header>
		<div class="heading">
			<h3 id={`${section}-${q.id}-title`}><span class="qid">{q.id}</span>{q.title}</h3>
			<p class="about">{q.about}</p>
			{#if q.answer}<p class="answer" class:open={!picks.length}><span>You said</span> {q.answer}</p>{/if}
		</div>
		<Pills label={`How ${q.id} is shown`} bind:value={mode} items={modes} />
	</header>
	{#if mode !== 'actual'}
		<div class="grid">
			{#each listed as view (view.k)}
				<figure data-option={view.k}>
					{@render caption(view)}
					<Screen label={`${q.id} ${name(view.k)}`}>{@render mock(view.k)}</Screen>
				</figure>
			{/each}
		</div>
	{:else}
		<div class="actual">
			<Pills label={`Option of ${q.id}`} bind:value={shown} items={views.map((v) => ({ id: v.k, label: name(v.k) }))} />
			<figure data-option={current.k}>
				{@render caption(current)}
				<Screen label={`${q.id} ${name(current.k)}`}>{@render mock(current.k)}</Screen>
			</figure>
		</div>
	{/if}
</article>

<style>
	.card {
		display: grid;
		gap: 18px;
		padding: 28px 0 8px;
		border-top: 1px solid color-mix(in srgb, #2c2c2e 62%, transparent);
		scroll-margin-top: 120px;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px 24px;
	}
	.heading {
		display: grid;
		gap: 4px;
		min-width: 0;
	}
	h3 {
		display: flex;
		align-items: baseline;
		gap: 10px;
		margin: 0;
		font: 600 19px / 1.3 inherit;
		font-family: inherit;
	}
	.qid {
		color: #86868b;
		font-weight: 500;
		font-variant-numeric: tabular-nums;
	}
	.about {
		margin: 0;
		color: #a1a1a6;
	}
	.answer {
		margin: 4px 0 0;
		max-width: 88ch;
		color: #f5f5f7;
	}
	.answer span {
		margin-inline-end: 4px;
		color: #5ee6a8;
		font-weight: 600;
	}
	.answer.open span {
		color: #ffc15e;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 600px), 1fr));
		gap: 28px 24px;
	}
	figure {
		display: grid;
		align-content: start;
		gap: 10px;
		margin: 0;
		min-width: 0;
	}
	.caption {
		display: flex;
		align-items: baseline;
		gap: 10px;
		margin: 0;
		min-height: 44px;
		line-height: 1.45;
	}
	.letter {
		flex: none;
		display: inline-grid;
		place-items: center;
		min-width: 26px;
		height: 24px;
		padding: 0 7px;
		border-radius: 999px;
		background: #f5f5f7;
		color: #000;
		font-weight: 600;
		font-size: 13.5px;
	}
	.letter.today {
		background: transparent;
		color: #f5f5f7;
		box-shadow: inset 0 0 0 1px #48484a;
	}
	.text {
		min-width: 0;
		color: #f5f5f7;
	}
	.tag {
		display: inline-block;
		margin-inline-end: 6px;
		padding: 0 8px;
		border-radius: 999px;
		font-size: 12px;
		font-weight: 600;
		line-height: 20px;
		vertical-align: 1px;
	}
	.tag.picked {
		background: color-mix(in srgb, #5ee6a8 22%, transparent);
		color: #5ee6a8;
	}
	.tag.fresh {
		background: color-mix(in srgb, #6cc8ff 22%, transparent);
		color: #6cc8ff;
	}
	.actual {
		display: grid;
		gap: 14px;
		justify-items: start;
	}
	.actual figure {
		width: 100%;
	}
</style>
