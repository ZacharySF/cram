<script lang="ts">
	import Box from '@lucide/svelte/icons/box';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Search from '@lucide/svelte/icons/search';
	import { rkVars, type Look } from '../../looks.ts';
	import { PALETTE_ITEMS, PALETTE_QUERY } from '../data.ts';

	/**
	 * Rika's spotlight (kitty!/web CommandPalette.svelte) over a shell, static: a 28% shadow-tint backdrop, the 560px
	 * frosted 22px-corner box at 18% of the height, the 22px query line with its search icon, results in 10px-corner
	 * rows with the first one the bigger "Top hit" and selected (accent 26%), kind icons in the structure colour, the
	 * query's letters marked. `grouped` sorts the rest under sentence-case labels with key hints on the right.
	 */
	let { look, grouped = false }: { look: Look; grouped?: boolean } = $props();

	type Item = (typeof PALETTE_ITEMS)[number];
	const ICON = { unit: Box, course: BookOpen, command: ArrowRight };
	const GROUPS = [
		{ kind: 'command', label: 'Commands' },
		{ kind: 'unit', label: 'Units' },
		{ kind: 'course', label: 'Courses' }
	] as const;

	const top = PALETTE_ITEMS[0];
	const rest = PALETTE_ITEMS.slice(1);
	const groups = GROUPS.map((g) => ({ label: g.label, items: rest.filter((i) => i.kind === g.kind) })).filter((g) => g.items.length);
	/** Ctrl 1.. in the order the grouped list shows them, after the top hit. */
	const order = groups.flatMap((g) => g.items);

	/** The label cut into runs, with every case-insensitive hit of the query marked. */
	function marks(text: string): [string, boolean][] {
		const q = PALETTE_QUERY.toLowerCase();
		const out: [string, boolean][] = [];
		let from = 0;
		for (let at = text.toLowerCase().indexOf(q); at !== -1; at = text.toLowerCase().indexOf(q, at + q.length)) {
			if (at > from) out.push([text.slice(from, at), false]);
			out.push([text.slice(at, at + q.length), true]);
			from = at + q.length;
		}
		if (from < text.length) out.push([text.slice(from), false]);
		return out;
	}
</script>

{#snippet row(item: Item, isTop: boolean, key: string | null)}
	{@const Icon = ICON[item.kind]}
	<div class="option" role="option" aria-selected={isTop} data-top={isTop}>
		<span class="icon"><Icon size={isTop ? 18 : 15} /></span>
		<span class="label">{#each marks(item.label) as [text, hit], part (part)}{#if hit}<mark>{text}</mark>{:else}{text}{/if}{/each}</span>
		<span class="meta">{isTop && !grouped ? 'Top hit' : item.hint}</span>
		{#if key}<span class="rk-kbd">{key}</span>{/if}
	</div>
{/snippet}

<div class="rk layer" style={rkVars(look)}>
	<div class="spotlight" role="dialog" aria-label="Search">
		<div class="field">
			<Search size={20} />
			<span class="query">{PALETTE_QUERY}<i class="caret"></i></span>
		</div>
		<div class="results" role="listbox" aria-label="Results">
			{#if grouped}
				<span class="rk-label head">Top hit</span>
				{@render row(top, true, '↵')}
				{#each groups as g (g.label)}
					<span class="rk-label head">{g.label}</span>
					{#each g.items as item (item.label)}{@render row(item, false, `Ctrl ${order.indexOf(item) + 1}`)}{/each}
				{/each}
			{:else}
				{#each PALETTE_ITEMS as item, i (item.label)}{@render row(item, i === 0, null)}{/each}
			{/if}
		</div>
	</div>
</div>

<style>
	.layer {
		position: absolute;
		inset: 0;
		z-index: 10;
		background: color-mix(in srgb, #000 28%, transparent);
	}
	.spotlight {
		position: absolute;
		inset-block-start: 18%;
		inset-inline: 0;
		margin-inline: auto;
		inline-size: 560px;
		overflow: hidden;
		border: 1px solid color-mix(in srgb, var(--rk-ink) 10%, transparent);
		border-radius: 22px;
		color: var(--rk-ink);
		background: color-mix(in srgb, var(--rk-panel-solid) 80%, transparent);
		backdrop-filter: blur(36px) saturate(170%);
		box-shadow: var(--rk-overlay-shadow);
	}
	.field {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 14px 18px;
		border-bottom: 1px solid color-mix(in srgb, var(--rk-ink) 8%, transparent);
		color: var(--rk-mute);
	}
	.query {
		flex: 1;
		display: flex;
		align-items: center;
		color: var(--rk-ink);
		font: 400 22px / 1.3 var(--rk-font-ui);
		letter-spacing: -0.01em;
	}
	.caret {
		inline-size: 1.5px;
		block-size: 24px;
		margin-inline-start: 1px;
		background: var(--rk-ink);
	}
	.results {
		display: grid;
		padding: 6px;
	}
	.head {
		padding: 10px 12px 4px;
		font-size: 12.5px;
	}
	.head:first-child {
		padding-block-start: 6px;
	}
	.option {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 7px 12px;
		border-radius: 10px;
		font-size: 13.5px;
	}
	.option[data-top='true'] {
		padding: 10px 12px;
		font-size: 15px;
		font-weight: 500;
	}
	.option[aria-selected='true'] {
		background: color-mix(in srgb, var(--rk-accent) 26%, transparent);
	}
	.icon {
		display: inline-grid;
		place-items: center;
		color: var(--rk-structure);
	}
	.label {
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	mark {
		padding: 0 1px;
		border-radius: 3px;
		color: inherit;
		background: color-mix(in srgb, var(--rk-accent) 34%, transparent);
	}
	.meta {
		margin-inline-start: auto;
		color: var(--rk-dim);
		font-size: 11.5px;
		font-weight: 400;
		white-space: nowrap;
	}
	.rk-kbd {
		flex: none;
		min-inline-size: 22px;
	}
	.option[aria-selected='true'] .rk-kbd {
		color: var(--rk-ink);
		border-color: color-mix(in srgb, var(--rk-ink) 30%, transparent);
	}
</style>
