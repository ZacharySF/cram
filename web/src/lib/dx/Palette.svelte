<script lang="ts" module>
	export type PaletteItem = {
		id: string;
		label: string;
		hint?: string;
		/** Its keyboard shortcut, shown at the end of the row. */
		keys?: string;
		/** Extra words it should be found by, never shown. */
		keywords?: string;
		/** unit: jump to it; course: switch; command: do something */
		kind: 'unit' | 'course' | 'command';
		run: () => void;
	};
</script>

<script lang="ts">
	import Box from '@lucide/svelte/icons/box';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CornerDownLeft from '@lucide/svelte/icons/corner-down-left';
	import DitherFill from './DitherFill.svelte';
	import { dissolve, levelTile } from './dither.ts';
	import { ink } from './theme.svelte.ts';

	/** Ctrl+K: one field over a dithered scrim; typing filters units, courses and commands, Enter runs. */
	let { items, onclose }: { items: PaletteItem[]; onclose: () => void } = $props();

	let query = $state('');
	let at = $state(0);
	let input = $state<HTMLInputElement>();
	const shown = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return items.slice(0, 9);
		const words = q.split(/\s+/);
		return items
			.filter((i) => words.every((w) => `${i.label} ${i.hint ?? ''} ${i.keywords ?? ''}`.toLowerCase().includes(w)))
			.slice(0, 9);
	});
	const scrim = $derived(levelTile(20, 2, ink.scrim));

	$effect(() => {
		input?.focus();
	});

	function run(item: PaletteItem) {
		onclose();
		item.run();
	}

	function key(e: KeyboardEvent) {
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			at = Math.min(shown.length - 1, at + 1);
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			at = Math.max(0, at - 1);
		} else if (e.key === 'Enter' && shown[at]) {
			e.preventDefault();
			run(shown[at]);
		} else if (e.key === 'Escape') {
			e.preventDefault();
			onclose();
		}
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="scrim dx-scrim" style:--scrim-tile={`url(${scrim.url})`} style:--scrim-size={`${scrim.css}px`} onclick={onclose} transition:dissolve={{ duration: 160 }}></div>
<div class="palette dx-pane dx-raised" role="dialog" aria-modal="true" aria-label="Go to or do" transition:dissolve={{ duration: 200 }}>
	<div class="field">
		<DitherFill ramp="center" from={-0.2} to={0.4} cell={3} colors={ink.sweep} opacity={0.4} />
		<input
			bind:this={input}
			bind:value={query}
			oninput={() => (at = 0)}
			onkeydown={key}
			placeholder="Jump to a unit, begin a review, start a quiz…"
			role="combobox"
			aria-expanded="true"
			aria-controls="palette-list"
			aria-activedescendant={shown[at] ? `pal-${shown[at].id}` : undefined}
			aria-label="Search units and commands"
			autocomplete="off"
			spellcheck="false"
		/>
	</div>
	<ul id="palette-list" role="listbox" aria-label="Results">
		{#each shown as item, i (item.id)}
			<li id={`pal-${item.id}`} role="option" aria-selected={i === at}>
				<button type="button" tabindex="-1" class:on={i === at} onpointermove={() => (at = i)} onclick={() => run(item)}>
					{#if i === at}<DitherFill ramp="left" from={-0.3} to={0.5} cell={2} colors={[ink.accent]} />{/if}
					<span class="ic" aria-hidden="true">
						{#if item.kind === 'unit'}<Box />{:else if item.kind === 'course'}<BookOpen />{:else}<ChevronRight />{/if}
					</span>
					<span class="label">{item.label}</span>
					{#if item.hint}<span class="hint dx-label">{item.hint}</span>{/if}
					{#if item.keys}<kbd class="keys" aria-label={`Shortcut ${item.keys}`}>{item.keys}</kbd>{/if}
				</button>
			</li>
		{:else}
			<li class="none">Nothing matches “{query}”.</li>
		{/each}
	</ul>
	<footer class="dx-label">
		<span><kbd>↑</kbd> <kbd>↓</kbd> move</span>
		<span><kbd><CornerDownLeft size={10} /></kbd> go</span>
		<span><kbd>esc</kbd> close</span>
	</footer>
</div>

<style>
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 80;
	}
	.palette {
		position: fixed;
		z-index: 81;
		inset-block-start: 14vh;
		inset-inline: 0;
		margin-inline: auto;
		inline-size: min(600px, calc(100% - 24px));
	}
	.field {
		position: relative;
		border-block-end: 1px solid var(--dx-line-2);
		isolation: isolate;
	}
	input {
		position: relative;
		inline-size: 100%;
		block-size: 52px;
		padding: 0 18px;
		background: transparent;
		border: 0;
		outline: none;
		font: inherit;
		font-size: 16px;
		color: var(--dx-ink);
	}
	input::placeholder {
		color: var(--dx-ink-3);
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 6px;
		max-block-size: 50vh;
		overflow: auto;
	}
	button {
		position: relative;
		isolation: isolate;
		display: flex;
		align-items: center;
		gap: 10px;
		inline-size: 100%;
		min-block-size: max(36px, var(--dx-tap));
		padding: 0 10px;
		background: none;
		border: 0;
		color: var(--dx-ink-2);
		font: inherit;
		font-size: 14px;
		text-align: start;
		cursor: pointer;
	}
	button > :not(:global(canvas)) {
		position: relative;
	}
	button.on {
		color: var(--dx-ink);
	}
	.ic {
		display: grid;
		place-items: center;
		inline-size: 16px;
		color: var(--dx-ink-3);
	}
	.ic :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.label {
		flex: 1;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.none {
		padding: 10px;
		color: var(--dx-ink-3);
	}
	footer {
		display: flex;
		gap: 16px;
		padding: 8px 14px;
		border-block-start: 1px solid var(--dx-line);
	}
</style>
