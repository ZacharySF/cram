<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Circle from '@lucide/svelte/icons/circle';
	import Markdown from '#lib/components/Markdown.svelte';
	import { partAnchor, type Notes } from './notes.ts';

	/**
	 * Beside a unit's notes: its parts and its cards to jump to, the part in view marked, then the unit's goals, each
	 * ticked once the notes have a part for it (a goal jumps to that part), and the pages the notes were written from.
	 */
	let {
		notes,
		goals,
		covered,
		cards,
		read
	}: {
		notes: Notes | null;
		goals: string[];
		/** The 1-based goals the notes cover; `null` without notes. */
		covered: number[] | null;
		/** The unit's card count; `null` with flashcards off. */
		cards: number | null;
		read: string[];
	} = $props();

	const parts = $derived((notes?.parts ?? []).map((p, i) => ({ title: p.title, goals: p.goals, id: partAnchor(i, p.title) })));
	const target = (g: number) => parts.find((p) => p.goals.includes(g))?.id ?? 'notes';

	// the part in view: the last one whose top has passed the top of the page's scroller
	let rail = $state<HTMLElement>();
	let current = $state<string | null>(null);
	$effect(() => {
		void parts;
		const scroller = rail?.closest<HTMLElement>('.screen');
		if (!scroller) return;
		const look = () => {
			const top = scroller.getBoundingClientRect().top + 120;
			let at: string | null = null;
			for (const el of scroller.querySelectorAll<HTMLElement>('[data-part]')) if (el.getBoundingClientRect().top <= top) at = el.id;
			current = at;
		};
		look();
		scroller.addEventListener('scroll', look, { passive: true });
		return () => scroller.removeEventListener('scroll', look);
	});
</script>

<nav class="rail" aria-label="On this page" bind:this={rail}>
	<span class="dx-label">On this page</span>
	{#if parts.length}
		{#each parts as p (p.id)}
			<a href="#{p.id}" class:cur={current === p.id} aria-current={current === p.id ? 'true' : undefined}><Markdown text={p.title} inline /></a>
		{/each}
	{:else}
		<a href="#notes">Notes</a>
	{/if}
	{#if cards !== null}<a href="#cards">Cards · {cards}</a>{/if}

	{#if goals.length}
		<span class="dx-label gap">Goals</span>
		<ul class="goals">
			{#each goals as g, i (i)}
				{@const done = covered?.includes(i + 1) ?? false}
				<li class:done>
					<a href="#{target(i + 1)}" title={covered ? (done ? 'The notes have a part for it' : 'No part for it in the notes') : undefined}>
						{#if done}<Check aria-hidden="true" />{:else}<Circle aria-hidden="true" />{/if}
						<span><Markdown text={g} inline /></span>
					</a>
				</li>
			{/each}
		</ul>
	{/if}

	{#if read.length}
		<span class="dx-label gap">Read</span>
		{#each read as r, i (i)}<span class="src">{r}</span>{/each}
	{/if}
</nav>

<style>
	.rail {
		position: sticky;
		inset-block-start: 0;
		align-self: start;
		display: grid;
		align-content: start;
		gap: 4px;
		max-block-size: calc(100dvh - 40px);
		overflow: auto;
		scrollbar-width: thin;
		font-size: 13px;
	}
	.rail > a {
		padding: 4px 8px;
		border-inline-start: 2px solid var(--dx-line);
		color: var(--dx-ink-2);
		text-decoration: none;
		line-height: 1.35;
	}
	.rail > a:hover {
		color: var(--dx-ink);
	}
	.rail > a.cur {
		border-color: var(--dx-accent);
		color: var(--dx-ink);
	}
	.gap {
		margin-block-start: 16px;
	}
	.goals {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 6px;
	}
	.goals a {
		display: flex;
		align-items: baseline;
		gap: 8px;
		color: var(--dx-ink-3);
		text-decoration: none;
		line-height: 1.35;
	}
	.goals a:hover {
		color: var(--dx-ink);
	}
	.goals li.done a {
		color: var(--dx-ink-2);
	}
	.goals :global(svg) {
		flex: none;
		inline-size: 12px;
		block-size: 12px;
		transform: translateY(1px);
	}
	.goals li.done :global(svg) {
		color: var(--dx-accent-ink);
	}
	.src {
		font: 11px var(--dx-mono);
		color: var(--dx-accent-ink);
		overflow-wrap: anywhere;
	}
</style>
