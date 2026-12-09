<script lang="ts">
	import Wrench from '@lucide/svelte/icons/wrench';
	import DotField from '#lib/dx/DotField.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import type { Chat } from '#lib/api/bindings.ts';
	import TodayShell from '../../TodayShell.svelte';
	import { COURSE } from '../../data.ts';
	import { FILES } from './build.ts';

	/**
	 * q12 Today: what CRAM shows right after "Build my map". The new course opens on its Map, still empty: the map
	 * stage's building state (routes/c/[id]/(shell)/+page.svelte: DotField band at energy 0.9, "Reading your
	 * sources") while the Builder chat works in the dock, its tool steps in mono (dock/ChatView.svelte).
	 */
	const chats: Chat[] = [
		{ id: 'b1', courseId: COURSE.id, title: 'Building the map', role: 'builder', unitIds: [], parentId: null, excerpt: '', branchMessageId: null, thinking: 'normal', status: 'working', error: '', createdAt: 1, updatedAt: 1 }
	];
	const STEPS = [
		{ kind: 'you', text: 'Only chapters 12–16 are on the final.' },
		{ kind: 'tool', text: `Read ${FILES[0].name}`, at: '14:02' },
		{ kind: 'tool', text: `Read ${FILES[1].name}`, at: '14:03' },
		{ kind: 'agent', text: 'The syllabus splits the course at chapter 14 for Exam 2, so I’ll order the units to match. Reading the slides and your notes next.' },
		{ kind: 'tool', text: `Read ${FILES[2].name}`, at: '14:04' }
	] as const;
</script>

<TodayShell thread={{ chats, open: 'b1', role: 'Builder', title: 'Building the map', placeholder: 'Add a follow-up (sent when it’s done)' }}>
	<section class="stage dx-pane" aria-label="Map">
		<div class="empty">
			<div class="band" aria-hidden="true"><DotField energy={0.9} /></div>
			<h2 class="dx-title">Reading your sources</h2>
			<p class="dx-soft">Units appear here as the builder finds them. Its notes are in the dock.</p>
		</div>
	</section>

	{#snippet log()}
		{#each STEPS as s, i (i)}
			<article class="msg">
				{#if s.kind === 'you'}
					<div class="you dx-pane"><p>{s.text}</p></div>
				{:else if s.kind === 'tool'}
					<p class="tool"><Wrench size={12} aria-hidden="true" /><span>{s.text}</span><time class="dx-label">{s.at}</time></p>
				{:else}
					<div class="agent"><p>{s.text}</p></div>
				{/if}
			</article>
		{/each}
		<p class="working"><Loader kind="spiral" size={14} label="The agent is working" /> <span class="dx-label">working</span></p>
	{/snippet}
</TodayShell>

<style>
	/* routes/c/[id]/(shell)/+page.svelte */
	.stage {
		position: absolute;
		inset: 0;
		overflow: hidden;
		background: oklch(0.1 var(--dx-c) var(--dx-h) / 0.88);
	}
	.empty {
		position: relative;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 12px;
		block-size: 100%;
		padding: 24px;
		text-align: center;
	}
	.empty p {
		max-inline-size: 46ch;
	}
	.band {
		position: relative;
		inline-size: 520px;
		block-size: 90px;
	}
	/* dock/ChatView.svelte */
	.msg {
		display: grid;
		gap: 6px;
	}
	.you {
		padding: 8px 12px;
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
		margin-inline-start: 12%;
	}
	.agent {
		color: var(--dx-ink);
	}
	.tool {
		display: flex;
		align-items: center;
		gap: 8px;
		font-family: var(--dx-mono);
		font-size: 11.5px;
		color: var(--dx-ink-3);
	}
	.tool span {
		flex: 1;
		min-inline-size: 0;
	}
	.working {
		display: flex;
		align-items: center;
		gap: 8px;
	}
</style>
