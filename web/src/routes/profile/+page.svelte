<script lang="ts">
	import Pencil from '@lucide/svelte/icons/pencil';
	import UserRoundPlus from '@lucide/svelte/icons/user-round-plus';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import AccountPage from '#lib/components/account/AccountPage.svelte';
	import AccountSettings from '#lib/components/account/AccountSettings.svelte';
	import PrivacyChoice from '#lib/components/account/PrivacyChoice.svelte';
	import PhotoSlot from '#lib/components/account/PhotoSlot.svelte';
	import ProfileHeader from '#lib/components/account/ProfileHeader.svelte';
	import ProfileOffer from '#lib/components/account/ProfileOffer.svelte';
	import ProfileStep from '#lib/components/account/ProfileStep.svelte';
	import ProfileCourseTile from '#lib/components/account/ProfileCourseTile.svelte';
	import CourseDelete from '#lib/components/CourseDelete.svelte';
	import LookSettings from '#lib/components/settings/LookSettings.svelte';
	import HowYouLearn from '#lib/components/learning/live/HowYouLearn.svelte';
	import { account } from '#lib/account.svelte.ts';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { Profile, Visibility } from '#lib/api/bindings.ts';

	/**
	 * You: works for everyone, account or not. The header (your face, name, school and major, edited in place; or, with
	 * no profile, a line and "Make a profile"), then How you learn (the learning type and its twelve dials, the one place
	 * to see and set them), then every course here with who can see it (changeable) and a ⋯ to delete it, beside
	 * Settings › Account (sign in, or Go offline) in a pane exactly as tall as the list, then the Look. Signed in, "On
	 * your profile" shows what others see, each with "Remove from profile", a line says when profile changes are still
	 * waiting to go out, and Delete my online account sits under the account pane.
	 */
	const me = $derived(account.current?.signedIn ? (account.me ?? null) : null);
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

	// the courses here, read from the live list
	$effect(() => {
		live.courses.ensure();
	});
	const here = $derived(
		[...(live.courses.value ?? [])]
			.filter((c) => !c.quick)
			.sort((a, b) => (a.examAt ?? Infinity) - (b.examAt ?? Infinity) || a.title.localeCompare(b.title))
	);
	/** Per course: the pick being saved (shown meanwhile) and why it failed (the old choice shows again). */
	let privacy = $state<Record<string, { want?: Visibility; error: string | null }>>({});
	async function setVisibility(id: string, v: Visibility) {
		privacy[id] = { want: v, error: null };
		try {
			await api.patchCourse(id, { visibility: v });
			await live.courses.load();
			privacy[id] = { error: null };
			// the listing follows through the queue; read the profile again so the change shows when it already went out
			if (meId) attempt++;
		} catch (err) {
			privacy[id] = { error: message(err) };
		}
	}

	let editing = $state(false);
	let making = $state(false);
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
			deleting = '';
		} catch (err) {
			deleteError = message(err);
			deleting = 'ask';
		}
	}

	// the header reads the account (fresh after an edit); offline, no friends count
	const head = $derived(
		me ? { ...me, picture: account.who?.picture ?? '', friends: me.friends ?? profile?.friends } : local ? { ...local, friends: null } : null
	);
	const courses = $derived(profile?.courses ?? []);
</script>

<svelte:head><title>{head ? `${head.name} · CRAM` : 'You · CRAM'}</title></svelte:head>

