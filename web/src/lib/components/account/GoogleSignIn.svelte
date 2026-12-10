<script lang="ts">
	import { account } from '#lib/account.svelte.ts';
	import DeviceCode from './DeviceCode.svelte';
	import GoogleButton from './GoogleButton.svelte';

	/**
	 * Sign in with Google from inside the app: Google's button, or with `quiet` a plain link. Pressing it shows the
	 * device code in place (see DeviceCode). When it can't start (sign-in not set up yet, no connection) the server's
	 * sentence shows beneath, calmly, in place.
	 */
	let { quiet = false }: { quiet?: boolean } = $props();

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
{:else if quiet}
	<button type="button" class="dx-link" disabled={going} onclick={go}>Sign in with Google</button>
{:else}
	<GoogleButton busy={going} disabled={going} onclick={go} />
{/if}
{#if error}<p class="said dx-soft" role="status">{error}</p>{/if}

<style>
	.said {
		flex-basis: 100%;
		margin: 0;
		font-size: 14px;
	}
</style>
