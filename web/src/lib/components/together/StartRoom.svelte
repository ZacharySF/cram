<script lang="ts">
	import Users from '@lucide/svelte/icons/users';
	import Button from '#lib/dx/Button.svelte';
	import Check from '#lib/dx/Check.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { AddressKind, RoomAddress } from '#lib/api/bindings.ts';
	import { together } from './room.svelte.ts';

	/**
	 * Start a room on a course: pick which of this computer's addresses it listens on (Tailscale and the first
	 * same-Wi-Fi address are ticked), then Start. Only the room's own routes answer there, each needing the room's code,
	 * and only while the room is open.
	 */
	let { courseId, onstarted }: { courseId: string; onstarted?: () => void } = $props();

	let addresses = $state<RoomAddress[] | null>(null);
	let picked = $state<Record<string, boolean>>({});
	let loadError = $state<string | null>(null);
	let busy = $state(false);
	let error = $state<string | null>(null);

	const KIND: Record<AddressKind, string> = { tailscale: 'Tailscale', lan: 'Same Wi-Fi', loopback: 'This computer only', other: 'Other network' };

	$effect(() => {
		api
			.roomAddresses()
			.then((list) => {
				addresses = list;
				const tail = list.find((a) => a.kind === 'tailscale');
				const lan = list.find((a) => a.kind === 'lan');
				const first = tail ?? lan ?? list[0];
				picked = Object.fromEntries(list.map((a) => [a.ip, a === tail || a === lan || a === first]));
			})
			.catch((e) => (loadError = message(e)));
	});

	const chosen = $derived(addresses?.filter((a) => picked[a.ip]).map((a) => a.ip) ?? []);

	async function start() {
		busy = true;
		error = null;
		try {
			together.apply(await api.hostRoom({ courseId, addresses: chosen }));
			onstarted?.();
		} catch (e) {
			error = message(e);
		} finally {
			busy = false;
		}
	}
</script>

<div class="start">
	{#if loadError}
		<p class="dx-error" role="alert">Couldn’t list this computer’s addresses: {loadError}</p>
	{:else if !addresses}
		<Loader kind="breathe" size={16} label="Finding this computer’s addresses" />
	{:else if !addresses.length}
		<p class="dx-soft">This computer has no address a friend could reach. Join the same Wi-Fi as them, or turn on Tailscale, then try again.</p>
	{:else}
		<fieldset class="where">
			<legend class="dx-label">Where your friend can reach the room</legend>
			{#each addresses as a (a.ip)}
				<Check bind:checked={picked[a.ip]} label={`${KIND[a.kind]} · ${a.ip}`} />
			{/each}
		</fieldset>
		<p class="dx-hint">Tailscale works from anywhere on your tailnet and is encrypted on the way; same Wi-Fi works at home or on campus.</p>
		{#if error}<p class="dx-error" role="alert">{error}</p>{/if}
		<div class="row">
			<Button variant="primary" {busy} disabled={!chosen.length} onclick={start}>{#snippet icon()}<Users />{/snippet}Start the room</Button>
		</div>
	{/if}
</div>

<style>
	.start {
		display: grid;
		gap: 12px;
	}
	.where {
		display: grid;
		gap: 8px;
		margin: 0;
		padding: 0;
		border: 0;
	}
	.where legend {
		margin-block-end: 8px;
	}
	.row {
		display: flex;
		gap: 10px;
	}
</style>
