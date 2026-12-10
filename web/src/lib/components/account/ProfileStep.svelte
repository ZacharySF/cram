<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import { account } from '#lib/account.svelte.ts';
	import PhotoSlot from './PhotoSlot.svelte';

	/**
	 * Who you are: a photo, name, school and major. Right after the first Google sign-in it fills the online profile
	 * ("Nice to meet you": the name comes from Google, to fix if it's off; saving or "Not now" both close it for good; a
	 * photo chosen here uploads at once and shows in place of Google's on this computer). With `local` it makes the
	 * profile kept on this computer instead, for learners without an online account, and the photo uploads with it;
	 * `onback` closes it. Home follows either way.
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
				onback?.();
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
	<div class="top">
		<PhotoSlot {name} picture={local ? account.local?.picture : account.who?.picture} size={84} hold={local && !account.local} bind:pending={photo} bind:error={photoError} />
		<div class="hello">
			<h1 class="dx-title">{local ? 'Your profile' : 'Nice to meet you'}</h1>
			<p class="dx-soft">
				{local ? 'Your name and face on this computer. Nothing here leaves it.' : 'Add your school so classmates know it’s you. Fix your name if Google has it wrong.'}
			</p>
		</div>
	</div>
	{#if photoError}<p class="dx-error" role="alert">{photoError}</p>{/if}
	<label class="dx-field">
		<span class="dx-label">Name</span>
		<!-- svelte-ignore a11y_autofocus -->
		<input class="dx-input" autocomplete="name" bind:value={name} aria-invalid={!name.trim() || undefined} autofocus={local} />
	</label>
	<div class="pair">
		<label class="dx-field">
			<span class="dx-label">School</span>
			<!-- svelte-ignore a11y_autofocus -->
			<input class="dx-input" autocomplete="organization" placeholder="Texas A&M University" bind:value={school} autofocus={!local} />
		</label>
		<label class="dx-field">
			<span class="dx-label">Major</span>
			<input class="dx-input" placeholder="Electrical Engineering" bind:value={major} />
		</label>
	</div>
	<p class="dx-hint">{local ? 'Sign in later to show it to friends; CRAM asks before anything goes online.' : 'Shown on your CRAM profile. Change it any time from You.'}</p>
	{#if sent !== null}<p class="dx-faint sending" role="status">Uploading your photo… {Math.round(sent * 100)}%</p>{/if}
	{#if error}<p class="dx-error" role="alert">{error}</p>{/if}
	<div class="actions">
		<Button type="submit" variant="primary" size="lg" {busy} disabled={!name.trim()}>{local ? 'Save' : 'Continue'}</Button>
		{#if local}
			<Button variant="quiet" size="lg" disabled={busy} onclick={onback}>Cancel</Button>
		{:else}
			<Button variant="quiet" size="lg" disabled={busy} onclick={() => account.schoolAsked()}>Not now</Button>
		{/if}
	</div>
</form>

<style>
	.step {
		display: grid;
		gap: 16px;
		inline-size: min(460px, 100%);
	}
	.top {
		display: flex;
		align-items: center;
		gap: 20px;
		margin-block-end: 6px;
	}
	.hello {
		display: grid;
		gap: 8px;
		min-inline-size: 0;
	}
	.hello p {
		font-size: 14.5px;
		line-height: 1.5;
	}
	p {
		margin: 0;
	}
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
	}
	.dx-input {
		min-block-size: 42px;
		font-size: 15px;
	}
	.actions {
		display: flex;
		gap: 8px;
		margin-block-start: 6px;
	}
	@media (max-width: 480px) {
		.top {
			flex-direction: column;
			align-items: start;
		}
		.pair {
			grid-template-columns: 1fr;
		}
	}
</style>
