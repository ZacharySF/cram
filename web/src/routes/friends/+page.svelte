<script lang="ts">
	import { untrack } from 'svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Copy from '@lucide/svelte/icons/copy';
	import Check from '@lucide/svelte/icons/check';
	import Ticket from '@lucide/svelte/icons/ticket';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Toggle from '#lib/dx/Toggle.svelte';
	import AccountPage from '#lib/components/account/AccountPage.svelte';
	import CodeCells from '#lib/components/account/CodeCells.svelte';
	import Face from '#lib/components/account/Face.svelte';
	import { account } from '#lib/account.svelte.ts';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { Friends, Invite } from '#lib/api/bindings.ts';

	/**
	 * Friends. On the left: requests waiting for you (Accept, Ignore, Block), your friends (each opens their profile,
	 * with how many courses they share), the requests you sent (only the address you typed, until they accept) and,
	 * folded, the people you blocked. On the right, the ways to add someone: an invite link (works once, for a week,
	 * no email needed; the main way, since nobody can be found by email unless they allow it), a code a friend sent,
	 * and by email, with "Let people find me by email" (off until turned on here). A request by email reads the same
	 * whether or not anyone has that address.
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

	// how many courses each friend shares with you: one profile read per friend, once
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

	/** Who appeared in `after` that wasn't in `before`: a request that turned straight into a friendship. */
	const newFriend = (before: Friends | null, after: Friends) => after.friends.find((p) => !before?.friends.some((o) => o.id === p.id));
	let said = $state<string | null>(null);

	let email = $state('');
	let adding = $state(false);
	let addError = $state<string | null>(null);
	async function add(e: SubmitEvent) {
		e.preventDefault();
		const to = email.trim();
		if (!to) return;
		adding = true;
		addError = null;
		said = null;
		try {
			const before = friends;
			friends = await api.addFriend({ email: to });
			const met = newFriend(before, friends);
			said = met ? `You and ${met.name} are friends now.` : `Asked ${to}. If they’re on CRAM and can be found by email, they’ll see it. An invite always works.`;
			email = '';
			if (met) void account.refresh();
		} catch (err) {
			addError = message(err);
		} finally {
			adding = false;
		}
	}

	// invites: make one to send, or use one a friend sent
	let invite = $state<Invite | null>(null);
	let inviting = $state(false);
	let inviteError = $state<string | null>(null);
	let copied = $state<'' | 'copied' | 'selected'>('');
	let urlEl = $state<HTMLInputElement>();
	async function makeInvite() {
		inviting = true;
		inviteError = null;
		try {
			invite = await api.createInvite();
			friends = await api.friends();
		} catch (err) {
			inviteError = message(err);
		} finally {
			inviting = false;
		}
	}
	async function copyInvite() {
		if (!invite) return;
		try {
			if (!navigator.clipboard) throw new Error('no clipboard');
			await navigator.clipboard.writeText(invite.url);
			copied = 'copied';
		} catch {
			// plain http over the tailnet has no clipboard: hand over the selected link instead
			urlEl?.focus();
			urlEl?.select();
			copied = 'selected';
		}
		setTimeout(() => (copied = ''), 2400);
	}
	let code = $state('');
	let redeeming = $state(false);
	let codeError = $state<string | null>(null);
	async function redeem(e: SubmitEvent) {
		e.preventDefault();
		if (!code.trim()) return;
		redeeming = true;
		codeError = null;
		said = null;
		try {
			const before = friends;
			friends = await api.redeemInvite(code.trim());
			const met = newFriend(before, friends);
			said = met ? `You and ${met.name} are friends now.` : 'Code used.';
			code = '';
			void account.refresh();
		} catch (err) {
			codeError = message(err);
		} finally {
			redeeming = false;
		}
	}

	const findable = $derived(account.me?.findable ?? false);
	let findError = $state<string | null>(null);
	async function setFindable(on: boolean) {
		findError = null;
		try {
			await account.patchMe({ findable: on });
		} catch (err) {
			findError = message(err);
		}
	}

	let busy = $state<string | null>(null);
	let rowError = $state<string | null>(null);
	/** Runs one row's action (accept, ignore, block, unblock, cancel an invite) and shows the lists it returns. */
	async function act(key: string, run: () => Promise<Friends>, refresh = false) {
		busy = key;
		rowError = null;
		try {
			const before = friends;
			friends = await run();
			if (invite && !friends.invites.some((i) => i.id === invite?.id)) invite = null;
			const met = newFriend(before, friends);
			if (met) said = `You and ${met.name} are friends now.`;
			// the friends count on the profile
			if (refresh) void account.refresh();
		} catch (err) {
			rowError = message(err);
		} finally {
			busy = null;
		}
	}
	const date = (ms: number) => new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
	const sharesWords = (n: number | undefined) => (n == null || n < 0 ? '' : n === 0 ? 'No courses shared yet' : `${n} ${n === 1 ? 'course' : 'courses'} shared`);
