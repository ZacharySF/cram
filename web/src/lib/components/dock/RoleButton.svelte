<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { tick } from 'svelte';
	import type { ChatRole } from '#lib/api/bindings.ts';
	import { ROLE_ABOUT, ROLE_LABEL } from '#lib/model.ts';
	import { ROLES } from './new-chat.ts';

	/**
	 * The role chip at the top of a chat, as a button: a short menu of Tutor, Guide and Builder, each with its line.
	 * `empty` (no messages yet): picking switches this chat's role. Otherwise an agent can't change role
	 * mid-conversation, so the menu offers "New chat as …" and `onpick` opens one. Arrow keys move, Esc closes.
	 */
	let { role, empty, onpick }: { role: ChatRole; empty: boolean; onpick: (r: ChatRole) => void } = $props();

	const uid = $props.id();
	let open = $state(false);
	let wrap = $state<HTMLElement>();

	async function show() {
		open = true;
		await tick();
		wrap?.querySelector<HTMLElement>('[aria-checked=true]')?.focus();
	}
	function hide(back = true) {
		open = false;
		if (back) wrap?.querySelector<HTMLElement>('.chip')?.focus();
	}
	function pick(r: ChatRole) {
		hide();
		if (r !== role) onpick(r);
	}
	function key(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.stopPropagation();
			hide();
			return;
		}
		const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
		if (!d) return;
		e.preventDefault();
		const items = [...(wrap?.querySelectorAll<HTMLElement>('[role=menuitemradio]') ?? [])];
		const i = items.indexOf(document.activeElement as HTMLElement);
		items[(i + d + items.length) % items.length]?.focus();
	}
	$effect(() => {
		if (!open) return;
		const away = (e: PointerEvent) => {
			if (!wrap?.contains(e.target as Node)) hide(false);
		};
		addEventListener('pointerdown', away);
		return () => removeEventListener('pointerdown', away);
	});
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<span class="role-button" bind:this={wrap} onkeydown={key} onfocusout={(e) => open && !wrap?.contains(e.relatedTarget as Node | null) && hide(false)}>
	<button
		type="button"
		class="dx-chip chip"
		aria-haspopup="menu"
		aria-expanded={open}
		aria-controls={`${uid}-menu`}
		title={empty ? 'Change the role' : 'Start a new chat with another role'}
		onclick={() => (open ? hide() : void show())}
	>
		{ROLE_LABEL[role]}<ChevronDown size={12} aria-hidden="true" />
	</button>
	{#if open}
		<div class="menu dx-pane dx-raised" role="menu" id={`${uid}-menu`} aria-label={empty ? 'Role' : 'New chat as'}>
			{#each ROLES as r (r)}
				<button type="button" role="menuitemradio" aria-checked={r === role} class="item dx-dith" class:on={r === role} tabindex="-1" onclick={() => pick(r)}>
					<span class="name">{r === role || empty ? ROLE_LABEL[r] : `New chat as ${ROLE_LABEL[r]}`}</span>
					<span class="about">{ROLE_ABOUT[r]}</span>
				</button>
			{/each}
		</div>
	{/if}
</span>

<style>
	.role-button {
		position: relative;
		display: inline-flex;
	}
	/* the chip's own type and ink (`.dx button` resets buttons to the body's) */
	.chip {
		gap: 4px;
		font-family: var(--dx-mono);
		font-size: 11px;
		color: var(--dx-ink-2);
	}
	.chip:hover,
	.chip[aria-expanded='true'] {
		border-color: var(--dx-line-3);
		color: var(--dx-ink);
	}
	.chip :global(svg) {
		color: var(--dx-ink-3);
	}
	.menu {
		position: absolute;
		inset-block-start: calc(100% + 4px);
		inset-inline-start: 0;
		z-index: 40;
		inline-size: min(300px, 80vw);
		padding: 4px;
		display: grid;
		gap: 1px;
	}
	.item {
		display: grid;
		gap: 2px;
		padding: 7px 10px 8px;
		border: 0;
		border-radius: var(--dx-r);
		background: none;
		text-align: start;
		cursor: pointer;
		color: var(--dx-ink-2);
	}
	.item:hover,
	.item:focus-visible,
	.item.on {
		color: var(--dx-ink);
	}
	.item:focus-visible {
		outline: 1px solid var(--dx-chat);
		outline-offset: -1px;
	}
	.name {
		font-family: var(--dx-mono);
		font-size: 12px;
	}
	.about {
		font-size: 12.5px;
		line-height: 1.4;
		color: var(--dx-ink-3);
	}
</style>
