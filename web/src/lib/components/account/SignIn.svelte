<script lang="ts">
	import { onMount } from 'svelte';
	import { goto, replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import Logo from '#lib/dx/Logo.svelte';
	import DotField from '#lib/dx/DotField.svelte';
	import { account } from '#lib/account.svelte.ts';
	import GoogleButton from './GoogleButton.svelte';
	import ProfileStep from './ProfileStep.svelte';

	/**
	 * The first page: the wordmark, one line, Continue with Google, making a profile on this computer (no online
	 * account needed) and a quiet way to go on without either. Right after the first sign-in it holds the one "Nice to
	 * meet you" step instead. A failed sign-in comes back as `/?signinError=…` and shows here in plain words, as does
	 * Google sign-in not being set up yet; `/?signin=1` opens it for someone who went on without an account.
	 */
	let error = $state(page.url.searchParams.get('signinError') ?? '');
	let going = $state(false);
	let skipping = $state(false);
	let making = $state(false);

	onMount(() => {
		// keep the message, drop it from the address so a reload doesn't show it again
		if (!page.url.searchParams.has('signinError')) return;
		const url = new URL(page.url.href);
		url.searchParams.delete('signinError');
		replaceState(url, {});
	});

	// a saved profile on this computer opens home (the gate follows); `/?signin=1` is left behind
	$effect(() => {
		if (making && account.local && page.url.searchParams.has('signin')) void goto('/', { replaceState: true });
	});

	async function google() {
		going = true;
		error = '';
		try {
			await account.signIn();
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
			going = false;
		}
	}

	async function skip() {
		skipping = true;
		error = '';
		try {
			await account.skip();
			if (page.url.searchParams.has('signin')) await goto('/', { replaceState: true });
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
			skipping = false;
		}
	}
</script>

<main class="signin">
	<div class="band" aria-hidden="true"><DotField energy={0.15} /></div>
	{#if account.needsSchool || making}
		<section class="panel dx-pane step">
			<ProfileStep local={making} onback={() => (making = false)} />
		</section>
	{:else}
		<section class="panel dx-pane" aria-labelledby="signin-title">
			<h1 class="word" id="signin-title"><Logo size={44} /></h1>
			<p class="what dx-soft">Your classes, turned into courses that teach you a little every day.</p>
			{#if error}<p class="oops" role="alert">{error}</p>{/if}
			<GoogleButton wide busy={going} disabled={going || skipping} onclick={google} />
			<Button variant="secondary" size="lg" wide disabled={going || skipping} onclick={() => ((making = true), (error = ''))}>Make a profile on this computer</Button>
			<button type="button" class="skip" disabled={going || skipping} onclick={skip}>Use without an account</button>
			<p class="privacy dx-faint">We only use your Google name, email and photo. A profile on this computer stays on it.</p>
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
		block-size: 260px;
		translate: 0 -50%;
		opacity: 0.85;
		pointer-events: none;
	}
	.panel {
		position: relative;
		display: grid;
		justify-items: center;
		gap: 16px;
		inline-size: min(440px, 100%);
		padding: 48px 44px 36px;
		border-radius: 0;
		text-align: center;
	}
	.panel.step {
		justify-items: stretch;
		padding: 40px 30px 32px;
		text-align: start;
	}
	.word {
		margin: 0 0 4px;
		display: flex;
		justify-content: center;
	}
	.what {
		margin: 0 0 14px;
		font-size: 16px;
		line-height: 1.45;
		max-inline-size: 30ch;
		text-wrap: balance;
	}
	.oops {
		margin: 0;
		inline-size: 100%;
		padding: 10px 12px;
		border-radius: var(--dx-r);
		background: color-mix(in oklch, var(--dx-a2) 10%, var(--dx-sunk));
		border: 1px solid color-mix(in oklch, var(--dx-a2) 30%, transparent);
		color: var(--dx-ink-2);
		font-size: 13.5px;
		line-height: 1.45;
	}
	.skip {
		padding: 6px 4px;
		border: 0;
		background: none;
		color: var(--dx-ink-2);
		font: 500 14px / 1 var(--dx-sans);
		text-decoration: underline;
		text-decoration-color: var(--dx-line-3);
		text-underline-offset: 4px;
		cursor: pointer;
	}
	.skip:hover:not(:disabled) {
		color: var(--dx-ink);
	}
	.skip:disabled {
		cursor: default;
		opacity: 0.6;
	}
	.skip:focus-visible {
		outline: 2px solid var(--dx-accent);
		outline-offset: 2px;
		border-radius: 4px;
	}
	.privacy {
		margin: 14px 0 0;
		padding-block-start: 16px;
		border-block-start: 1px solid var(--dx-line);
		inline-size: 100%;
		font-size: 12.5px;
	}
	@media (max-width: 520px) {
		.panel {
			padding: 36px 22px 28px;
		}
	}
</style>
