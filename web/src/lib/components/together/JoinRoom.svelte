<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import { together } from './room.svelte.ts';

	/**
	 * Join a friend's room: paste their invite (`cram-room://address:port/CODE`), or type the address and the code. Your
	 * CRAM connects to theirs; this page keeps talking only to yours.
	 */
	let { autofocus = false, onjoined }: { autofocus?: boolean; onjoined?: () => void } = $props();

	let invite = $state('');
	let busy = $state(false);
	let error = $state<string | null>(null);
	let field = $state<HTMLInputElement>();
	$effect(() => {
		if (autofocus) field?.focus();
	});

	async function join(e: SubmitEvent) {
		e.preventDefault();
		if (!invite.trim()) return;
		busy = true;
		error = null;
		try {
			together.apply(await api.joinRoom({ invite: invite.trim() }));
			invite = '';
			onjoined?.();
		} catch (err) {
			error = message(err);
		} finally {
			busy = false;
		}
	}
</script>

<form class="join" onsubmit={join}>
	<label class="dx-label" for="room-invite">Their invite</label>
	<input
		id="room-invite"
		class="dx-input"
		bind:this={field}
		bind:value={invite}
		placeholder="cram-room://100.101.102.103:7400/ABCD2345"
		autocomplete="off"
		spellcheck="false"
	/>
	<p class="dx-hint">Or the address and the code with a space between. You need to be on the same Wi-Fi, or both on Tailscale.</p>
	{#if error}<p class="dx-error" role="alert">{error}</p>{/if}
	<div><Button variant="primary" type="submit" {busy} disabled={!invite.trim()}>Join</Button></div>
</form>

<style>
	.join {
		display: grid;
		gap: 8px;
	}
</style>
