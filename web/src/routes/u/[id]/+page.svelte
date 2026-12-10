<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import AccountPage from '#lib/components/account/AccountPage.svelte';
	import ProfileHeader from '#lib/components/account/ProfileHeader.svelte';
	import ProfileCourseTile from '#lib/components/account/ProfileCourseTile.svelte';
	import { account } from '#lib/account.svelte.ts';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { Friends, Profile } from '#lib/api/bindings.ts';

	/**
	 * Someone else's profile: their header with where you stand (Friends, Asked, or their request to accept), then
	 * their courses, the ones like yours first with how much they share, each with "Add to my courses".
	 */
	const id = $derived(page.params.id ?? '');
	const signedIn = $derived(account.current?.signedIn ?? false);

	let profile = $state<Profile | null>(null);
	let friends = $state<Friends | null>(null);
	let error = $state<string | null>(null);
	let attempt = $state(0);

	$effect(() => {
		const who = id;
		void attempt;
		profile = null;
		error = null;
		if (!who || !signedIn) return;
		let alive = true;
		api.user(who).then(
			(p) => {
				if (!alive) return;
				if (p.isMe) void goto('/profile', { replaceState: true });
				else profile = p;
			},
			(e) => {
				if (alive) error = message(e);
			}
		);
		// only to know whether a request is already waiting either way; the page works without it
		api.friends().then(
			(f) => {
				if (alive) friends = f;
			},
			() => {}
		);
		return () => {
			alive = false;
		};
	});

	const incoming = $derived(friends?.incoming.find((r) => r.person.id === id) ?? null);
	const first = $derived(profile?.name.split(/\s+/)[0] ?? '');
	const similar = $derived(profile?.courses.filter((c) => c.similarTo && c.overlap != null) ?? []);
	const rest = $derived(profile?.courses.filter((c) => !(c.similarTo && c.overlap != null)) ?? []);

	let accepting = $state(false);
	let acceptError = $state<string | null>(null);
	async function accept() {
		if (!incoming || !profile) return;
		accepting = true;
		acceptError = null;
		try {
			friends = await api.acceptFriend(incoming.id);
			// now friends: their friends-only courses show too
			profile = await api.user(profile.id);
		} catch (e) {
			acceptError = message(e);
		} finally {
			accepting = false;
		}
	}

	let blocking = $state(false);
	async function block() {
		if (!profile) return;
		blocking = true;
		acceptError = null;
		try {
			await api.block(profile.id);
			await goto('/friends');
		} catch (e) {
			acceptError = message(e);
		} finally {
			blocking = false;
		}
	}

	const add = (shareId: string) => () => void goto('/import?share=' + encodeURIComponent(shareId));
</script>

<svelte:head><title>{profile ? `${profile.name} · CRAM` : 'Profile · CRAM'}</title></svelte:head>

<AccountPage>
	{#if error}
		<div class="calm">
			<h1 class="dx-title">Couldn’t open this profile</h1>
			<p class="dx-soft">{error}</p>
			<p><button type="button" class="dx-link" onclick={() => attempt++}>Try again</button> · <a href="/friends">Friends</a></p>
		</div>
	{:else if !profile}
		<div class="calm"><Loader kind="breathe" size={20} label="Opening the profile" /></div>
	{:else}
		<ProfileHeader person={profile}>
			{#snippet actions()}
				{#if profile?.isFriend}
					<span class="dx-chip state"><Check aria-hidden="true" />Friends</span>
				{:else if incoming}
					<span class="dx-soft ask">wants to be friends</span>
					<Button variant="primary" busy={accepting} onclick={accept}>Accept</Button>
				{:else}
					<span class="dx-faint ask">Send them an invite code from <a href="/friends">Friends</a> to add them</span>
				{/if}
				{#if !profile?.isMe}
					<Button variant="quiet" busy={blocking} disabled={blocking} onclick={block}>Block</Button>
				{/if}
			{/snippet}
		</ProfileHeader>
		{#if acceptError}<p class="dx-error" role="alert">{acceptError}</p>{/if}

		{#if !profile.courses.length}
			<p class="dx-soft empty">{first} hasn’t shared any courses with you yet.</p>
		{/if}
		{#if similar.length}
			<section class="block">
				<div class="bar">
					<h2 class="h2">Like your courses</h2>
					<span class="dx-faint hint">Made from the same classes you take</span>
				</div>
				<div class="grid">
					{#each similar as c (c.shareId)}<ProfileCourseTile course={c} onadd={add(c.shareId)} />{/each}
				</div>
			</section>
		{/if}
		{#if rest.length}
			<section class="block">
				<div class="bar"><h2 class="h2">{similar.length ? `More from ${first}` : `${first}’s courses`}</h2></div>
				<div class="grid">
					{#each rest as c (c.shareId)}<ProfileCourseTile course={c} onadd={add(c.shareId)} />{/each}
				</div>
			</section>
		{/if}
	{/if}
</AccountPage>

<style>
	.calm {
		display: grid;
		justify-items: center;
		gap: 12px;
		padding-block-start: 10vh;
		text-align: center;
	}
	.calm h1,
	.calm p {
		margin: 0;
		max-inline-size: 48ch;
	}
	.state {
		min-block-size: 32px;
		padding: 0 14px;
		color: var(--dx-ink);
		font-size: 13.5px;
	}
	.state :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.ask {
		font-size: 14px;
	}
	.ask a {
		color: var(--dx-accent-ink);
	}
	.dx-error,
	.empty {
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
		grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
		gap: var(--dx-gap);
	}
</style>
