<script lang="ts">
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import Button from '#lib/dx/Button.svelte';
	import { account } from '#lib/account.svelte.ts';
	import GoogleSignIn from './GoogleSignIn.svelte';
	import WhatLeaves from './WhatLeaves.svelte';
	import { accountView } from './view.ts';

	/**
	 * Signing in, in the profile's header beside Edit profile, the one place it lives: offline, Google's button (the
	 * device code in its place while a sign-in waits); signed in, Go offline, which signs this computer out and keeps
	 * everything here. What leaves this computer is one fold under it.
	 */
	void account.load();
	const view = $derived(accountView({ current: account.current, error: account.error, signin: account.signin }));

	let leaving = $state(false);
	let error = $state('');
	async function offline() {
		leaving = true;
		error = '';
		try {
			await account.signOut();
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
		leaving = false;
	}
</script>

{#if view !== 'loading'}
	<div class="acct">
		{#if view === 'error'}
			<p class="dx-soft line">
				Couldn’t read the account: {account.error}
				<button type="button" class="dx-link" onclick={() => void account.refresh()}>Try again</button>
			</p>
		{:else if view === 'signedIn'}
			<Button variant="quiet" busy={leaving} disabled={leaving} onclick={offline} title="Signs this computer out. Your courses and progress stay.">
				{#snippet icon()}<CloudOff aria-hidden="true" />{/snippet}
				Go offline
			</Button>
			{#if error}<p class="dx-error" role="alert">{error}</p>{/if}
		{:else}
			<GoogleSignIn />
		{/if}
		<WhatLeaves />
	</div>
{/if}

<style>
	.acct {
		display: grid;
		justify-items: start;
		gap: 8px;
		min-inline-size: 0;
	}
	.line,
	.dx-error {
		margin: 0;
		font-size: 13px;
	}
</style>
