<script lang="ts">
	import type { Snippet } from 'svelte';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Pencil from '@lucide/svelte/icons/pencil';
	import UnitMenu from '#lib/components/unit/UnitMenu.svelte';
	import Acts, { type ActsV } from './Acts.svelte';
	import { ABOUT, KNEW_IT, UNIT } from './data.ts';
	import { EDIT, STUDY } from './menus.ts';

	/**
	 * The unit page's head: ← Map with Study ▾ and Edit ▾ (`menus`), the chips, the title, the line under it and the
	 * steps (`acts`, or `end` in their place). `compact` puts it all on two short lines; `chip` sits after the chips.
	 */
	let {
		acts = 'today',
		menus = true,
		compact = false,
		rule = true,
		chip,
		end,
		top
	}: { acts?: ActsV | null; menus?: boolean; compact?: boolean; rule?: boolean; chip?: Snippet; end?: Snippet; top?: Snippet } = $props();
</script>

<div class="top">
	<a class="back dx-soft" href="#map"><ArrowLeft aria-hidden="true" />Map</a>
	{#if top}<span class="topend">{@render top()}</span>{:else if menus}
		<span class="tools">
			<UnitMenu label="Study" icon={BookOpen} items={STUDY} />
			<UnitMenu label="Edit" icon={Pencil} items={EDIT} />
		</span>
	{/if}
</div>

<header class="hero" class:compact class:rule>
	<div class="words">
		{#if !compact || chip}
			<span class="chips">
				{#if !compact}
					<span class="dx-chip" style:--tone="var(--dx-accent-ink)"><span class="dx-dot" aria-hidden="true"></span>Ready</span>
					{#if KNEW_IT}<span class="dx-chip" style:--tone="var(--dx-accent-ink)">knew it</span>{/if}
				{/if}
				{#if chip}{@render chip()}{/if}
			</span>
		{/if}
		<h1 class="dx-title name">{UNIT.title}</h1>
		<span class="dx-faint line">{ABOUT}</span>
	</div>
	{#if end}<div class="end">{@render end()}</div>{:else if acts}<div class="end"><Acts v={acts} size={compact ? 'md' : 'lg'} /></div>{/if}
</header>

<style>
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-block-size: var(--dx-tap);
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-size: 14px;
		text-decoration: none;
	}
	.back :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.tools,
	.topend {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.hero {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 16px 24px;
	}
	.hero.rule {
		padding-block-end: 22px;
		border-block-end: 1px solid var(--dx-line);
	}
	.words {
		flex: 1 1 320px;
		display: grid;
		justify-items: start;
		gap: 8px;
		min-inline-size: 0;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
	}
	.name {
		margin: 0;
		font-size: 34px;
	}
	.compact .name {
		font-size: 26px;
	}
	.compact.rule {
		padding-block-end: 16px;
	}
	.compact .words {
		gap: 4px;
	}
	.line {
		font-size: 14px;
	}
	.end {
		display: flex;
		align-items: center;
	}
</style>
