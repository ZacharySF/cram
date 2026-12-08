<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import Send from '@lucide/svelte/icons/send-horizontal';
	import Button from '#lib/dx/Button.svelte';
	import ChatList from '#lib/components/dock/ChatList.svelte';
	import { CHAT, CHATS } from '../data.ts';
	import { DOCK_CHATS } from './data.ts';

	/**
	 * The agent dock today under 760px (dock/Dock.svelte's `.layer`), static: fixed over the whole screen on the solid
	 * pane, the resize edge and collapse icon gone and a close X in their place; the chat tree open as it starts,
	 * then ChatView (role chip, title, unit link, the log, the composer without the key hints a coarse pointer drops).
	 */
	const open = CHATS.find((c) => c.active)!;
</script>

<aside class="dock dx-pane" aria-label="Agents">
	<header class="bar">
		<span class="list-toggle"><span class="dx-label">Chats</span><span class="count dx-label num">{DOCK_CHATS.length}</span><ChevronDown size={14} aria-hidden="true" /></span>
		<span class="grow"></span>
		<Button variant="quiet">{#snippet icon()}<Plus />{/snippet}New chat</Button>
		<span class="dx-icon"><X /></span>
	</header>
	<div class="tree"><ChatList chats={DOCK_CHATS} active={open.id} onpick={() => {}} /></div>
	<section class="chat">
		<header class="head">
			<div class="meta">
				<span class="dx-chip">Tutor</span>
				<h3 class="chat-title">{open.title}</h3>
			</div>
			<p class="units dx-label"><a href="#map">{open.unit}</a></p>
		</header>
		<div class="log">
			{#each CHAT as m, i (i)}
				<article class="msg">
					{#if m.who === 'you'}<div class="you dx-pane"><p>{m.text}</p></div>{:else}<div class="agent"><p>{m.text}</p></div>{/if}
				</article>
			{/each}
		</div>
		<div class="compose">
			<div class="field">
				<span class="placeholder">Message the tutor</span>
				<span class="dx-icon"><Send /></span>
			</div>
		</div>
	</section>
</aside>

<style>
	.dock {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto auto minmax(0, 1fr);
		border: 0;
		background: var(--dx-pane-solid);
		padding-block-end: 34px;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 4px 4px 4px 6px;
		border-block-end: 1px solid var(--dx-line);
	}
	.list-toggle {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-block-size: var(--dx-tap);
		padding: 0 8px;
		color: var(--dx-ink-3);
	}
	.count {
		color: var(--dx-ink-2);
	}
	.grow {
		flex: 1;
	}
	.tree {
		max-block-size: 200px;
		overflow: hidden;
		border-block-end: 1px solid var(--dx-line);
	}
	/* ChatList's rows under a coarse pointer */
	.tree :global(button) {
		min-block-size: 44px;
	}

	/* dock/ChatView.svelte */
	.chat {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		min-block-size: 0;
	}
	.head {
		display: grid;
		gap: 6px;
		padding: 10px 14px;
		border-block-end: 1px solid var(--dx-line);
	}
	.meta {
		display: flex;
		align-items: center;
		gap: 10px;
		min-inline-size: 0;
	}
	.chat-title {
		margin: 0;
		font-size: 14px;
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.units {
		margin: 0;
	}
	.log {
		overflow: hidden;
		padding: 14px 14px 8px;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 12px;
		font-size: 14.5px;
		line-height: 1.55;
	}
	.msg {
		display: grid;
		gap: 6px;
	}
	.msg p {
		margin: 0;
	}
	.you {
		padding: 8px 12px;
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		margin-inline-start: 12%;
	}
	.agent {
		color: var(--dx-ink);
	}
	.compose {
		display: grid;
		gap: 6px;
		padding: 10px;
		border-block-start: 1px solid var(--dx-line);
	}
	.field {
		display: flex;
		align-items: flex-end;
		gap: 4px;
		padding: 4px 4px 4px 12px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.placeholder {
		flex: 1;
		min-block-size: 32px;
		padding: 10px 0 6px;
		color: var(--dx-ink-3);
	}
</style>
