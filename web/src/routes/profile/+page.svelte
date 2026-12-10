<script lang="ts">
	import Pencil from '@lucide/svelte/icons/pencil';
	import LogOut from '@lucide/svelte/icons/log-out';
	import { goto } from '$app/navigation';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import AccountPage from '#lib/components/account/AccountPage.svelte';
	import GoogleSignIn from '#lib/components/account/GoogleSignIn.svelte';
	import PrivacyChoice from '#lib/components/account/PrivacyChoice.svelte';
	import PhotoSlot from '#lib/components/account/PhotoSlot.svelte';
	import ProfileHeader from '#lib/components/account/ProfileHeader.svelte';
	import ProfileOffer from '#lib/components/account/ProfileOffer.svelte';
	import ProfileCourseTile from '#lib/components/account/ProfileCourseTile.svelte';
	import LookSettings from '#lib/components/settings/LookSettings.svelte';
	import { account } from '#lib/account.svelte.ts';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { Profile, Visibility } from '#lib/api/bindings.ts';

	/**
	 * Your profile: the header (edit name, school and major in place, and the photo: uploaded to this computer and
	 * shown in place of Google's), your courses and who sees each, sign out, and the Look (main and chat colours, on
	 * this computer; shown with no profile too).
	 * Signed in with Google, the courses are the ones listed online, each with "Remove from profile", and a line says
	 * when profile changes are still waiting to reach the account service; at the bottom, Delete my online account.
	 * With only the profile made on this computer, every course here shows with who can see it (changeable), and a
	 * quiet line says what an online account adds.
	 */
	const me = $derived(account.current?.signedIn ? (account.current.me ?? null) : null);
	const meId = $derived(me?.id);
	const local = $derived(me ? null : account.local);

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

	// on this computer only: the courses here, read from the live list
	$effect(() => {
		if (local) live.courses.ensure();
	});
	const here = $derived(
		[...(live.courses.value ?? [])].sort((a, b) => (a.examAt ?? Infinity) - (b.examAt ?? Infinity) || a.title.localeCompare(b.title))
	);
	/** Per course: the pick being saved (shown meanwhile) and why it failed (the old choice shows again). */
	let privacy = $state<Record<string, { want?: Visibility; error: string | null }>>({});
	async function setVisibility(id: string, v: Visibility) {
		privacy[id] = { want: v, error: null };
		try {
			await api.patchCourse(id, { visibility: v });
			await live.courses.load();
			privacy[id] = { error: null };
		} catch (err) {
			privacy[id] = { error: message(err) };
		}
	}

	let editing = $state(false);
	let draft = $state({ name: '', school: '', major: '' });
	let saving = $state(false);
	let saveError = $state<string | null>(null);
	let photoError = $state('');

	function edit() {
		const who = me ?? local;
		if (!who) return;
		draft = { name: who.name, school: who.school ?? '', major: who.major ?? '' };
		saveError = null;
		photoError = '';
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
		const body = { name, school: draft.school.trim(), major: draft.major.trim() };
		try {
			if (me) await account.patchMe(body);
			else await account.saveLocal(body);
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

	/** Per listing: being taken off, or why it couldn't be (the course then stays as it was). */
	let removing = $state<Record<string, { busy: boolean; error: string | null }>>({});
	async function removeListing(shareId: string) {
		removing[shareId] = { busy: true, error: null };
		try {
			await api.removeFromProfile(shareId);
			if (meId) profile = await api.user(meId);
			void live.courses.load();
			delete removing[shareId];
		} catch (err) {
			removing[shareId] = { busy: false, error: message(err) };
		}
	}

	let deleting = $state<'' | 'ask' | 'busy'>('');
	let deleteError = $state<string | null>(null);
	async function deleteAccount() {
		deleting = 'busy';
		deleteError = null;
		try {
			await account.deleteAccount();
			await goto('/');
		} catch (err) {
			deleteError = message(err);
			deleting = 'ask';
		}
	}

	// the header reads the account (fresh after an edit), the courses come from the profile; on this computer only,
	// no friends count
	const head = $derived(
		me ? { ...me, picture: account.who?.picture ?? '', friends: me.friends ?? profile?.friends } : local ? { ...local, friends: null } : null
	);
	const courses = $derived(profile?.courses ?? []);
</script>

<svelte:head><title>{head ? `${head.name} · CRAM` : 'Profile · CRAM'}</title></svelte:head>

<AccountPage local>
	{#if head}
		{#if editing}
			<ProfileHeader person={head}>
				{#snippet face()}<PhotoSlot name={draft.name || head.name} picture={head.picture} bind:error={photoError} />{/snippet}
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
					{#if photoError}<p class="dx-error" role="alert">{photoError}</p>{/if}
					{#if saveError}<p class="dx-error" role="alert">{saveError}</p>{/if}
					<div class="row">
						<Button variant="primary" type="submit" busy={saving}>Save</Button>
						<Button variant="quiet" onclick={() => (editing = false)} disabled={saving}>Cancel</Button>
					</div>
				</form>
			</ProfileHeader>
		{:else}
			<ProfileHeader person={head} linkFriends={!!me}>
				{#snippet actions()}
					<Button onclick={edit}>
						{#snippet icon()}<Pencil aria-hidden="true" />{/snippet}
						Edit profile
					</Button>
					{#if me}
						<Button variant="quiet" busy={leaving} onclick={signOut}>
							{#snippet icon()}<LogOut aria-hidden="true" />{/snippet}
							Sign out
						</Button>
					{/if}
				{/snippet}
			</ProfileHeader>
			{#if saveError}<p class="dx-error" role="alert">{saveError}</p>{/if}
		{/if}

		<ProfileOffer />
		{#if me && account.current?.pendingListings}
			<p class="dx-faint pending" role="status">
				{account.current.pendingListings === 1 ? 'One profile change is' : `${account.current.pendingListings} profile changes are`} waiting to reach the account service. CRAM keeps trying in the background.
			</p>
		{/if}

		{#if !me}
			<div class="online dx-soft"><span>Friends and sending courses to friends need an online account.</span> <GoogleSignIn quiet /></div>
		{/if}

		<section class="block">
			<div class="bar">
				<h2 class="h2">Your courses</h2>
				<span class="dx-faint hint">Courses with a lock are private: only you see them.</span>
			</div>
			{#if me}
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
						{#each courses as c (c.shareId)}
							{@const r = removing[c.shareId]}
							<ProfileCourseTile course={c}>
								<button type="button" class="dx-link remove" disabled={r?.busy} onclick={() => removeListing(c.shareId)}>{r?.busy ? 'Removing…' : 'Remove from profile'}</button>
								{#if r?.error}<p class="dx-error" role="alert">{r.error}</p>{/if}
							</ProfileCourseTile>
						{/each}
					</div>
				{/if}
			{:else if live.courses.error && !live.courses.value}
				<p class="dx-error" role="alert">
					Couldn’t load your courses: {live.courses.error}
					<button type="button" class="dx-link" onclick={() => live.courses.load()}>Try again</button>
				</p>
			{:else if !live.courses.value}
				<div class="wait"><Loader kind="breathe" size={16} label="Loading your courses" /></div>
			{:else if !here.length}
				<p class="dx-soft empty">No courses yet. <a href="/">Make your first one</a>.</p>
			{:else}
				<div class="grid here">
					{#each here as c (c.id)}
						{@const p = privacy[c.id]}
						{@const subject = c.subject.trim()}
						<!-- as on home: the course's name big, its subject beneath -->
						<ProfileCourseTile course={{ code: subject ? c.title : '', title: subject || c.title, visibility: c.visibility ?? 'private' }} href={`/c/${c.id}`}>
							<PrivacyChoice value={p?.want ?? c.visibility ?? 'private'} disabled={!!p?.want} onchange={(v) => setVisibility(c.id, v)} />
							{#if p?.error}<p class="dx-error" role="alert">Couldn’t change who can see it: {p.error}</p>{/if}
						</ProfileCourseTile>
					{/each}
				</div>
			{/if}
		</section>

		{#if me}
			<section class="block danger">
				<h2 class="h2">Online account</h2>
				{#if deleting}
					<p class="dx-soft">
						This deletes your online profile, friends, invites, sent courses and listings on CRAM's share service. Your courses and progress on this computer stay.
					</p>
					{#if deleteError}<p class="dx-error" role="alert">{deleteError}</p>{/if}
					<div class="row">
						<Button variant="primary" busy={deleting === 'busy'} onclick={deleteAccount}>Delete my online account</Button>
						<Button variant="quiet" disabled={deleting === 'busy'} onclick={() => (deleting = '')}>Keep it</Button>
					</div>
				{:else}
					<div class="row">
						<Button variant="quiet" onclick={() => (deleting = 'ask')}>Delete my online account…</Button>
					</div>
				{/if}
			</section>
		{/if}
	{/if}
	{#snippet foot()}<LookSettings />{/snippet}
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
	.online {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 6px;
		margin-block-start: -12px;
		font-size: 15px;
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
	/* room for the three "who can see it" pills on one line */
	.grid.here {
		grid-template-columns: repeat(auto-fill, minmax(min(360px, 100%), 1fr));
	}
	.wait {
		padding-block: 24px;
	}
	.empty,
	.pending {
		margin: 0;
	}
	.remove {
		justify-self: start;
		font-size: 13.5px;
	}
	@media (max-width: 600px) {
		.pair {
			grid-template-columns: 1fr;
		}
	}
</style>
