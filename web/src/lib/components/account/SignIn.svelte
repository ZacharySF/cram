<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import Logo from '#lib/dx/Logo.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import { account } from '#lib/account.svelte.ts';
	import DeviceCode from './DeviceCode.svelte';
	import GoogleButton from './GoogleButton.svelte';
	import ProfileStep from './ProfileStep.svelte';
	import WhatLeaves from './WhatLeaves.svelte';

	/**
	 * The welcome, offered once on a first launch (and at `/?signin=1` when asked for): two equal ways in, "Use without
	 * an account" and Continue with Google, a quiet way to make a profile on this computer only, and what leaves this
	 * computer. Whichever is chosen, it never shows again by itself. Continue with Google shows a short code to type on
	 * the sign-in page, on this or any device, in place of the two ways; why it couldn't start (sign-in not set up yet,
	 * no connection) shows here in plain words. Right after the first sign-in it holds the "Nice to meet you" step.
	 */
	let error = $state('');
	let going = $state(false);
	let skipping = $state(false);
	let making = $state(false);

	async function google() {
		going = true;
		error = '';
		try {
			await account.signIn();
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
		going = false;
	}

	async function skip() {
		skipping = true;
		error = '';
		try {
			await account.cancelSignIn();
			await account.skip();
			if (page.url.searchParams.has('signin')) await goto('/', { replaceState: true });
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
			skipping = false;
		}
	}

	async function made() {
		making = false;
		if (account.local && page.url.searchParams.has('signin')) await goto('/', { replaceState: true });
	}
</script>

<main class="signin">
	<div class="band" aria-hidden="true"><DotField energy={0.15} /></div>
	{#if account.needsSchool || making}
		<section class="panel dx-pane step">
			<ProfileStep local={making} onback={made} />
		</section>
	{:else}
		<section class="panel dx-pane" aria-labelledby="signin-title">
			<h1 class="word" id="signin-title"><Logo size={40} /><span class="sr-only">Welcome to CRAM</span></h1>
			<p class="what dx-soft">Your classes, turned into courses that teach you a little every day.</p>
			{#if error}<p class="oops" role="alert">{error}</p>{/if}
			{#if account.signin}
				<div class="code"><DeviceCode /></div>
				{#if account.signin.state !== 'done'}
					<button type="button" class="skip" disabled={skipping} onclick={skip}>Use without an account instead</button>
				{/if}
			{:else}
				<div class="ways">
					<div class="way">
						<h2 class="dx-label">On this computer</h2>
						<p>Everything stays here. Nothing to sign up for.</p>
						<Button size="lg" wide busy={skipping} disabled={going || skipping} onclick={skip}>Use without an account</Button>
					</div>
					<div class="way">
						<h2 class="dx-label">With friends</h2>
						<p>Add friends and send them courses. Optional, any time.</p>
						<GoogleButton wide busy={going} disabled={going || skipping} onclick={google} />
					</div>
				</div>
				<p class="local dx-faint">
					Just want your name and photo here? <button type="button" class="dx-link" disabled={going || skipping} onclick={() => ((making = true), (error = ''))}>Make a profile on this computer</button>
				</p>
			{/if}
			<div class="fold"><WhatLeaves /></div>
		</section>
	{/if}
</main>

<style>
	.signin {
		position: relative;
		display: grid;
		place-items: center;
		min-block-size: 100dvh;
		padding: 24px;
		overflow: hidden;
	}
	.band {
		position: absolute;
		inset: 50% 0 auto;
		block-size: 300px;
		translate: 0 -50%;
		opacity: 0.85;
		pointer-events: none;
	}
	.panel {
		position: relative;
		display: grid;
		justify-items: center;
		gap: 18px;
		inline-size: min(640px, 100%);
		padding: 44px 40px 28px;
		background-color: color-mix(in oklch, var(--dx-pane-solid) 88%, transparent);
		text-align: center;
	}
	.panel.step {
		justify-items: center;
		inline-size: min(540px, 100%);
		padding: 36px 40px 32px;
		text-align: start;
	}
	.word {
		margin: 0;
		display: flex;
		justify-content: center;
	}
	.what {
		margin: 0 0 8px;
		font-size: 16px;
		line-height: 1.45;
		max-inline-size: 34ch;
		text-wrap: balance;
	}
	.ways {
		display: grid;
		grid-template-columns: 1fr 1fr;
		inline-size: 100%;
		border: 1px solid var(--dx-line);
		border-radius: var(--dx-r);
	}
	.way {
		display: grid;
		grid-template-rows: auto 1fr auto;
		justify-items: start;
		gap: 8px;
		padding: 18px 18px 18px;
		text-align: start;
	}
	.way + .way {
		border-inline-start: 1px solid var(--dx-line);
	}
	.way h2,
	.way p {
		margin: 0;
	}
	.way p {
		margin-block-end: 8px;
		font-size: 14px;
		line-height: 1.45;
		color: var(--dx-ink-2);
	}
	.way :global(.google) {
		block-size: 44px;
		font-size: 14.5px;
	}
	.way :global(.btn.lg) {
		block-size: 44px;
	}
	.code {
		inline-size: 100%;
		padding: 22px 16px;
		border: 1px solid var(--dx-line);
		border-radius: var(--dx-r);
	}
	.local {
		margin: 0;
		font-size: 13.5px;
	}
	.local .dx-link {
		font-size: 12.5px;
	}
	.oops {
		margin: 0;
		inline-size: 100%;
		padding: 10px 12px;
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-2);
		color: var(--dx-ink-2);
		font-size: 13.5px;
		line-height: 1.45;
		text-align: start;
	}
	.skip {
		padding: 6px 4px;
		border: 0;
		background: none;
		color: var(--dx-ink-3);
		font: 400 12px / 1 var(--dx-mono);
		text-decoration: underline dotted;
		text-underline-offset: 0.3em;
		cursor: pointer;
	}
	.skip:hover:not(:disabled) {
		color: var(--dx-ink);
	}
	.fold {
		inline-size: 100%;
		margin-block-start: 6px;
		padding-block-start: 14px;
		border-block-start: 1px solid var(--dx-line);
	}
	@media (max-width: 560px) {
		.signin {
			padding: 14px;
			place-items: start center;
		}
		.panel,
		.panel.step {
			min-inline-size: 0;
			padding: 30px 16px 20px;
		}
		.code {
			padding: 18px 6px;
		}
		.ways {
			grid-template-columns: 1fr;
		}
		.way + .way {
			border-inline-start: 0;
			border-block-start: 1px solid var(--dx-line);
		}
	}
</style>