<AccountPage>
	{#if making}
		<section class="make dx-pane"><ProfileStep local onback={() => (making = false)} /></section>
	{:else if !head}
		<header class="none">
			<h1 class="dx-title">You</h1>
			<p class="dx-soft">No profile, and that’s fine: CRAM works the same without one. Make one to put your name and photo here.</p>
			<div>
				<Button onclick={() => (making = true)}>
					{#snippet icon()}<UserRoundPlus aria-hidden="true" />{/snippet}
					Make a profile
				</Button>
			</div>
		</header>
	{:else if editing}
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
						<input class="dx-input" bind:value={draft.major} placeholder="Electrical Engineering" />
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
			{/snippet}
		</ProfileHeader>
		{#if saveError}<p class="dx-error" role="alert">{saveError}</p>{/if}
	{/if}

	<ProfileOffer />

	<HowYouLearn />

	<!-- one grid: the courses' heading over the list, the account pane beside the list on the same row (so both share
	     its top and bottom edges), then On your profile beside Delete online account -->
	<div class="split">
		<section class="courses" aria-labelledby="courses-title">
			<div class="bar head">
				<h2 class="h2" id="courses-title">Your courses</h2>
				<span class="dx-hint">
					{me
						? 'Who can see each one. Friends and Everyone show a course on your profile once it’s shared.'
						: 'Who can see each one. Friends and Everyone show a course on your profile once you share it and sign in; until then only you see it.'}
				</span>
			</div>
			<div class="list">
				{#if live.courses.error && !live.courses.value}
					<p class="dx-error" role="alert">
						Couldn’t load your courses: {live.courses.error}
						<button type="button" class="dx-link" onclick={() => live.courses.load()}>Try again</button>
					</p>
				{:else if !live.courses.value}
					<div class="wait"><Loader kind="breathe" size={16} label="Loading your courses" /></div>
				{:else if !here.length}
					<p class="dx-soft empty">No courses yet. <a href="/">Make your first one</a>.</p>
				{:else}
					<ul class="rows dx-pane">
						{#each here as c (c.id)}
							{@const p = privacy[c.id]}
							{@const subject = c.subject.trim()}
							<li>
								<a class="what" href={`/c/${c.id}`}>
									<span class="code dx-pixel">{c.title}</span>
									{#if subject}<span class="dx-soft sub">{subject}</span>{/if}
								</a>
								<PrivacyChoice bare label={`Who can see ${c.title}`} value={p?.want ?? c.visibility ?? 'private'} disabled={!!p?.want} shared={!!c.share} onchange={(v) => setVisibility(c.id, v)} />
								<CourseDelete course={c} />
								{#if p?.error}<p class="dx-error" role="alert">Couldn’t change who can see it, so it stays as it was. {p.error}</p>{/if}
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		</section>

		<div class="dx-pane pane account"><AccountSettings /></div>

		{#if me}
			<section class="block rest" aria-labelledby="listed-title">
				<div class="bar">
					<h2 class="h2" id="listed-title">On your profile</h2>
					<span class="dx-hint">What friends{courses.some((c) => c.visibility === 'public') ? ' and everyone' : ''} see when they open your profile.</span>
				</div>
				{#if account.current?.pendingListings}
					<p class="dx-hint pending" role="status">
						{account.current.pendingListings === 1 ? 'One change is' : `${account.current.pendingListings} changes are`} still on the way to your profile. CRAM keeps trying in the background.
					</p>
				{/if}
				{#if error}
					<p class="dx-error" role="alert">
						{error}
						<button type="button" class="dx-link" onclick={() => attempt++}>Try again</button>
					</p>
				{:else if !profile}
					<div class="wait"><Loader kind="breathe" size={16} label="Loading your profile" /></div>
				{:else if !courses.length}
					<p class="dx-soft empty">Nothing yet. Share a course and pick Friends or Everyone above to show it here.</p>
				{:else}
					<div class="grid">
						{#each courses as c (c.shareId)}
							{@const r = removing[c.shareId]}
							<ProfileCourseTile course={c}>
								<button type="button" class="dx-link" disabled={r?.busy} onclick={() => removeListing(c.shareId)}>{r?.busy ? 'Removing…' : 'Remove from profile'}</button>
								{#if r?.error}<p class="dx-error" role="alert">Couldn’t remove it, so it stays. {r.error}</p>{/if}
							</ProfileCourseTile>
						{/each}
					</div>
				{/if}
			</section>

			<aside class="side">
				<div class="dx-pane pane danger">
					<h2 class="dx-label">Delete online account</h2>
					{#if deleting}
						<p class="dx-soft">
							This deletes your online profile, friends, invites, sent courses and profile listings on CRAM’s share service. Share links you made keep working until you stop sharing them. Your courses and progress on this computer stay.
						</p>
						{#if deleteError}<p class="dx-error" role="alert">{deleteError}</p>{/if}
						<div class="row">
							<Button variant="primary" busy={deleting === 'busy'} onclick={deleteAccount}>Delete it</Button>
							<Button variant="quiet" disabled={deleting === 'busy'} onclick={() => (deleting = '')}>Keep it</Button>
						</div>
					{:else}
						<p class="dx-hint">Removes everything kept for you online. This computer keeps your courses.</p>
						<div class="row"><Button variant="quiet" onclick={() => (deleting = 'ask')}>Delete my online account…</Button></div>
					{/if}
				</div>
			</aside>
		{/if}
	</div>

	<div class="look"><LookSettings /></div>
</AccountPage>

<style>
	.none {
		display: grid;
		gap: 12px;
		padding-block: 10px;
	}
	.none h1,
	.none p {
		margin: 0;
	}
	.none h1 {
		font-size: 34px;
	}
	.none p {
		max-inline-size: 56ch;
		font-size: 15.5px;
		line-height: 1.5;
	}
	.make {
		justify-self: start;
		padding: 28px 30px;
		inline-size: min(540px, 100%);
	}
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
		flex-wrap: wrap;
		gap: 8px;
	}
	.dx-error {
		margin: 0;
	}
	/* the courses' heading, then the list and the account pane on one row (stretched to the taller of the two, so
	 * their edges line up), then On your profile beside Delete online account */
	.split {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(300px, 360px);
		grid-template-areas:
			'head .'
			'list account'
			'rest side';
		column-gap: 28px;
	}
	.courses {
		display: contents;
	}
	.head {
		grid-area: head;
		margin-block-end: 14px;
	}
	.list {
		grid-area: list;
		display: grid;
		min-inline-size: 0;
	}
	.account {
		grid-area: account;
	}
	.rest {
		grid-area: rest;
		margin-block-start: 36px;
	}
	.block {
		display: grid;
		gap: 14px;
		min-inline-size: 0;
	}
	.bar {
		display: grid;
		gap: 4px;
	}
	.h2 {
		margin: 0;
		font: 400 20px / 1.2 var(--dx-pixel);
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
		gap: var(--dx-gap);
	}
	.rows {
		display: grid;
		align-content: start;
		margin: 0;
		padding: 0;
		list-style: none;
		background-color: color-mix(in oklch, var(--dx-pane-solid) 72%, transparent);
	}
	.rows li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 10px 18px;
		padding: 14px 16px;
	}
	.rows li + li {
		border-block-start: 1px solid var(--dx-line);
	}
	.rows li > .dx-error {
		flex-basis: 100%;
	}
	.what {
		flex: 1 1 auto;
		display: grid;
		gap: 3px;
		min-inline-size: 0;
		color: inherit;
		text-decoration: none;
	}
	.what:hover .code {
		text-decoration: underline dotted;
		text-underline-offset: 0.2em;
	}
	.code {
		font-size: 20px;
		line-height: 1.1;
	}
	.sub {
		font-size: 13.5px;
	}
	.wait {
		padding-block: 24px;
	}
	.empty,
	.pending {
		margin: 0;
	}
	.empty {
		max-inline-size: 60ch;
		font-size: 14.5px;
		line-height: 1.5;
	}
	.side {
		grid-area: side;
		align-self: start;
		margin-block-start: var(--dx-gap);
	}
	.pane {
		padding: 18px 18px 16px;
		background-color: color-mix(in oklch, var(--dx-pane-solid) 72%, transparent);
	}
	.danger {
		display: grid;
		gap: 10px;
	}
	.danger h2,
	.danger p {
		margin: 0;
	}
	.danger p {
		font-size: 13.5px;
		line-height: 1.5;
	}
	.look {
		padding-block-start: 12px;
		border-block-start: 1px solid var(--dx-line);
	}
	@media (max-width: 900px) {
		.split {
			grid-template-columns: minmax(0, 1fr);
			grid-template-areas: 'account' 'side' 'head' 'list' 'rest';
		}
		.head {
			margin-block-start: 36px;
		}
	}
	@media (max-width: 600px) {
		.pair {
			grid-template-columns: 1fr;
		}
	}
</style>
