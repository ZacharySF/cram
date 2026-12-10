<script lang="ts">
	import { account } from '#lib/account.svelte.ts';
	import DeviceCode from './DeviceCode.svelte';
	import GoogleButton from './GoogleButton.svelte';

	/**
	 * Sign in with Google from anywhere in the app: Google's button, then the device code in its place (DeviceCode)
	 * until the sign-in finishes, runs out or is cancelled. When it can't start (sign-in not set up yet, no connection)
	 * the server's sentence shows beneath, calmly.
	 */
	let { wide = false }: { wide?: boolean } = $props();

	let going = $state(false);
	let error = $state('');

	async function go() {
		going = true;
		error = '';
		try {
			await account.signIn();
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
		going = false;
	}
</script>

{#if account.signin}
	<DeviceCode />
{:else}
	<GoogleButton {wide} busy={going} disabled={going} onclick={go} />
	{#if error}<p class="said" role="status">{error}</p>{/if}
{/if}

<style>
	.said {
		margin: 0;
		inline-size: 100%;
		padding: 10px 12px;
		border-radius: var(--dx-r);
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		font-size: 13.5px;
		line-height: 1.45;
	}
</style>
