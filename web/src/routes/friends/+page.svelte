<script lang="ts">
	import { untrack } from 'svelte';
	import Mail from '@lucide/svelte/icons/mail';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import AccountPage from '#lib/components/account/AccountPage.svelte';
	import Face from '#lib/components/account/Face.svelte';
	import { account } from '#lib/account.svelte.ts';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { Friends } from '#lib/api/bindings.ts';

	/**
	 * Friends: add one by email on top, the requests waiting for you (Accept / Ignore) and the ones you sent, then
	 * each friend with their school and how many courses they share with you, opening their profile.
	 */
	const signedIn = $derived(account.current?.signedIn ?? false);

	let friends = $state<Friends | null>(null);
	let error = $state<string | null>(null);
	let attempt = $state(0);

	$effect(() => {
		void attempt;
		error = null;
		if (!signedIn) return;
		let alive = true;
		api.friends().then(
			(f) => {
				if (alive) friends = f;
			},
			(e) => {
				if (alive) error = message(e);
			}
		);
		return () => {
			alive = false;
		};
	});

	// how many courses each friend shares: one profile read per friend, once
	let shared = $state<Record<string, number>>({});
	$effect(() => {
		const people = friends?.friends ?? [];
		untrack(() => {
			for (const p of people) {
				if (p.id in shared) continue;
				shared[p.id] = -1;
				api.user(p.id).then(
					(u) => (shared[p.id] = u.courses.length),
					() => delete shared[p.id]
				);
			}
		});
	});

	let email = $state('');
	let adding = $state(false);
	let addError = $state<string | null>(null);
	let addDone = $state<string | null>(null);

	async function add(e: SubmitEvent) {
		e.preventDefault();
		const to = email.trim();
		if (!to) return;
		adding = true;
		addError = null;
		addDone = null;
		try {
			const before = friends;
			const after = await api.addFriend({ email: to });
			const asked = after.outgoing.find((r) => !before?.outgoing.some((o) => o.id === r.id));
			const met = after.friends.find((p) => !before?.friends.some((o) => o.id === p.id));
			friends = after;
			addDone = asked ? `Asked ${asked.person.name}. They’ll show up here once they accept.` : met ? `You and ${met.name} are friends now.` : 'Already asked.';
			email = '';
		} catch (err) {
			addError = message(err);
		} finally {
			adding = false;
		}
	}

	let busy = $state<string | null>(null);
	let rowError = $state<string | null>(null);
	async function answer(requestId: string, yes: boolean) {
		busy = requestId;
		rowError = null;
		try {
			friends = yes ? await api.acceptFriend(requestId) : await api.declineFriend(requestId);
			// the friends count on the profile
			if (yes) void account.refresh();
		} catch (err) {
			rowError = message(err);
		} finally {
			busy = null;
		}
	}

	const sharesWords = (n: number | undefined) => (n == null || n < 0 ? '' : n === 0 ? 'No courses shared' : `Shares ${n} ${n === 1 ? 'course' : 'courses'}`);
</script>

<svelte:head><title>Friends · CRAM</title></svelte:head>

