<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import Button from '#lib/dx/Button.svelte';
	import TypeEmblem from '../parts/TypeEmblem.svelte';
	import DialRow from './DialRow.svelte';
	import { DIALS, RESULT } from '../learn.ts';

	/**
	 * q48 C: the tutor's one question after a session, a small raised card in the chat: "Too many questions before the
	 * answer?" with three reply chips, "Yes, show me sooner" picked; under it the dial that answer moved ("How a new
	 * idea starts", 82 → 68, still moving), what changes next time, and Undo.
	 */
	const REPLIES = ['Yes, show me sooner', 'It’s right', 'Push harder'];
	const picked = 0;
	const start = DIALS.find((d) => d.id === 'start')!;
	const from = RESULT.dials.start;
	const to = 68;
</script>

<section class="card dx-pane dx-raised" aria-label="Quick check from the tutor">
	<header class="from">
		<TypeEmblem id={RESULT.primary} size={20} />
		<span class="dx-label">Quick check on how I teach you</span>
	</header>
	<p class="q">Too many questions before the answer?</p>
	<div class="replies">
		{#each REPLIES as r, i (r)}
			<span class="reply" class:on={i === picked} class:off={i !== picked}>
				{#if i === picked}<Check size={13} aria-hidden="true" />{/if}{r}
			</span>
		{/each}
	</div>

	<div class="moved">
		<DialRow dial={start} value={to} {from} state="drag" />
		<p class="next">Next new idea: still a question first, but a solved step comes sooner when you stall.</p>
	</div>

	<footer class="foot">
		<Button variant="secondary">{#snippet icon()}<Undo2 />{/snippet}Undo</Button>
		<span class="dx-hint">Every course follows. All six dials are on You.</span>
	</footer>
</section>

<style>
	.card {
		display: grid;
		gap: 12px;
		margin-block-start: 4px;
		padding: 14px 14px 12px;
		border-color: color-mix(in oklch, var(--dx-accent) 35%, var(--dx-line-2));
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
		font-size: 13px;
		white-space: nowrap;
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
		padding: 12px 12px 12px;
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
		align-items: center;
		gap: 12px;
	}
</style>
