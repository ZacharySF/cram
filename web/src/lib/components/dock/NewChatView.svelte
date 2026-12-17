<script lang="ts">
	import type { CourseStore } from '#lib/api/events.svelte.ts';
	import type { ChatRole } from '#lib/api/bindings.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import Attached from './Attached.svelte';
	import Composer from './Composer.svelte';
	import RoleButton from './RoleButton.svelte';
	import { NewChatSession } from './new-chat-session.svelte.ts';
	import { withRole, type NewChatDraft } from './new-chat.ts';
	import { NEW_TAB } from '#lib/dock.svelte.ts';

	/**
	 * A new chat in its dock tab, before its first message: the role button and the attached units on top (both
	 * change the draft), the message box at the foot with the cursor in it. Sending creates the chat.
	 */
	let { store, draft }: { store: CourseStore; draft: NewChatDraft } = $props();

	const session = new NewChatSession(
		() => store,
		() => draft
	);
	let composer = $state<HTMLTextAreaElement>();

	$effect(() => {
		if (ui.dock.focusTab !== NEW_TAB || !composer) return;
		composer.focus();
		ui.dock.focusTab = null;
	});

	const set = (d: NewChatDraft) => ui.dock.setDraft(store.id, d);
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section class="chat" aria-label="New chat" ondragover={(e) => session.dragOver(e)} ondragleave={(e) => session.dragLeave(e)} ondrop={(e) => session.drop(e)}>
	<div class="log">
		<p class="meta">
			<RoleButton role={draft.role} empty onpick={(r: ChatRole) => set(withRole(draft, r))} />
			<Attached {store} role={draft.role} unitIds={draft.unitIds} onchange={(unitIds) => set({ ...draft, unitIds })} />
		</p>
	</div>
	<Composer {session} bind:el={composer} />
</section>

<style>
	.chat {
		--col: 760px;
		--side: max(16px, calc((100% - var(--col)) / 2));
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto;
		grid-template-columns: minmax(0, 1fr);
		min-block-size: 0;
		block-size: 100%;
	}
	.log {
		overflow: auto;
		padding: 28px var(--side) 12px;
	}
	.meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 12px;
		margin: 0;
	}
</style>
