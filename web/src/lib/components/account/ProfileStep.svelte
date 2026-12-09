<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import { account } from '#lib/account.svelte.ts';

	/**
	 * Who you are: name, school and major. Right after the first Google sign-in it fills the online profile (the name
	 * comes from Google, to fix if it's off; saving or "Not now" both close it for good). With `local` it makes the
	 * profile kept on this computer instead, for learners without an online account; `onback` returns to sign-in.
	 * Home follows either way.
	 */
	let { local = false, onback }: { local?: boolean; onback?: () => void } = $props();

	let name = $state(account.me?.name ?? account.local?.name ?? '');
	let school = $state(account.me?.school || account.local?.school || '');
	let major = $state(account.me?.major || account.local?.major || '');
	let busy = $state(false);
	let error = $state('');

	async function save(e: SubmitEvent) {
		e.preventDefault();
		if (busy || !name.trim()) return;
		busy = true;
		error = '';
		const body = { name: name.trim(), school: school.trim(), major: major.trim() };
		try {
			if (local) {
				await account.saveLocal(body);
			} else {
				await account.patchMe(body);
				account.schoolAsked();
			}
		} catch (err) {
			error = err instanceof Error ? err.message : String(err);
			busy = false;
		}
	}
</script>

<form class="step" onsubmit={save}>
	<span class="dx-word word">cram<span class="bang">!</span></span>
	<h1 class="dx-title">{local ? 'Make your profile' : 'Nice to meet you'}</h1>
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
		font-size: 26px;
	}
	.dx-title {
		margin: 0 0 4px;
	}
	.dx-input {
		min-block-size: 44px;
		font-size: 15px;
	}
	.dx-error {
		margin: 0;
	}
	.actions {
		display: grid;
		justify-items: center;
		gap: 8px;
		margin-block-start: 10px;
	}
</style>
