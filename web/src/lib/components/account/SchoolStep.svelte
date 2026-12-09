<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import { account } from '#lib/account.svelte.ts';

	/**
	 * The one question after the first sign-in: your school (and your name, from Google, to fix if it's off). Saving
	 * or "Not now" both close it for good; home follows.
	 */
	let name = $state(account.me?.name ?? '');
	let school = $state('');
	let busy = $state(false);
	let error = $state('');

	async function save(e: SubmitEvent) {
		e.preventDefault();
		if (busy || !name.trim()) return;
		busy = true;
		error = '';
		try {
			await account.patchMe({ name: name.trim(), school: school.trim() });
			account.schoolAsked();
		} catch (err) {
			error = err instanceof Error ? err.message : String(err);
			busy = false;
		}
	}
</script>

<form class="step" onsubmit={save}>
	<span class="dx-word word">cram<span class="bang">!</span></span>
	<h1 class="dx-title">Nice to meet you</h1>
	<label class="dx-field">
		<span class="dx-label">Your name</span>
		<input class="dx-input" autocomplete="name" bind:value={name} aria-invalid={!name.trim() || undefined} />
	</label>
	<label class="dx-field">
		<span class="dx-label">Your school</span>
		<!-- svelte-ignore a11y_autofocus -->
		<input class="dx-input" autocomplete="organization" placeholder="Texas A&M University Galveston" bind:value={school} autofocus />
		<span class="dx-hint">Shown on your profile, so classmates can find you.</span>
	</label>
	{#if error}<p class="dx-error" role="alert">{error}</p>{/if}
	<div class="actions">
		<Button type="submit" variant="primary" size="lg" wide {busy} disabled={!name.trim()}>Continue</Button>
		<Button variant="quiet" disabled={busy} onclick={() => account.schoolAsked()}>Not now</Button>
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
