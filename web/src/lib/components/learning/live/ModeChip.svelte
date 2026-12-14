<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import TypeEmblem from '#lib/components/learning/TypeEmblem.svelte';
	import { learning } from '#lib/learning.svelte.ts';
	import { api } from '#lib/api/client.ts';
	import { message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Chat } from '#lib/api/bindings.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { STRICT, shortName, strictLevel } from './mode.ts';

	/**
	 * A tutor chat's mode chip ("Sparring · strict", its type's emblem in front): what this chat teaches like, from the
	 * chat's own override or else the learner's type. Its menu lists the six types and how strict, for this chat only.
	 */
	let { chat, store }: { chat: Chat; store: CourseStore } = $props();

	$effect(() => {
		void learning.load();
	});

	let open = $state(false);
	let busy = $state(false);
	let root = $state<HTMLElement>();

	const catalog = $derived(learning.catalog);
	const profile = $derived(learning.profile);
	const current = $derived(chat.mode ?? profile?.mix[0]?.typeId ?? null);
	const type = $derived(current ? catalog?.types.find((t) => t.id === current) : undefined);
	const strict = $derived(strictLevel(chat.strictness ?? profile?.dials.push ?? 50));

	async function patch(body: { mode?: string; strictness?: number; clearTeaching?: boolean }) {
		if (busy) return;
		busy = true;
		try {
			store.upsertChat(await api.patchChat(chat.id, body));
		} catch (e) {
			ui.say(`Couldn’t change how this chat teaches: ${message(e)}`);
		} finally {
			busy = false;
		}
	}
</script>

<svelte:document
	onpointerdown={(e) => open && root && !root.contains(e.target as Node) && (open = false)}
	onkeydown={(e) => open && e.key === 'Escape' && (open = false)}
/>

{#if catalog}
	<span class="wrap" bind:this={root}>
		<button type="button" class="chip" class:open aria-expanded={open} aria-haspopup="menu" aria-label={`Tutor mode: ${type ? shortName(type.name) : 'your type'}, ${strict.label}. Change it for this chat`} onclick={() => (open = !open)}>
			{#if type}<TypeEmblem id={type.id} size={18} />{/if}
			<span>{type ? shortName(type.name) : 'Your type'} · {strict.label.toLowerCase()}</span>
			<ChevronDown size={13} aria-hidden="true" />
		</button>

		{#if open}
			<div class="menu" role="menu" aria-label="Tutor mode, this chat only">
				<p class="head dx-label">Tutor mode · this chat only</p>
				<ul>
					{#each catalog.types as t (t.id)}
						<li>
							<button type="button" role="menuitemradio" aria-checked={t.id === current} class:on={t.id === current} disabled={busy} onclick={() => t.id !== current && patch({ mode: t.id })}>
								<TypeEmblem id={t.id} size={26} />
								<span class="words">
									<span class="name">{shortName(t.name)}</span>
									<span class="motto">{t.motto}</span>
								</span>
								{#if t.id === current}<span class="tick"><Check size={15} aria-hidden="true" /></span>{/if}
							</button>
						</li>
					{/each}
				</ul>
				<div class="strict">
					<span class="dx-label" id={`strict-${chat.id}`}>How strict</span>
					<span class="seg" role="radiogroup" aria-labelledby={`strict-${chat.id}`}>
						{#each STRICT as s (s.label)}
							<button type="button" role="radio" aria-checked={s.label === strict.label} class:on={s.label === strict.label} disabled={busy} onclick={() => s.label !== strict.label && patch({ strictness: s.value })}>{s.label}</button>
						{/each}
					</span>
				</div>
				<p class="foot">
					Other chats keep your type. Change it on <a class="dx-link" href="/profile">You</a>.
					{#if chat.mode != null || chat.strictness != null}<button type="button" class="dx-link" disabled={busy} onclick={() => patch({ clearTeaching: true })}>Use your type here</button>{/if}
				</p>
			</div>
		{/if}
	</span>
{/if}

<style>
	.wrap {
		position: relative;
		display: inline-flex;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		block-size: 28px;
		padding: 0 8px 0 5px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		color: var(--dx-ink);
		font: 400 12px / 1 var(--dx-mono);
		white-space: nowrap;
		cursor: pointer;
	}
	.chip :global(svg) {
		color: var(--dx-ink-3);
	}
	.chip.open,
	.chip:hover {
		border-color: color-mix(in oklch, var(--dx-accent) 60%, var(--dx-line-2));
	}
	.menu {
		position: absolute;
		z-index: 60;
		inset-block-start: calc(100% + 8px);
		inset-inline-end: 0;
		inline-size: min(320px, 90vw);
		display: grid;
		padding: 6px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
		box-shadow: 0 18px 48px -12px oklch(0 0 0 / 0.7);
		font-size: 13px;
		line-height: 1.4;
	}
	.head {
		margin: 0;
		padding: 6px 8px 8px;
	}
	ul {
		display: grid;
		gap: 2px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li button {
		inline-size: 100%;
		display: flex;
		align-items: center;
		gap: 11px;
		padding: 5px 8px;
		border: 1px solid transparent;
		background: none;
		color: var(--dx-ink-2);
		text-align: start;
		font: inherit;
		cursor: pointer;
	}
	li button:hover,
	li button:focus-visible {
		background: var(--dx-line);
		color: var(--dx-ink);
	}
	li button.on {
		border-color: var(--dx-line-2);
		background: var(--dx-sunk);
		color: var(--dx-ink);
	}
	.tick {
		display: inline-flex;
		color: var(--dx-accent);
		flex: none;
	}
	.words {
		flex: 1;
		display: grid;
		gap: 1px;
		min-inline-size: 0;
	}
	.name {
		font-size: 13.5px;
		font-weight: 600;
	}
	.motto {
		overflow: hidden;
		color: var(--dx-ink-3);
		font-size: 12px;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.strict {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		margin-block-start: 6px;
		padding: 10px 8px 4px;
		border-block-start: 1px solid var(--dx-line);
	}
	.seg {
		display: inline-flex;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		overflow: hidden;
	}
	.seg button {
		padding: 4px 10px;
		border: 0;
		background: none;
		color: var(--dx-ink-3);
		font: 400 11.5px / 1.3 var(--dx-mono);
		cursor: pointer;
	}
	.seg button + button {
		border-inline-start: 1px solid var(--dx-line-2);
	}
	.seg button.on {
		background: color-mix(in oklch, var(--dx-accent) 22%, transparent);
		color: var(--dx-ink);
	}
	.foot {
		margin: 0;
		padding: 8px 8px 6px;
		color: var(--dx-ink-3);
		font-size: 12px;
		line-height: 1.45;
	}
</style>