</script>

<svelte:head><title>Friends · CRAM</title></svelte:head>

<AccountPage online>
	<header class="head">
		<h1 class="dx-title">Friends</h1>
		{#if said}<p class="said dx-soft" role="status">{said}</p>{/if}
	</header>

	<div class="split">
		<div class="lists">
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
					<section class="block" aria-labelledby="incoming-title">
						<h2 class="dx-label" id="incoming-title">Waiting for you</h2>
						<ul class="list dx-pane asks">
							{#each friends.incoming as r (r.id)}
								<li class="row">
									<a class="who" href={`/u/${r.person.id}`}>
										<Face person={r.person} size={40} />
										<span class="words">
											<span class="name">{r.person.name}</span>
											<span class="sub">{r.person.school ? `${r.person.school} · ` : ''}asked {date(r.at)}</span>
										</span>
									</a>
									<span class="acts">
										<Button variant="primary" busy={busy === r.id} disabled={busy !== null} onclick={() => act(r.id, () => api.acceptFriend(r.id), true)}>Accept</Button>
										<Button variant="quiet" disabled={busy !== null} onclick={() => act(r.id, () => api.declineFriend(r.id))}>Ignore</Button>
										<Button variant="quiet" disabled={busy !== null} onclick={() => act(r.id, () => api.block(r.person.id))}>Block</Button>
									</span>
								</li>
							{/each}
						</ul>
					</section>
				{/if}

				<section class="block" aria-labelledby="friends-title">
					<h2 class="dx-label" id="friends-title">Your friends</h2>
					{#if friends.friends.length}
						<ul class="list dx-pane">
							{#each friends.friends as p (p.id)}
								<li>
									<a class="row link dx-dith" href={`/u/${p.id}`}>
										<span class="who">
											<Face person={p} size={40} />
											<span class="words">
												<span class="name">{p.name}</span>
												{#if p.school}<span class="sub">{p.school}</span>{/if}
											</span>
										</span>
										<span class="note">{sharesWords(shared[p.id])}</span>
										<ChevronRight class="chev" aria-hidden="true" />
									</a>
								</li>
							{/each}
						</ul>
					{:else}
						<div class="empty dx-pane">
							<p class="dx-soft">No friends yet. Make an invite and send it to someone: it works once and needs no email.</p>
						</div>
					{/if}
				</section>

				{#if friends.outgoing.length}
					<section class="block" aria-labelledby="out-title">
						<h2 class="dx-label" id="out-title">You asked</h2>
						<ul class="list dx-pane">
							{#each friends.outgoing as r (r.id)}
								<li class="row">
									<span class="words">
										<span class="name mono">{r.label}</span>
										<span class="sub">Asked {date(r.at)}. Shows here until they accept.</span>
									</span>
								</li>
							{/each}
						</ul>
					</section>
				{/if}

				{#if friends.blocked.length}
					<details class="block blocked">
						<summary class="dx-label dx-dith">Blocked ({friends.blocked.length})</summary>
						<ul class="list dx-pane">
							{#each friends.blocked as p (p.id)}
								<li class="row">
									<span class="who">
										<Face person={p} size={32} />
										<span class="words">
											<span class="name">{p.name}</span>
											<span class="sub">Can’t ask you or see your courses</span>
										</span>
									</span>
									<span class="acts"><Button variant="quiet" busy={busy === p.id} disabled={busy !== null} onclick={() => act(p.id, () => api.unblock(p.id))}>Unblock</Button></span>
								</li>
							{/each}
						</ul>
					</details>
				{/if}
			{/if}
		</div>

		<aside class="side">
			<section class="pane dx-pane" aria-labelledby="invite-title">
				<h2 class="h3" id="invite-title">Invite someone</h2>
				<p class="dx-soft small">A link that makes whoever opens it your friend. It works once, for a week, and needs no email.</p>
				{#if invite}
					<div class="made">
						<CodeCells code={invite.code} small />
						<input bind:this={urlEl} class="dx-input url" readonly value={invite.url} aria-label="Invite link" onfocus={(e) => e.currentTarget.select()} />
						<div class="row-acts">
							<Button variant="primary" onclick={copyInvite}>
								{#snippet icon()}{#if copied === 'copied'}<Check />{:else}<Copy />{/if}{/snippet}
								{copied === 'copied' ? 'Copied' : 'Copy link'}
							</Button>
							<Button variant="quiet" busy={inviting} disabled={inviting} onclick={makeInvite}>Another</Button>
						</div>
						{#if copied === 'selected'}<p class="dx-hint">The link is selected. Copy it from the field.</p>{/if}
					</div>
				{:else}
					<Button variant="primary" busy={inviting} disabled={inviting || !signedIn} onclick={makeInvite}>
						{#snippet icon()}<Ticket aria-hidden="true" />{/snippet}
						Make an invite
					</Button>
				{/if}
				{#if inviteError}<p class="dx-error" role="alert">{inviteError}</p>{/if}
				{#if friends?.invites.length}
					<ul class="open">
						{#each friends.invites as i (i.id)}
							<li>
								<span class="dx-label num">Made {date(i.at)} · works until {date(i.expiresAt)}</span>
								<button type="button" class="dx-link" disabled={busy !== null} onclick={() => act(i.id, () => api.cancelInvite(i.id))}>{busy === i.id ? 'Cancelling…' : 'Cancel'}</button>
							</li>
						{/each}
					</ul>
				{/if}
			</section>

			<section class="pane dx-pane" aria-labelledby="code-title">
				<h2 class="h3" id="code-title">Got a code?</h2>
				<form class="inline" onsubmit={redeem}>
					<input class="dx-input mono" bind:value={code} placeholder="KQTM-BXPD" aria-label="Invite code" autocomplete="off" autocapitalize="characters" spellcheck="false" oninput={() => (codeError = null)} />
					<Button type="submit" busy={redeeming} disabled={!code.trim()}>Use it</Button>
				</form>
				{#if codeError}<p class="dx-error" role="alert">{codeError}</p>{/if}
			</section>

			<section class="pane dx-pane" aria-labelledby="email-title">
				<h2 class="h3" id="email-title">By email</h2>
				<p class="dx-soft small">Reaches only people who let others find them by email. Nothing about them shows until they accept.</p>
				<form class="inline" onsubmit={add}>
					<input
						class="dx-input"
						type="email"
						bind:value={email}
						placeholder="their@email.edu"
						aria-label="Their email"
						aria-invalid={addError ? 'true' : undefined}
						oninput={() => (addError = null)}
						autocomplete="off"
					/>
					<Button type="submit" busy={adding} disabled={!email.trim()}>Ask</Button>
				</form>
				{#if addError}<p class="dx-error" role="alert">{addError}</p>{/if}
				<div class="find">
					<Toggle checked={findable} label="Let people find me by email" hint={findable ? 'On: anyone with your address can ask.' : 'Off: only people with an invite can add you.'} onchange={setFindable} />
					{#if findError}<p class="dx-error" role="alert">{findError}</p>{/if}
				</div>
			</section>
		</aside>
	</div>
</AccountPage>

<style>
	.head {
		display: grid;
		gap: 10px;
	}
	.head h1 {
		margin: 0;
		font-size: 34px;
	}
	.said {
		margin: 0;
		font-size: 14.5px;
	}
	.split {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(300px, 360px);
		gap: 28px;
		align-items: start;
	}
	.lists {
		display: grid;
		gap: 26px;
		min-inline-size: 0;
	}
	.block {
		display: grid;
		gap: 10px;
	}
	.block h2 {
		margin: 0;
	}
	.list {
		display: grid;
		margin: 0;
		padding: 0;
		list-style: none;
		background-color: color-mix(in oklch, var(--dx-pane-solid) 72%, transparent);
	}
	.list > li + li {
		border-block-start: 1px solid var(--dx-line);
	}
	.asks {
		border-color: color-mix(in oklch, var(--dx-accent) 40%, var(--dx-line));
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 16px;
		padding: 12px 16px;
		color: inherit;
		text-decoration: none;
	}
	.row.link:hover {
		text-decoration: none;
	}
	.row.link :global(.chev) {
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-ink-3);
		transition: translate 140ms var(--dx-ease);
	}
	.row.link:hover :global(.chev) {
		color: var(--dx-ink);
		translate: 2px 0;
	}
	.who {
		flex: 1 1 220px;
		display: flex;
		align-items: center;
		gap: 14px;
		min-inline-size: 0;
		color: inherit;
		text-decoration: none;
	}
	.words {
		display: grid;
		gap: 3px;
		min-inline-size: 0;
	}
	.name {
		font-size: 15px;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.mono {
		font-family: var(--dx-mono);
		font-weight: 400;
		font-size: 13px;
	}
	.sub,
	.note {
		font: 400 11.5px / 1.4 var(--dx-mono);
		color: var(--dx-ink-3);
	}
	.acts {
		display: flex;
		gap: 6px;
		margin-inline-start: auto;
	}
	.empty {
		padding: 18px;
		background-color: color-mix(in oklch, var(--dx-pane-solid) 72%, transparent);
	}
	.empty p {
		margin: 0;
		font-size: 14.5px;
		line-height: 1.5;
	}
	.blocked summary {
		justify-self: start;
		padding: 4px 6px;
		margin-inline: -6px;
		border-radius: var(--dx-r);
		cursor: pointer;
	}
	.wait {
		padding-block: 24px;
	}
	.dx-error {
		margin: 0;
	}
	.side {
		display: grid;
		gap: var(--dx-gap);
	}
	.pane {
		display: grid;
		justify-items: start;
		gap: 12px;
		padding: 18px;
		background-color: color-mix(in oklch, var(--dx-pane-solid) 72%, transparent);
	}
	.h3 {
		margin: 0;
		font: 400 17px / 1.2 var(--dx-pixel);
	}
	.small {
		margin: 0;
		font-size: 13.5px;
		line-height: 1.5;
	}
	.made {
		display: grid;
		justify-items: start;
		gap: 10px;
		inline-size: 100%;
	}
	.url {
		font: 400 12px / 1 var(--dx-mono);
	}
	.row-acts {
		display: flex;
		gap: 6px;
	}
	.open {
		display: grid;
		gap: 6px;
		inline-size: 100%;
		margin: 0;
		padding: 10px 0 0;
		border-block-start: 1px solid var(--dx-line);
		list-style: none;
	}
	.open li {
		display: flex;
		justify-content: space-between;
		gap: 10px;
	}
	.inline {
		display: flex;
		gap: 8px;
		inline-size: 100%;
	}
	.inline input {
		flex: 1;
		min-inline-size: 0;
	}
	.find {
		display: grid;
		gap: 8px;
		inline-size: 100%;
		padding-block-start: 12px;
		border-block-start: 1px solid var(--dx-line);
	}
	@media (max-width: 900px) {
		.split {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	@media (max-width: 520px) {
		.acts {
			inline-size: 100%;
			margin-inline-start: 0;
		}
		.note {
			display: none;
		}
	}
</style>
