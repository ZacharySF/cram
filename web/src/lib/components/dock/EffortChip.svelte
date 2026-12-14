<script lang="ts">
	import Gauge from '@lucide/svelte/icons/gauge';
	import EffortSlider, { EFFORT_LABEL, canThink } from '#lib/components/EffortSlider.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { Chat, Effort } from '#lib/api/bindings.ts';
	import { rememberChatEffort } from '#lib/effort.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/** The composer's effort control: opens the slider; the pick sticks to this chat (and the next new one). */
	let { chat, store }: { chat: Chat; store: CourseStore } = $props();

	const model = $derived(store.graph.value?.course.settings.model ?? '');
	const able = $derived(canThink(live.agent.value, model));
	let open = $state(false);
	let value = $state<Effort>('normal');
	$effect.pre(() => {
		value = chat.effort;
	});
	// the slider's pick applies at once
	$effect(() => {
		if (value !== chat.effort) void pick(value);
	});

	async function pick(e: Effort) {
		if (e === chat.effort) return;
		rememberChatEffort(store.id, e);
		try {
			store.upsertChat(await api.patchChat(chat.id, { effort: e }));
		} catch (err) {
			value = chat.effort;
			ui.say(`Couldn’t change the effort: ${message(err)}`);
		}
	}
</script>

<div class="effort-chip">
	<button
		type="button"
		class="chip"
		aria-expanded={open}
		aria-pressed={open}
		aria-label={`Effort: ${able ? EFFORT_LABEL[chat.effort] : 'Normal'}. Change how much effort the agent puts in`}
		onclick={() => (open = !open)}
	>
		<Gauge size={12} aria-hidden="true" />
		Effort: {able ? EFFORT_LABEL[chat.effort] : 'Normal'}
	</button>
	{#if open}
		<div class="pop dx-pane dx-raised" role="dialog" aria-label="Effort">
			<EffortSlider bind:value {model} agent={live.agent.value} hint="More effort is slower and uses more of your plan. Applies from the next reply." />
			<button type="button" class="dx-link done" onclick={() => (open = false)}>Done</button>
		</div>
	{/if}
</div>

<style>
	.effort-chip {
		position: relative;
		justify-self: start;
	}
	/* quiet under the box: faint words with no frame, a hairline and the ink once pointed at or open */
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		cursor: pointer;
		min-block-size: 24px;
		padding: 0 6px;
		margin-inline-start: -6px;
		border: 1px solid transparent;
		border-radius: var(--dx-r);
		background: none;
		font: inherit;
		font-size: 12.5px;
		color: var(--dx-ink-3);
		transition:
			color 0.15s var(--dx-ease),
			border-color 0.15s var(--dx-ease);
	}
	.chip:hover,
	.chip:focus-visible,
	.chip[aria-expanded='true'] {
		color: var(--dx-ink);
		border-color: var(--dx-line-2);
	}
	.chip:focus-visible {
		outline: none;
		border-color: var(--dx-chat);
	}
	.pop {
		position: absolute;
		inset-block-end: calc(100% + 6px);
		inset-inline-start: 0;
		z-index: 60;
		/* never past the composer (the size container around the chip), so a narrow dock keeps the whole rail */
		inline-size: min(400px, 100cqi);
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
