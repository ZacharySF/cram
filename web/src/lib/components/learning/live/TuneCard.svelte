<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import Button from '#lib/dx/Button.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import TypeEmblem from '#lib/components/learning/TypeEmblem.svelte';
	import DialRow from './DialRow.svelte';
	import { learning } from '#lib/learning.svelte.ts';
	import { pole } from '#lib/learning.ts';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { DialMove, TuneQuestion } from '#lib/api/bindings.ts';

	/**
	 * After a tutor session: the tutor's one question about its own teaching, as a small raised card. An answer moves
	 * one dial (shown from → to, with what changes next time) and Undo puts it back. Nothing shows when the server has
	 * no question for this chat (or already asked one).
	 */
	let { chatId }: { chatId: string } = $props();

	let q = $state<TuneQuestion | null>(null);
	let picked = $state<number | null>(null);
	let moved = $state<DialMove | null>(null);
	let busy = $state<'answer' | 'undo' | null>(null);
	let undone = $state(false);
	let error = $state<string | null>(null);

	$effect(() => {
		const id = chatId;
		let alive = true;
		void learning.load();
		api.tuneQuestion(id).then(
			(t) => alive && (q = t),
			() => {}
		);
		return () => {
			alive = false;
		};
	});

	const dial = $derived(moved ? learning.catalog?.dials.find((d) => d.id === moved?.dial) : undefined);
	const typeId = $derived(learning.profile?.mix[0]?.typeId);

	async function answer(i: number) {
		if (!q || busy || picked !== null) return;
		busy = 'answer';
		error = null;
		picked = i;
		try {
			const r = await api.answerTune({ id: q.id, chatId, choice: i });
			learning.set(r.profile);
			moved = r.moved;
		} catch (e) {
			picked = null;
			error = `Didn’t save: ${message(e)}`;
		} finally {
			busy = null;
		}
	}

	async function undo() {
		const m = moved;
		const p = learning.profile;
		if (!m || !p || busy) return;
		busy = 'undo';
		error = null;
		try {
			await learning.patch({ dials: { ...p.dials, [m.dial]: m.from }, why: 'Undid a quick check' });
			undone = true;
		} catch (e) {
			error = `Couldn’t undo: ${message(e)}`;
		} finally {
			busy = null;
		}
	}
</script>

{#if q}
	<section class="card dx-pane dx-raised" aria-label="Quick check from the tutor" in:dissolve={{ duration: 200 }}>
		<header class="from">
			{#if typeId}<TypeEmblem id={typeId} size={20} />{/if}
			<span class="dx-label">Quick check on how I teach you</span>
		</header>
		<p class="q">{q.question}</p>
		<div class="replies" role="group" aria-label="Your answer">
			{#each q.choices as c, i (i)}
				<button type="button" class="reply" class:on={picked === i} class:off={picked !== null && picked !== i} aria-pressed={picked === i} disabled={picked !== null} onclick={() => answer(i)}>
					{#if picked === i}<Check size={13} aria-hidden="true" />{/if}{c.label}
				</button>
			{/each}
		</div>

		{#if moved && dial}
			<div class="moved">
				{#if undone}
					<DialRow {dial} value={moved.from} />
					<p class="next">Put back. Nothing changes.</p>
				{:else}
					<DialRow {dial} value={moved.to} from={moved.from} state="drag" />
					<p class="next">Next time: {pole(dial, moved.to).does}</p>
				{/if}
			</div>
		{:else if picked !== null && !busy && !moved}
			<p class="next">Thanks. That one stays as it is.</p>
		{/if}
		{#if error}<p class="dx-error" role="alert">{error}</p>{/if}

		{#if moved && !undone}
			<footer class="foot">
				<Button variant="secondary" onclick={undo} busy={busy === 'undo'}>{#snippet icon()}<Undo2 aria-hidden="true" />{/snippet}Undo</Button>
				<span class="dx-hint">Every course follows. All six dials are on <a class="dx-link" href="/profile">You</a>.</span>
			</footer>
		{/if}
	</section>
{/if}

<style>
	.card {
		display: grid;
		gap: 12px;
		margin-block-start: 4px;
		padding: 14px 14px 12px;
		border-color: color-mix(in oklch, var(--dx-accent) 35%, var(--dx-line-2));
		font-size: 14px;
		line-height: 1.45;
	}
	.from {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.q {
		margin: 0;
		font-size: 17px;
		font-weight: 600;
		line-height: 1.3;
		letter-spacing: -0.01em;
	}
	.replies {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.reply {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-block-size: 30px;
		padding: 0 11px;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		font: inherit;
		font-size: 13px;
		white-space: nowrap;
		cursor: pointer;
	}
	.reply:hover:not(:disabled) {
		border-color: var(--dx-line-3);
		color: var(--dx-ink);
	}
	.reply:disabled {
		cursor: default;
	}
	.reply.on {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 16%, var(--dx-sunk));
		color: var(--dx-ink);
	}
	.reply.off {
		opacity: 0.55;
	}
	.moved {
		display: grid;
		gap: 10px;
		padding: 12px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
	}
	.next {
		margin: 0;
		color: var(--dx-ink-2);
		font-size: 13px;
		line-height: 1.45;
	}
	.foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
	}
</style>
