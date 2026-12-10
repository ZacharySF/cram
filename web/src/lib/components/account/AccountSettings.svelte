<script lang="ts">
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import { account } from '#lib/account.svelte.ts';
	import Face from './Face.svelte';
	import GoogleSignIn from './GoogleSignIn.svelte';
	import WhatLeaves from './WhatLeaves.svelte';

	/**
	 * Settings › Account, the one place signing in lives once the first launch is past: offline (the default), it says
	 * CRAM works fully without an account and offers Google's button, with the device code in its place while a sign-in
	 * waits. Signed in, it shows who, links to the profile and friends, and "Go offline", which signs this computer out
	 * and keeps everything here. What leaves this computer is one fold away either way. Mounted on the profile page and
	 * in a course's settings; it renders its own heading.
	 */
	void account.load();
	const me = $derived(account.current?.signedIn ? (account.me ?? null) : null);
	const onProfile = $derived(page.url.pathname === '/profile');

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

<section class="acct" id="account" aria-labelledby="account-title">
	<h2 class="dx-label" id="account-title">Account</h2>
	{#if !account.current && account.error}
		<p class="dx-soft line">Couldn’t read the account here: {account.error}</p>
		<button type="button" class="dx-link" onclick={() => void account.refresh()}>Try again</button>
	{:else if !account.current}
		<Loader kind="breathe" size={14} label="Loading the account" />
	{:else if me && account.signin?.state !== 'done'}
		<div class="who">
			<Face person={account.who ?? me} size={40} />
			<span class="words">
				<span class="name">{me.name}</span>
				<span class="dx-faint mail">{me.email}</span>
			</span>
		</div>
		<p class="dx-soft line">
			Signed in. Friends, your profile and sending courses work.
			{#if !onProfile}<a class="dx-link" href="/profile">Profile</a> ·{/if}
			<a class="dx-link" href="/friends">Friends</a>
		</p>
		<div class="acts">
			<Button busy={leaving} disabled={leaving} onclick={offline}>
				{#snippet icon()}<CloudOff aria-hidden="true" />{/snippet}
				Go offline
			</Button>
			<span class="dx-hint">Signs this computer out. Your courses and progress stay; nothing more is sent.</span>
		</div>
		{#if error}<p class="dx-error" role="alert">{error}</p>{/if}
	{:else}
		{#if !account.signin}
			<p class="dx-soft line">
				Offline. CRAM works fully without an account. Sign in to add friends, send them courses and show courses on your profile.
			</p>
		{/if}
		<div class="go"><GoogleSignIn /></div>
	{/if}
	<WhatLeaves />
</section>

<style>
	.acct {
		display: grid;
		justify-items: start;
		gap: 12px;
		min-inline-size: 0;
	}
	h2 {
		margin: 0;
	}
	.line {
		margin: 0;
		max-inline-size: 60ch;
		font-size: 14px;
		line-height: 1.5;
	}
	.line a {
		white-space: nowrap;
	}
	.who {
		display: flex;
		align-items: center;
		gap: 12px;
		min-inline-size: 0;
	}
	.words {
		display: grid;
		gap: 2px;
		min-inline-size: 0;
	}
	.name {
		font-size: 15px;
		font-weight: 600;
	}
	.mail {
		font: 400 12px / 1.3 var(--dx-mono);
		overflow-wrap: anywhere;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 14px;
	}
	.acts .dx-hint {
		flex: 1 1 220px;
	}
	.go {
		display: grid;
		justify-items: start;
		gap: 10px;
		inline-size: min(100%, 420px);
	}
	.go :global(.device) {
		justify-items: start;
		text-align: start;
	}
	.dx-error {
		margin: 0;
	}
</style>
