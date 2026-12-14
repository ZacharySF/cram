<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Send from '@lucide/svelte/icons/send';
	import Button from '#lib/dx/Button.svelte';
	import Face from '#lib/components/account/Face.svelte';
	import { account } from '#lib/account.svelte.ts';
	import { api } from '#lib/api/client.ts';
	import { live, message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { ShareInfo, Person, ShareOptions } from '#lib/api/bindings.ts';

	/**
	 * The share sheet's "Send to a friend", shown only when signed in (signed out, nothing here asks to sign in). Tick
	 * friends, add a note only they see (never the share's public note), and send. Before sending it says exactly what
	 * goes: the published revision when there is one, else that a share link is made first with the parts ticked
	 * below (`options`), which anyone holding the link could add, and the button says so too. Nothing is published
	 * until that button is pressed. `onpublished` hands the new share back so the sheet shows what went out.
	 */
	let { store, options, onpublished }: { store: CourseStore; options: ShareOptions; onpublished: (share: ShareInfo) => void } = $props();

	const share = $derived(store.graph.value?.course.share ?? null);
	const unitCount = $derived(store.graph.value?.units.length ?? 0);
	const signedIn = $derived(!!account.current?.signedIn);
	let friends = $state<Person[] | null>(null);
	let ticked = $state<string[]>([]);
	let note = $state('');
	let sending = $state(false);
	let error = $state<string | null>(null);
	let sentTo = $state('');

	$effect(() => {
		if (!signedIn) {
			friends = null;
			return;
		}
		let alive = true;
		api.friends().then(
			(f) => {
				if (alive) friends = f.friends;
			},
			() => {
				// no friends row when they can't be loaded; the link and file still work
				if (alive) friends = [];
			}
		);
		return () => {
			alive = false;
		};
	});

	const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;
	const names = (ps: Person[]) => {
		const n = ps.map((p) => firstName(p.name));
		return n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`;
	};
	const chosen = $derived((friends ?? []).filter((f) => ticked.includes(f.id)));
	const parts = (o: ShareOptions, units: number) =>
		[
			o.unitIds.length ? `${o.unitIds.length} of ${units} units` : 'the whole course',
			o.includeQuizzes && 'quizzes',
			o.includeChats && 'chats',
			o.includeExamDate && 'the exam date',
			o.includeSources && 'files and links'
		]
			.filter(Boolean)
			.join(', ');
	const goes = $derived(
		share
			? `They get your share link (revision ${share.revision}): ${parts(share.options, unitCount)}.`
			: `Sending makes a share link first with what’s ticked below: ${parts(options, unitCount)}. Anyone with that link can add it.`
	);

	function toggle(id: string) {
		ticked = ticked.includes(id) ? ticked.filter((t) => t !== id) : [...ticked, id];
		sentTo = '';
		error = null;
	}

	async function send() {
		const to = chosen;
		if (!to.length || sending) return;
		sending = true;
		error = null;
		sentTo = '';
		try {
			const r = await api.sendCourse(store.id, { to: to.map((f) => f.id), note: note.trim(), publish: share ? undefined : $state.snapshot(options) });
			const g = store.graph.value;
			const published = !share && r.course.share;
			if (g) g.course.share = r.course.share;
			if (published) onpublished(published);
			ticked = [];
			note = '';
			sentTo = `Sent to ${names(to)}. It’s in their inbox, under the bell.`;
			void live.courses.load();
		} catch (e) {
			error = `Couldn’t send it: ${message(e)}`;
		} finally {
			sending = false;
		}
	}
</script>

{#if signedIn && friends}
	<section class="send" aria-labelledby="send-title">
		<h3 class="dx-label" id="send-title">Send to a friend</h3>
		{#if !friends.length}
			<p class="dx-hint">Your friends show here. <a class="dx-link" href="/friends">Invite someone</a> to send them courses directly.</p>
		{:else}
			<div class="faces" role="group" aria-label="Friends to send it to">
				{#each friends as f (f.id)}
					{@const on = ticked.includes(f.id)}
					<button type="button" class="friend dx-dith" aria-pressed={on} onclick={() => toggle(f.id)}>
						<Face person={f} size={26} />
						<span class="name">{firstName(f.name)}</span>
						<span class="tick" aria-hidden="true">{#if on}<Check />{/if}</span>
					</button>
				{/each}
			</div>
			{#if chosen.length}
				<textarea class="dx-textarea" bind:value={note} rows="2" maxlength="600" aria-label="A note just for them" placeholder="A note just for them (optional)"></textarea>
				<p class="goes dx-hint">{goes}</p>
			{/if}
			<div class="go">
				{#if error}
					<p class="dx-error" role="alert">{error}</p>
				{:else if sentTo}
					<p class="sent" role="status"><Check aria-hidden="true" />{sentTo}</p>
				{/if}
				<!-- secondary: the sheet's own Get a link / Publish is its one primary -->
				<Button busy={sending} disabled={!chosen.length || sending} onclick={send}>
					{#snippet icon()}<Send />{/snippet}
					{chosen.length ? `${share ? 'Send' : 'Share and send'} to ${names(chosen)}` : 'Pick who to send it to'}
				</Button>
			</div>
		{/if}
	</section>
{/if}

<style>
	.send {
		display: grid;
		gap: 10px;
		padding-block-end: 18px;
		border-block-end: 1px solid var(--dx-line);
	}
	h3,
	p {
		margin: 0;
	}
	.faces {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.friend {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-block-size: var(--dx-tap);
		padding: 3px 8px 3px 3px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		font: 400 12px / 1 var(--dx-mono);
		cursor: pointer;
		transition:
			border-color 140ms var(--dx-ease),
			color 140ms var(--dx-ease);
	}
	.friend:hover {
		color: var(--dx-ink);
		border-color: var(--dx-line-3);
	}
	.friend[aria-pressed='true'] {
		color: var(--dx-ink);
		border-color: var(--dx-accent);
	}
	.tick {
		display: inline-grid;
		place-items: center;
		inline-size: 16px;
		block-size: 16px;
		border: 1px solid var(--dx-line-3);
		border-radius: var(--dx-r-sm);
	}
	.friend[aria-pressed='true'] .tick {
		border-color: var(--dx-accent);
		color: var(--dx-accent-ink);
	}
	.tick :global(svg) {
		inline-size: 11px;
		block-size: 11px;
		stroke-width: 3;
	}
	.goes {
		max-inline-size: 64ch;
	}
	.go {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: 10px 12px;
	}
	.go p {
		flex: 1 1 240px;
	}
	.sent {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--dx-ink-2);
		font-size: 13px;
	}
	.sent :global(svg) {
		inline-size: 14px;
		block-size: 14px;
		color: var(--dx-accent-ink);
	}
</style>
