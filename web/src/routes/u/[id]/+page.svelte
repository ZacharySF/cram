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
	 * Someone else's profile: their header with where you stand (Friends, or their request to accept), then their
	 * courses, the ones like yours first with how much of each is the same, each with "Add to my courses" (the import
	 * preview shows what's inside before anything is added). Unfriend and Block wait behind "More", with one confirm.
	 * Only what they chose to show reaches this page: courses set to Everyone, and Friends ones once you're friends.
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
		// only to know whether a request is already waiting; the page works without it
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

	let busy = $state<'' | 'accept' | 'ignore' | 'unfriend' | 'block'>('');
	let actError = $state<string | null>(null);
	let asking = $state<'' | 'unfriend' | 'block'>('');

	async function run(kind: NonNullable<typeof busy>, work: () => Promise<void>) {
		busy = kind;
		actError = null;
		try {
			await work();
			asking = '';
		} catch (e) {
			actError = message(e);
		} finally {
			busy = '';
		}
	}
	const accept = () =>
		run('accept', async () => {
			if (!incoming || !profile) return;
			friends = await api.acceptFriend(incoming.id);
			// now friends: their friends-only courses show too
			profile = await api.user(profile.id);
			void account.refresh();
		});
	const ignore = () =>
		run('ignore', async () => {
			if (incoming) friends = await api.declineFriend(incoming.id);
		});
	const unfriend = () =>
		run('unfriend', async () => {
			if (!profile) return;
			friends = await api.removeFriend(profile.id);
			profile = await api.user(profile.id);
			void account.refresh();
		});
	const block = () =>
		run('block', async () => {
			if (!profile) return;
			await api.block(profile.id);
			void account.refresh();
			await goto('/friends');
		});

	const add = (shareId: string) => () => void goto('/import?share=' + encodeURIComponent(shareId));
</script>

<svelte:head><title>{profile ? `${profile.name} · CRAM` : 'Profile · CRAM'}</title></svelte:head>

<AccountPage online>
	{#if error}
		<div class="calm">
			<h1 class="dx-title">Couldn’t open this profile</h1>
			<p class="dx-soft">{error}</p>
			<p><button type="button" class="dx-link" onclick={() => attempt++}>Try again</button> · <a class="dx-link" href="/friends">Friends</a></p>
		</div>
	{:else if !profile}
		<div class="calm"><Loader kind="breathe" size={20} label="Opening the profile" /></div>
	{:else}
		<ProfileHeader person={profile}>
			{#snippet actions()}
				{#if profile?.isFriend}
					<span class="state"><Check aria-hidden="true" />Friends</span>
				{:else if incoming}
					<Button variant="primary" busy={busy === 'accept'} disabled={!!busy} onclick={accept}>Accept request</Button>
					<Button variant="quiet" busy={busy === 'ignore'} disabled={!!busy} onclick={ignore}>Ignore</Button>
				{/if}
				<details class="more">
					<summary class="dx-dith">More</summary>
					<div class="menu dx-pane dx-raised">
						{#if asking}
							<p class="dx-soft">
								{asking === 'block'
									? `${first} won’t be able to ask you or see your courses, and stops being your friend. They aren’t told.`
									: `You stop seeing ${first}’s friends-only courses, and they stop seeing yours.`}
							</p>
							<div class="row">
								<Button variant="primary" busy={busy === asking} disabled={!!busy} onclick={asking === 'block' ? block : unfriend}>{asking === 'block' ? 'Block' : 'Unfriend'}</Button>
								<Button variant="quiet" disabled={!!busy} onclick={() => (asking = '')}>Cancel</Button>
							</div>
						{:else}
							{#if profile?.isFriend}<button type="button" class="item dx-dith" onclick={() => (asking = 'unfriend')}>Unfriend {first}</button>{/if}
							<button type="button" class="item dx-dith" onclick={() => (asking = 'block')}>Block {first}</button>
						{/if}
					</div>
				</details>
			{/snippet}
		</ProfileHeader>
		{#if actError}<p class="dx-error" role="alert">{actError}</p>{/if}
		{#if !profile.isFriend && !incoming}
			<p class="dx-hint">Not friends yet. To add {first}, send them an invite from <a class="dx-link" href="/friends">Friends</a>.</p>
		{/if}

		{#if !profile.courses.length}
			<p class="dx-soft empty">{first} hasn’t shared any courses {profile.isFriend ? 'with friends' : 'with everyone'} yet.</p>
		{/if}
		{#if similar.length}
			<section class="block" aria-labelledby="like-title">
				<div class="bar">
					<h2 class="h2" id="like-title">Like your courses</h2>
					<span class="dx-hint">Made for the same classes you take</span>
				</div>
				<div class="grid">
					{#each similar as c (c.shareId)}<ProfileCourseTile course={c} onadd={add(c.shareId)} />{/each}
				</div>
			</section>
		{/if}
		{#if rest.length}
			<section class="block" aria-labelledby="rest-title">
				<div class="bar"><h2 class="h2" id="rest-title">{similar.length ? `More from ${first}` : `${first}’s courses`}</h2></div>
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
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-block-size: var(--dx-tap);
		padding: 0 12px;
		border: 1px solid var(--dx-accent);
		border-radius: var(--dx-r);
		color: var(--dx-ink);
		font: 400 12px / 1 var(--dx-mono);
	}
	/* the accent dither in a strip at the foot, clear of the words */
	.state::after {
		content: '';
		position: absolute;
		inset: auto 0 0;
		block-size: 7px;
		background: var(--dx-accent);
		mask: var(--dx-dot-on-mask) left bottom / var(--dx-dot-on-size) repeat-x;
		image-rendering: pixelated;
		pointer-events: none;
	}
	.state :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}
	.more {
		position: relative;
	}
	.more summary {
		display: inline-flex;
		align-items: center;
		min-block-size: var(--dx-tap);
		padding: 0 12px;
		border: 1px solid transparent;
		border-radius: var(--dx-r);
		color: var(--dx-ink-3);
		font: 400 12px / 1 var(--dx-mono);
		cursor: pointer;
		list-style: none;
	}
	.more summary::-webkit-details-marker {
		display: none;
	}
	.more summary:hover,
	.more[open] summary {
		color: var(--dx-ink);
		border-color: var(--dx-line-2);
	}
	.menu {
		position: absolute;
		z-index: 5;
		inset-block-start: calc(100% + 6px);
		inset-inline-end: 0;
		display: grid;
		gap: 8px;
		inline-size: 280px;
		padding: 8px;
	}
	.menu p {
		margin: 0;
		padding: 6px 6px 0;
		font-size: 13.5px;
		line-height: 1.5;
	}
	.item {
		padding: 9px 10px;
		border: 0;
		border-radius: var(--dx-r);
		background: none;
		color: var(--dx-ink-2);
		font: 400 12px / 1 var(--dx-mono);
		text-align: start;
		cursor: pointer;
	}
	.item:hover {
		color: var(--dx-ink);
	}
	.row {
		display: flex;
		gap: 6px;
		padding: 0 6px 6px;
	}
	.dx-error,
	.dx-hint,
	.empty {
		margin: 0;
	}
	.empty {
		font-size: 14.5px;
	}
	.block {
		display: grid;
		gap: 14px;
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
	@media (max-width: 640px) {
		.menu {
			inset-inline-end: auto;
			inset-inline-start: 0;
		}
	}
</style>
