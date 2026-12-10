<script lang="ts">
	import Brain from '@lucide/svelte/icons/brain';
	import ThinkingSlider, { THINKING_LABEL, canThink } from '#lib/components/ThinkingSlider.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Chat, Thinking } from '#lib/api/bindings.ts';
	import { rememberChatThinking } from '#lib/thinking.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/** The composer's thinking chip: opens the slider; the pick sticks to this chat (and the next new one). */
	let { chat, store }: { chat: Chat; store: CourseStore } = $props();

	const model = $derived(store.graph.value?.course.settings.model ?? '');
	const able = $derived(canThink(live.agent.value, model));
	let open = $state(false);
	let value = $state<Thinking>('normal');
	$effect.pre(() => {
		value = chat.thinking;
	});
	// the slider's pick applies at once
	$effect(() => {
		if (value !== chat.thinking) void pick(value);
	});

	async function pick(t: Thinking) {
		if (t === chat.thinking) return;
		rememberChatThinking(store.id, t);
		try {
			store.upsertChat(await api.patchChat(chat.id, { thinking: t }));
		} catch (e) {
			value = chat.thinking;
			ui.say(`Couldn’t change how hard it thinks: ${message(e)}`);
		}
	}
</script>

<div class="thinking-chip">
	<button
		type="button"
		class="dx-chip chip"
		aria-expanded={open}
		aria-label={`Thinking: ${able ? THINKING_LABEL[chat.thinking] : 'Normal'}. Change how hard the agent thinks`}
		onclick={() => (open = !open)}
	>
		<Brain size={13} aria-hidden="true" />
		Thinking: {able ? THINKING_LABEL[chat.thinking] : 'Normal'}
	</button>
	{#if open}
		<div class="pop dx-pane dx-raised" role="dialog" aria-label="Thinking">
			<ThinkingSlider bind:value {model} agent={live.agent.value} hint="Max is slower and uses more of your plan. Applies from the next reply." />
			<button type="button" class="dx-link done" onclick={() => (open = false)}>Done</button>
		</div>
	{/if}
</div>

<style>
	.thinking-chip {
		position: relative;
		justify-self: start;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		cursor: pointer;
		min-block-size: 28px;
	}
	.pop {
		position: absolute;
		inset-block-end: calc(100% + 6px);
		inset-inline-start: 0;
		z-index: 60;
		inline-size: min(340px, calc(100vw - 32px));
		padding: 12px 14px;
		display: grid;
		gap: 8px;
	}
	.done {
		justify-self: end;
	}
	@media (pointer: coarse) {
		.chip {
			min-block-size: 44px;
		}
	}
</style>
