<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Emblem from '#lib/components/learning/Emblem.svelte';
	import { learning } from '#lib/learning.svelte.ts';
	import { STRICT, chatStyle, strictLevel } from '#lib/learning.ts';
	import { api } from '#lib/api/client.ts';
	import { message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Chat, ChatPatch } from '#lib/api/bindings.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * A tutor chat's style and strictness as two joined buttons: the left opens the styles (Teach · Socratic · Drill ·
	 * Just answer), the right the strictness steps, both for this chat only; it follows the learner's recipe and
	 * strictness until changed here.
	 */
	let { chat, store }: { chat: Chat; store: CourseStore } = $props();

	$effect(() => {
		void learning.load();
	});

	let open = $state<'style' | 'strict' | null>(null);
	let busy = $state(false);
	let root = $state<HTMLElement>();

	const catalog = $derived(learning.catalog);
	const style = $derived(catalog ? catalog.styles.find((s) => s.id === chatStyle(chat.style, learning.profile, catalog)) : undefined);
	const strict = $derived(strictLevel(chat.strictness ?? learning.profile?.strictness ?? 55));
	const own = $derived(chat.style != null || chat.strictness != null);

	async function patch(body: ChatPatch) {
		if (busy) return;
		busy = true;
		try {
			store.upsertChat(await api.patchChat(chat.id, body));
			open = null;
		} catch (e) {
			ui.say(`Couldn’t change how this chat teaches: ${message(e)}`);
		} finally {
			busy = false;
		}
	}
	const flip = (which: 'style' | 'strict') => (open = open === which ? null : which);
</script>

<svelte:document
	onpointerdown={(e) => open && root && !root.contains(e.target as Node) && (open = null)}
	onkeydown={(e) => open && e.key === 'Escape' && (open = null)}
/>

{#if catalog && style}
	<span class="wrap" bind:this={root}>
		<span class="pair">
			<button type="button" class="half" class:open={open === 'style'} aria-expanded={open === 'style'} aria-haspopup="menu" aria-label={`Style: ${style.name}. Change it for this chat`} onclick={() => flip('style')}>
				<Emblem size={18} glyph={style.name[0]} />{style.name}<ChevronDown size={13} aria-hidden="true" />
			</button>
			<button type="button" class="half" class:open={open === 'strict'} aria-expanded={open === 'strict'} aria-haspopup="menu" aria-label={`Strictness: ${strict.label}. Change it for this chat`} onclick={() => flip('strict')}>
				{strict.label.toLowerCase()}<ChevronDown size={13} aria-hidden="true" />
			</button>
		</span>

		{#if open}
			<div class="menu" class:right={open === 'strict'} role="menu" aria-label={open === 'style' ? 'Style, this chat only' : 'How strict, this chat only'}>
				<p class="head dx-label">{open === 'style' ? 'Style' : 'How strict'} · this chat only</p>
				{#if open === 'style'}
					{#each catalog.styles as s (s.id)}
						<button type="button" role="menuitemradio" aria-checked={s.id === style.id} class="item" class:on={s.id === style.id} disabled={busy} onclick={() => (s.id === style.id ? (open = null) : patch({ style: s.id }))}>
							<Emblem size={24} glyph={s.name[0]} />
							<span class="words"><b>{s.name}</b><i>{s.does}</i></span>
							{#if s.id === style.id}<Check size={15} aria-hidden="true" />{/if}
						</button>
					{/each}
				{:else}
					{#each STRICT as s (s.label)}
						<button type="button" role="menuitemradio" aria-checked={s.label === strict.label} class="item" class:on={s.label === strict.label} disabled={busy} onclick={() => (s.label === strict.label ? (open = null) : patch({ strictness: s.value }))}>
							<span class="words"><b>{s.label}</b></span>
							{#if s.label === strict.label}<Check size={15} aria-hidden="true" />{/if}
						</button>
					{/each}
				{/if}
				{#if own}<button type="button" class="dx-link reset" disabled={busy} onclick={() => patch({ clearTeaching: true })}>Use my recipe here</button>{/if}
			</div>
		{/if}
	</span>
{/if}

<style>
	.wrap {
		position: relative;
		display: inline-flex;
	}
	.pair {
		display: inline-flex;
	}
	.half {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		block-size: 28px;
		padding: 0 8px 0 5px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
		color: var(--dx-ink);
		font: 400 12px / 1 var(--dx-mono);
		white-space: nowrap;
		cursor: pointer;
	}
	.half:first-child {
		border-radius: var(--dx-r) 0 0 var(--dx-r);
	}
	.half:last-child {
		margin-inline-start: -1px;
		padding-inline-start: 9px;
		border-radius: 0 var(--dx-r) var(--dx-r) 0;
	}
	.half:hover,
	.half.open {
		position: relative;
		border-color: var(--dx-accent);
	}
	.half :global(svg) {
		color: var(--dx-ink-3);
	}
	.menu {
		position: absolute;
		inset: calc(100% + 6px) 0 auto auto;
		z-index: 30;
		display: grid;
		gap: 3px;
		inline-size: 250px;
		padding: 8px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
	}
	.menu.right {
		inline-size: 170px;
	}
	.head {
		margin: 2px 4px 4px;
		text-transform: uppercase;
		letter-spacing: 0.1em;
	}
	.item {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 10px;
		padding: 5px 6px;
		border: 1px solid transparent;
		border-radius: var(--dx-r-sm);
		background: none;
		color: var(--dx-ink);
		text-align: start;
		cursor: pointer;
	}
	.menu.right .item {
		grid-template-columns: 1fr auto;
	}
	.item:hover {
		border-color: var(--dx-line-2);
	}
	.item.on {
		border-color: var(--dx-line-2);
		box-shadow: inset 0 -2px color-mix(in oklch, var(--dx-accent) 60%, transparent);
	}
	.words b {
		display: block;
		font: 600 13px var(--dx-sans);
	}
	.words i {
		font: normal 11px var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.reset {
		justify-self: start;
		margin: 4px 4px 0;
		font-size: 12px;
	}
</style>