<AccountPage>
	<h1 class="dx-title title">Friends</h1>

	<section class="add dx-pane">
		<h2 class="h3">Add a friend</h2>
		<form class="add-row" onsubmit={add}>
			<label class="email">
				<Mail aria-hidden="true" />
				<input
					class="dx-input"
					type="email"
					bind:value={email}
					placeholder="Their email"
					aria-label="Their email"
					aria-invalid={addError ? 'true' : undefined}
					oninput={() => (addError = null)}
					autocomplete="off"
				/>
			</label>
			<Button variant="primary" type="submit" busy={adding} disabled={!email.trim()}>Send request</Button>
		</form>
		{#if addError}
			<p class="dx-soft said" role="alert">{addError}</p>
		{:else if addDone}
			<p class="dx-soft said" aria-live="polite">{addDone}</p>
		{/if}
	</section>

	{#if error}
		<p class="dx-error" role="alert">
			{error}
			<button type="button" class="dx-link" onclick={() => attempt++}>Try again</button>
		</p>
	{:else if !friends}
		<div class="wait"><Loader kind="breathe" size={16} label="Loading friends" /></div>
	{:else}
		{#if rowError}<p class="dx-error" role="alert">{rowError}</p>{/if}

		{#if friends.incoming.length}
			<section class="block">
				<h2 class="dx-label head">Waiting for you · {friends.incoming.length}</h2>
				<div class="list dx-pane">
					{#each friends.incoming as r (r.id)}
						<div class="row">
							<a class="who-link" href={`/u/${r.person.id}`}>
								<Face person={r.person} size={44} />
								<span class="who">
									<span class="name">{r.person.name}</span>
									{#if r.person.school}<span class="dx-faint">{r.person.school}</span>{/if}
								</span>
							</a>
							<span class="dx-soft note">wants to be friends</span>
							<span class="acts">
								<Button variant="primary" busy={busy === r.id} disabled={busy !== null} onclick={() => answer(r.id, true)}>Accept</Button>
								<Button variant="quiet" disabled={busy !== null} onclick={() => answer(r.id, false)}>Ignore</Button>
							</span>
						</div>
					{/each}
				</div>
			</section>
		{/if}

		{#if friends.outgoing.length}
			<section class="block">
				<h2 class="dx-label head">You asked · {friends.outgoing.length}</h2>
				<div class="list dx-pane">
					{#each friends.outgoing as r (r.id)}
						<div class="row">
							<a class="who-link" href={`/u/${r.person.id}`}>
								<Face person={r.person} size={44} />
								<span class="who">
									<span class="name">{r.person.name}</span>
									{#if r.person.school}<span class="dx-faint">{r.person.school}</span>{/if}
								</span>
							</a>
							<span class="dx-faint note">Asked</span>
							<span></span>
						</div>
					{/each}
				</div>
			</section>
		{/if}

		<section class="block">
			<h2 class="dx-label head">Your friends · {friends.friends.length}</h2>
			{#if friends.friends.length}
				<div class="list dx-pane">
					{#each friends.friends as p (p.id)}
						<a class="row link" href={`/u/${p.id}`}>
							<span class="who-link">
								<Face person={p} size={44} />
								<span class="who">
									<span class="name">{p.name}</span>
									{#if p.school}<span class="dx-faint">{p.school}</span>{/if}
								</span>
							</span>
							<span class="dx-soft note">{sharesWords(shared[p.id])}</span>
							<span class="dx-faint open">Open profile</span>
						</a>
					{/each}
				</div>
			{:else}
				<p class="dx-soft empty">No friends yet. Add one by their email above.</p>
			{/if}
		</section>
	{/if}
</AccountPage>

<style>
	.title {
		margin: 0;
	}
	.add {
		display: grid;
		gap: 14px;
		padding: 22px 24px;
	}
	.h3 {
		margin: 0;
		font: 600 16px / 1.2 var(--dx-sans);
	}
	.add-row {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.email {
		position: relative;
		flex: 1;
		display: flex;
		align-items: center;
	}
	.email :global(svg) {
		position: absolute;
		inset-inline-start: 12px;
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-ink-3);
		pointer-events: none;
	}
	.email input {
		min-block-size: 40px;
		padding-inline-start: 36px;
	}
	.said {
		margin: 0;
		font-size: 14px;
	}
	.dx-error,
	.empty {
		margin: 0;
	}
	.wait {
		padding-block: 24px;
	}
	.block {
		display: grid;
		gap: 10px;
	}
	.head {
		margin: 0;
		font-size: 13.5px;
	}
	.list {
		display: grid;
	}
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 260px) 170px;
		align-items: center;
		gap: 18px;
		padding: 14px 22px;
		color: inherit;
		text-decoration: none;
	}
	.row + .row {
		border-block-start: 1px solid var(--dx-line);
	}
	.row.link:hover {
		background: var(--dx-line);
	}
	.row.link:hover .open {
		color: var(--dx-ink);
	}
	.who-link {
		display: flex;
		align-items: center;
		gap: 16px;
		min-inline-size: 0;
		color: inherit;
		text-decoration: none;
	}
	.who {
		display: grid;
		gap: 2px;
		font-size: 13.5px;
		min-inline-size: 0;
	}
	.name {
		font: 600 15.5px / 1.3 var(--dx-sans);
	}
	.note {
		font-size: 14px;
	}
	.acts {
		display: flex;
		gap: 6px;
		justify-content: end;
	}
	.open {
		justify-self: end;
		font-size: 13.5px;
	}
	@media (max-width: 720px) {
		.row {
			grid-template-columns: minmax(0, 1fr) auto;
		}
		.note {
			display: none;
		}
		.add-row {
			flex-wrap: wrap;
		}
	}
</style>
