<script lang="ts">
	import Markdown from '#lib/components/Markdown.svelte';
	import type { Card } from '#lib/api/bindings.ts';
	import type { Cited, Feed } from './view.ts';

	/**
	 * Beside the reader: the units this page feeds, each with the cards that came from it (pick one to go to its
	 * passage), then the units that cite the whole source, whose cards have no passage to mark.
	 */
	let {
		courseId,
		paged,
		here,
		cited,
		pages,
		tones,
		active,
		missed,
		onpick,
		ongo
	}: {
		courseId: string;
		/** A PDF: the list is for the page in view. */
		paged: boolean;
		here: Feed[];
		cited: Cited[];
		/** Every page cards came from. */
		pages: number[];
		tones: ReadonlyMap<string, string>;
		active: string | null;
		/** Cards whose quote wasn't found where it should be. */
		missed: ReadonlySet<string>;
		onpick: (card: Card) => void;
		ongo: (page: number) => void;
	} = $props();

	const CITED_SHOWN = 4;
	const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
</script>

<aside class="feeds">
	<div class="intro">
		{#if here.length}
			<h2 class="h2">This {paged ? 'page' : 'source'} feeds {count(here.length, 'unit')}</h2>
			<p class="dx-hint">Highlights show where each card came from.</p>
		{:else}
			<h2 class="h2">No cards from this {paged ? 'page' : 'source'} yet</h2>
			<p class="dx-hint">New cards keep the passage they came from, and it’s highlighted here.</p>
		{/if}
		{#if paged && pages.length}
			<div class="pages" role="group" aria-label="Pages cards came from">
				<span class="dx-label">Cards on</span>
				{#each pages as p (p)}<button type="button" class="dx-chip" onclick={() => ongo(p)}>p. {p}</button>{/each}
			</div>
		{/if}
	</div>

	{#each here as f (f.unit.id)}
		<section class="unit" style:--tone={tones.get(f.unit.id)}>
			<h3><i class="dx-dot"></i><a href="/c/{courseId}?unit={f.unit.id}">{f.unit.title}</a><span class="dx-label count">{count(f.cards.length, 'card')} from here</span></h3>
			<ul>
				{#each f.cards as c (c.id)}
					<li>
						<button type="button" class="card" class:on={active === c.id} aria-pressed={active === c.id} onclick={() => onpick(c)}>
							<Markdown text={c.front} inline />
							{#if missed.has(c.id)}<span class="dx-label">Its passage isn’t on this page</span>{/if}
						</button>
					</li>
				{/each}
			</ul>
		</section>
	{/each}

	{#if cited.length}
		<div class="cited">
			<h2 class="dx-label">Cited by the whole unit</h2>
			{#each cited as f (f.unit.id)}
				<section class="unit quiet">
					<h3><i class="dx-dot"></i><a href="/c/{courseId}?unit={f.unit.id}">{f.unit.title}</a></h3>
					{#if f.locator}<p class="dx-label locator">{f.locator}</p>{/if}
					{#if f.cards.length}
						<ul>
							{#each f.cards.slice(0, CITED_SHOWN) as c (c.id)}<li class="card"><Markdown text={c.front} inline /></li>{/each}
						</ul>
						{#if f.cards.length > CITED_SHOWN}<p class="dx-hint">and {count(f.cards.length - CITED_SHOWN, 'more card')}</p>{/if}
					{/if}
				</section>
			{/each}
		</div>
	{/if}
</aside>

<style>
	.feeds {
		display: grid;
		align-content: start;
		gap: 26px;
		padding: 28px;
		overflow: auto;
		background: var(--dx-pane-solid);
	}
	.intro {
		display: grid;
		gap: 4px;
	}
	.intro p {
		margin: 0;
	}
	.h2 {
		margin: 0;
		font-size: 18px;
		font-weight: 600;
		line-height: 1.3;
		color: var(--dx-ink);
	}
	.pages {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		margin-block-start: 8px;
	}
	.unit {
		display: grid;
		gap: 10px;
		--tone: var(--dx-ink-3);
	}
	h3 {
		display: flex;
		align-items: center;
		gap: 9px;
		margin: 0;
		font-size: 15px;
		font-weight: 600;
	}
	h3 a {
		color: var(--dx-ink);
		text-decoration: none;
	}
	h3 a:hover {
		text-decoration: underline;
	}
	h3 .dx-dot {
		inline-size: 9px;
		block-size: 9px;
	}
	.count {
		margin-inline-start: auto;
		text-align: end;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}
	.card {
		display: grid;
		gap: 4px;
		inline-size: 100%;
		padding: 12px 14px;
		border: 1px solid var(--dx-line);
		border-inline-start: 3px solid color-mix(in oklch, var(--tone) 70%, transparent);
		background: var(--dx-sunk);
		color: var(--dx-ink);
		font: inherit;
		font-size: 14px;
		line-height: 1.5;
		text-align: start;
	}
	button.card {
		cursor: pointer;
	}
	button.card:hover {
		border-color: color-mix(in oklch, var(--tone) 50%, var(--dx-line));
	}
	.card.on {
		border-color: var(--tone);
		background: color-mix(in oklch, var(--tone) 10%, var(--dx-sunk));
	}
	.cited {
		display: grid;
		gap: 18px;
		padding-block-start: 18px;
		border-block-start: 1px solid var(--dx-line);
	}
	.cited h2 {
		margin: 0;
	}
	.quiet .card {
		color: var(--dx-ink-2);
		border-inline-start-color: var(--dx-line-2);
	}
	.quiet p {
		margin: 0;
	}
	.quiet .locator {
		margin-block-start: -6px;
	}
</style>
