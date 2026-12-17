<script lang="ts">
	import FastForward from '@lucide/svelte/icons/fast-forward';
	import Button from '#lib/dx/Button.svelte';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/** The escape under a tutor's question: the tutor explains it outright this turn, then asks one check. */
	let { chatId, disabled = false }: { chatId: string; disabled?: boolean } = $props();
	let busy = $state(false);

	async function tell() {
		if (busy) return;
		busy = true;
		try {
			await api.justTellMe(chatId);
		} catch (e) {
			ui.say(`Couldn’t ask for the answer: ${message(e)}`);
		} finally {
			busy = false;
		}
	}
</script>

<div class="escape">
	<Button size="md" onclick={tell} {busy} {disabled}>{#snippet icon()}<FastForward aria-hidden="true" />{/snippet}Just tell me</Button>
	<span class="dx-hint">I’ll explain it, then ask one check.</span>
</div>

<style>
	.escape {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
	}
</style>
