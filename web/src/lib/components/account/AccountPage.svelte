<script lang="ts">
	import type { Snippet } from 'svelte';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import { page } from '$app/state';
	import Loader from '#lib/dx/Loader.svelte';
	import Logo from '#lib/dx/Logo.svelte';
	import { account } from '#lib/account.svelte.ts';
	import GoogleSignIn from './GoogleSignIn.svelte';
	import WhatLeaves from './WhatLeaves.svelte';

	/**
	 * The frame of the people pages: the CRAM mark and a way back to the courses, then You and (signed in) Friends as
	 * dithered tabs, then the page once the account is known. `online` pages (friends, someone's profile) need a
	 * signed-in account: signed out they show one calm block saying why, with Google's button and what leaves this
	 * computer; nothing else asks. /profile works for everyone and is never gated.
	 */
	let { online = false, children }: { online?: boolean; children: Snippet } = $props();

	$effect(() => {
		if (!account.current) void account.load();
	});
	const path = $derived(page.url.pathname);
	const signedIn = $derived(!!account.current?.signedIn);
</script>

<main class="people">
	<header class="top">
		<a class="mark" href="/" aria-label="CRAM, all courses"><Logo size={26} /></a>
		<nav class="tabs" aria-label="You and friends">
			<a class="dx-dith" href="/profile" aria-current={path === '/profile' ? 'page' : undefined}>You</a>
			{#if signedIn}<a class="dx-dith" href="/friends" aria-current={path === '/friends' ? 'page' : undefined}>Friends</a>{/if}
		</nav>
		<span class="grow"></span>
		<a class="back dx-dith" href="/"><ArrowLeft aria-hidden="true" />Courses</a>
	</header>

	{#if !account.current && account.error}
		<div class="calm">
			<h1 class="dx-title">Couldn’t read the account</h1>
			<p class="dx-soft">{account.error}</p>
			<button type="button" class="dx-link" onclick={() => void account.refresh()}>Try again</button>
		</div>
	{:else if !account.current}
		<div class="calm"><Loader kind="breathe" size={20} label="Loading" /></div>
	{:else if online && !signedIn}
		<div class="calm">
			<h1 class="dx-title">Friends are an online thing</h1>
			<p class="dx-soft">
				Adding friends, seeing their courses and sending them yours work through a CRAM account. Everything else works without one, on this computer.
			</p>
			<div class="go"><GoogleSignIn /></div>
			<div class="fold"><WhatLeaves /></div>
		</div>
	{:else}
		{@render children()}
	{/if}
</main>

<style>
	.people {
		max-inline-size: 1180px;
		margin-inline: auto;
		padding: 16px 40px 72px;
		display: grid;
		align-content: start;
		gap: 36px;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 22px;
		min-block-size: 48px;
	}
	.mark {
		display: inline-flex;
		line-height: 1;
		color: var(--dx-ink);
		text-decoration: none;
	}
	.grow {
		flex: 1;
	}
	.tabs {
		display: flex;
		gap: 2px;
	}
	.tabs a,
	.back {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		block-size: 32px;
		padding: 0 12px;
		border: 1px solid transparent;
		border-radius: var(--dx-r);
		color: var(--dx-ink-3);
		font: 400 12px / 1 var(--dx-mono);
		text-decoration: none;
	}
	.tabs a:hover,
	.back:hover {
		color: var(--dx-ink);
		text-decoration: none;
	}
	.tabs a[aria-current='page'] {
		color: var(--dx-ink);
		border-color: var(--dx-line-2);
	}
	.back :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.calm {
		display: grid;
		justify-items: center;
		gap: 14px;
		inline-size: min(460px, 100%);
		margin-inline: auto;
		padding-block-start: 9vh;
		text-align: center;
	}
	.calm h1,
	.calm p {
		margin: 0;
	}
	.calm p {
		font-size: 15px;
		line-height: 1.5;
	}
	.go {
		display: grid;
		justify-items: center;
		gap: 10px;
		inline-size: 100%;
		margin-block-start: 6px;
	}
	.fold {
		inline-size: 100%;
		padding-block-start: 14px;
		border-block-start: 1px solid var(--dx-line);
	}
	@media (max-width: 640px) {
		.people {
			padding: 8px 14px 56px;
			gap: 26px;
		}
		.top {
			gap: 10px;
		}
	}
	@media (pointer: coarse) {
		.tabs a,
		.back {
			block-size: 44px;
		}
	}
</style>
