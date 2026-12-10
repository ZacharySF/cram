<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import Logo from '#lib/dx/Logo.svelte';
	import { account } from '#lib/account.svelte.ts';
	import PhotoSlot from './PhotoSlot.svelte';

	/**
	 * Who you are: a photo, name, school and major. Right after the first Google sign-in it fills the online profile
	 * (the name comes from Google, to fix if it's off; saving or "Not now" both close it for good; a photo chosen here
	 * uploads at once and shows in place of Google's on this computer). With `local` it makes the profile kept on this
	 * computer instead, for learners without an online account, and the photo uploads with it; `onback` returns to
	 * sign-in. Home follows either way.
	 */
	let { local = false, onback }: { local?: boolean; onback?: () => void } = $props();

	let name = $state(account.me?.name ?? account.local?.name ?? '');
	let school = $state(account.me?.school || account.local?.school || '');
	let major = $state(account.me?.major || account.local?.major || '');
	let photo = $state<Blob | null>(null);
	let sent = $state<number | null>(null);
	let busy = $state(false);
	let error = $state('');
	let photoError = $state('');

	async function save(e: SubmitEvent) {
		e.preventDefault();
		if (busy || !name.trim()) return;
		busy = true;
		error = '';
		const body = { name: name.trim(), school: school.trim(), major: major.trim() };
		try {
			if (local) {
				await account.saveLocal(body, photo, (s) => (sent = s));
			} else {
				await account.patchMe(body);
				account.schoolAsked();
			}
		} catch (err) {
			const why = err instanceof Error ? err.message : String(err);
			error = sent === null ? why : `Your profile is saved, but the photo didn’t upload: ${why} Continue to try again, or remove the photo.`;
			busy = false;
		} finally {
			sent = null;
		}
	}
</script>

<form class="step" onsubmit={save}>
	<span class="word"><Logo size={26} /></span>
	<h1 class="dx-title">{local ? 'Make your profile' : 'Nice to meet you'}</h1>
	<div class="photo">
		<PhotoSlot {name} picture={local ? account.local?.picture : account.who?.picture} size={88} hold={local && !account.local} bind:pending={photo} bind:error={photoError} />
	</div>
	{#if photoError}<p class="dx-error" role="alert">{photoError}</p>{/if}
	<label class="dx-field">
		<span class="dx-label">Your name</span>
		<!-- svelte-ignore a11y_autofocus -->
		<input class="dx-input" autocomplete="name" bind:value={name} aria-invalid={!name.trim() || undefined} autofocus={local} />
	</label>
	<label class="dx-field">
		<span class="dx-label">Your school</span>
		<!-- svelte-ignore a11y_autofocus -->
		<input class="dx-input" autocomplete="organization" placeholder="Texas A&M University Galveston" bind:value={school} autofocus={!local} />
	</label>
	<label class="dx-field">
		<span class="dx-label">Your major</span>
		<input class="dx-input" placeholder="Marine Biology" bind:value={major} />
		<span class="dx-hint">{local ? 'Kept on this computer. Sign in with Google later to add friends.' : 'Shown on your profile, so classmates can find you.'}</span>
	</label>
	{#if sent !== null}<p class="dx-faint sending" role="status">Uploading your photo… {Math.round(sent * 100)}%</p>{/if}
	{#if error}<p class="dx-error" role="alert">{error}</p>{/if}
	<div class="actions">
		<Button type="submit" variant="primary" size="lg" wide {busy} disabled={!name.trim()}>Continue</Button>
		{#if local}
			<Button variant="quiet" disabled={busy} onclick={onback}>Back</Button>
		{:else}
			<Button variant="quiet" disabled={busy} onclick={() => account.schoolAsked()}>Not now</Button>
		{/if}
	</div>
</form>

<style>
	.step {
		display: grid;
		gap: 18px;
		inline-size: min(380px, 100%);
	}
	.word {
		display: flex;
	}
	.dx-title {
		margin: 0 0 4px;
	}
	.dx-input {
		min-block-size: 44px;
		font-size: 15px;
	}
	.dx-error,
	.sending {
		margin: 0;
	}
	.photo {
		justify-self: start;
	}
	.actions {
		display: grid;
		justify-items: center;
		gap: 8px;
		margin-block-start: 10px;
	}
</style>
