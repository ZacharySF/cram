<script lang="ts">
	import Pencil from '@lucide/svelte/icons/pencil';
	import LogOut from '@lucide/svelte/icons/log-out';
	import { goto } from '$app/navigation';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import AccountPage from '#lib/components/account/AccountPage.svelte';
	import ProfileHeader from '#lib/components/account/ProfileHeader.svelte';
	import ProfileCourseTile from '#lib/components/account/ProfileCourseTile.svelte';
	import { account } from '#lib/account.svelte.ts';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { Profile } from '#lib/api/bindings.ts';

	/** Your profile: the header (edit name, school and major in place), your listed courses and who sees each, sign out. */
	const me = $derived(account.current?.me ?? null);
	const meId = $derived(me?.id);

	let profile = $state<Profile | null>(null);
	let error = $state<string | null>(null);
	let attempt = $state(0);

	$effect(() => {
		const id = meId;
		void attempt;
		error = null;
		if (!id) return;
		let alive = true;
		api.user(id).then(
			(p) => {
				if (alive) profile = p;
			},
			(e) => {
				if (alive) error = message(e);
			}
		);
		return () => {
			alive = false;
		};
	});

	let editing = $state(false);
	let draft = $state({ name: '', school: '', major: '' });
	let saving = $state(false);
	let saveError = $state<string | null>(null);

	function edit() {
		if (!me) return;
		draft = { name: me.name, school: me.school ?? '', major: me.major ?? '' };
		saveError = null;
		editing = true;
	}

	async function save(e: SubmitEvent) {
		e.preventDefault();
		const name = draft.name.trim();
		if (!name) {
			saveError = 'Your name can’t be empty.';
			return;
		}
		saving = true;
		saveError = null;
		try {
			await account.patchMe({ name, school: draft.school.trim(), major: draft.major.trim() });
			editing = false;
		} catch (err) {
			saveError = message(err);
		} finally {
			saving = false;
		}
	}

	let leaving = $state(false);
	async function signOut() {
		leaving = true;
		try {
			await account.signOut();
			await goto('/');
		} catch (err) {
			saveError = message(err);
		} finally {
			leaving = false;
		}
	}

	// the header reads the account (fresh after an edit), the courses come from the profile
	const head = $derived(me ? { ...me, friends: me.friends ?? profile?.friends } : null);
	const courses = $derived(profile?.courses ?? []);
</script>

<svelte:head><title>{me ? `${me.name} · CRAM` : 'Profile · CRAM'}</title></svelte:head>

<AccountPage>
	{#if head}
		{#if editing}
			<ProfileHeader person={head}>
				<form class="edit" onsubmit={save}>
					<label class="dx-field">
						<span class="dx-label">Name</span>
						<input class="dx-input" bind:value={draft.name} autocomplete="name" required />
					</label>
					<div class="pair">
						<label class="dx-field">
							<span class="dx-label">School</span>
							<input class="dx-input" bind:value={draft.school} placeholder="Texas A&M University" autocomplete="organization" />
						</label>
						<label class="dx-field">
							<span class="dx-label">Major</span>
							<input class="dx-input" bind:value={draft.major} placeholder="Marine Biology" />
						</label>
					</div>
					{#if saveError}<p class="dx-error" role="alert">{saveError}</p>{/if}
					<div class="row">
						<Button variant="primary" type="submit" busy={saving}>Save</Button>
						<Button variant="quiet" onclick={() => (editing = false)} disabled={saving}>Cancel</Button>
					</div>
				</form>
			</ProfileHeader>
		{:else}
			<ProfileHeader person={head} linkFriends>
				{#snippet actions()}
					<Button onclick={edit}>
						{#snippet icon()}<Pencil aria-hidden="true" />{/snippet}
						Edit profile
					</Button>
					<Button variant="quiet" busy={leaving} onclick={signOut}>
						{#snippet icon()}<LogOut aria-hidden="true" />{/snippet}
						Sign out
					</Button>
				{/snippet}
			</ProfileHeader>
			{#if saveError}<p class="dx-error" role="alert">{saveError}</p>{/if}
		{/if}

		<section class="block">
			<div class="bar">
				<h2 class="h2">Your courses</h2>
				<span class="dx-faint hint">Courses with a lock are private: only you see them.</span>
			</div>
			{#if error}
				<p class="dx-error" role="alert">
					{error}
					<button type="button" class="dx-link" onclick={() => attempt++}>Try again</button>
				</p>
			{:else if !profile}
				<div class="wait"><Loader kind="breathe" size={16} label="Loading your courses" /></div>
			{:else if !courses.length}
				<p class="dx-soft empty">No courses on your profile yet. Choose who can see a course in its settings.</p>
			{:else}
				<div class="grid">
					{#each courses as c (c.shareId)}<ProfileCourseTile course={c} />{/each}
				</div>
			{/if}
		</section>
	{/if}
</AccountPage>

<style>
	.edit {
		display: grid;
		gap: 12px;
		inline-size: min(520px, 100%);
	}
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
	}
	.row {
		display: flex;
		gap: 8px;
	}
	.dx-error {
		margin: 0;
	}
	.block {
		display: grid;
		gap: 16px;
	}
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 6px 14px;
	}
	.h2 {
		margin: 0;
		font: 600 18px / 1.2 var(--dx-sans);
		letter-spacing: -0.01em;
	}
	.hint {
		font-size: 14px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
		gap: var(--dx-gap);
	}
	.wait {
		padding-block: 24px;
	}
	.empty {
		margin: 0;
	}
	@media (max-width: 600px) {
		.pair {
			grid-template-columns: 1fr;
		}
	}
</style>
