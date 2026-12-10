<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import Loader from '#lib/dx/Loader.svelte';
	import Logo from '#lib/dx/Logo.svelte';
	import { account } from '#lib/account.svelte.ts';
	import GoogleSignIn from './GoogleSignIn.svelte';

	/**
	 * The frame of the account pages (profile, someone's profile, friends): the cram! wordmark home, Profile and
	 * Friends, then the page once the account is known. A page that works with the profile made on this computer says
	 * `local`; without an online account any other shows a calm line saying it needs one, with Google's button. `foot`
	 * shows under whichever of those, account or not (the profile's Look, which needs none).
	 */
	let { local = false, children, foot }: { local?: boolean; children: Snippet; foot?: Snippet } = $props();

	$effect(() => {
		if (!account.current) void account.load();
	});
	const path = $derived(page.url.pathname);
	const open = $derived(!!account.current?.signedIn || (local && !!account.local));
</script>

<main class="people">
	<header class="top">
		<a class="mark" href="/" aria-label="CRAM, all courses"><Logo size={28} /></a>
		<span class="grow"></span>
		{#if account.current?.signedIn || account.local}
			<nav class="nav" aria-label="People">
				<a href="/profile" aria-current={path === '/profile' ? 'page' : undefined}>Profile</a>
				<a href="/friends" aria-current={path === '/friends' ? 'page' : undefined}>Friends</a>
			</nav>
		{/if}
	</header>

	{#if !account.current && account.error}
		<div class="calm">
			<h1 class="dx-title">Couldn’t reach your account</h1>
			<p class="dx-soft">{account.error}</p>
			<p><button type="button" class="dx-link" onclick={() => void account.refresh()}>Try again</button> · <a href="/">All courses</a></p>
		</div>
	{:else if !account.current}
		<div class="calm"><Loader kind="breathe" size={20} label="Loading" /></div>
	{:else if !open && local}
		<div class="calm">
			<h1 class="dx-title">No profile yet</h1>
			<p class="dx-soft">Make one on this computer with your name, school and major. Adding friends needs an online account.</p>
			<p><a class="dx-link" href="/?signin=1">Make a profile on this computer</a> · <a href="/">All courses</a></p>
		</div>
	{:else if !open}
		<div class="calm">
			<h1 class="dx-title">Friends need an online account</h1>
			<p class="dx-soft">
				Adding friends, seeing their profiles and sending them courses work through a CRAM account. Your courses{account.local ? ' and your profile' : ''} work without one, on this computer.
			</p>
			<div class="go"><GoogleSignIn /></div>
			<p><a href={account.local ? '/profile' : '/'}>{account.local ? 'Your profile' : 'All courses'}</a></p>
		</div>
	{:else}
		{@render children()}
	{/if}
	{@render foot?.()}
</main>

<style>
	.people {
		max-inline-size: 1200px;
		margin-inline: auto;
		padding: 18px 24px 64px;
		display: grid;
		align-content: start;
		gap: 32px;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 12px;
		min-block-size: 44px;
	}
	.mark {
		display: inline-flex;
		line-height: 1;
		letter-spacing: 0.02em;
		color: var(--dx-ink);
		text-decoration: none;
	}
	.grow {
		flex: 1;
	}
	.nav {
		display: flex;
		gap: 4px;
	}
	.nav a {
		display: inline-flex;
		align-items: center;
		block-size: 32px;
		padding: 0 14px;
		border-radius: var(--dx-r);
		color: var(--dx-ink-2);
		font: 500 14px / 1 var(--dx-sans);
		text-decoration: none;
	}
	.nav a:hover {
		color: var(--dx-ink);
		background: var(--dx-line);
	}
	.nav a[aria-current='page'] {
		color: var(--dx-ink);
		border: 1px solid var(--dx-line-2);
	}
	.calm {
		display: grid;
		justify-items: center;
		gap: 12px;
		padding-block-start: 10vh;
		text-align: center;
	}
	.calm h1,
	.calm p {
		margin: 0;
		max-inline-size: 48ch;
	}
	.go {
		display: grid;
		justify-items: center;
		gap: 10px;
		margin-block: 4px;
	}
	@media (max-width: 600px) {
		.people {
			padding: 10px 12px 48px;
		}
	}
</style>
