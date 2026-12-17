<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import Markdown from '#lib/components/Markdown.svelte';
	import { api } from '#lib/api/client.ts';
	import { message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { MistakeNote } from '#lib/api/bindings.ts';

	/**
	 * A unit's mistake memory (the Mistake memory habit): the misses its next tutor session starts from, each with what
	 * they answered and the right answer, and × to delete a wrong note. Hidden while there are none. Reloaded whenever
	 * the course's levels are, since both move with every answer.
	 */
	let { store, unitId }: { store: CourseStore; unitId: string } = $props();

	let list = $state<MistakeNote[]>([]);
	let error = $state<string | null>(null);
	let busy = $state<string | null>(null);

	$effect(() => {
		void store.levels.value;
		const id = unitId;
		api.mistakes(id).then(
			(ms) => {
				if (id === unitId) list = ms;
			},
			(e) => (error = `Couldn’t load your mistakes: ${message(e)}`)
		);
	});

	async function forget(m: MistakeNote) {
		busy = m.id;
		error = null;
		try {
			await api.forgetMistake(m.id);
			list = list.filter((x) => x.id !== m.id);
		} catch (e) {
			error = `Couldn’t delete it: ${message(e)}`;
		} finally {
			busy = null;
		}
	}
</script>

{#if list.length || error}
	<section class="block" aria-labelledby={`mistakes-${unitId}`}>
		<h2 id={`mistakes-${unitId}`} class="dx-label">Mistakes to watch</h2>
		<ul class="list">
			{#each list as m (m.id)}
				<li>
					<div class="text">
						<div class="q"><Markdown text={m.prompt} inline /></div>
						<p class="small dx-soft">You: <Markdown text={m.said || '—'} inline /> · Right: <Markdown text={m.right} inline /></p>
					</div>
					<button type="button" class="dx-icon rm" aria-label="Delete this mistake" disabled={busy !== null} onclick={() => void forget(m)}><X size={14} aria-hidden="true" /></button>
				</li>
			{/each}
		</ul>
		{#if error}<p class="dx-error small" role="alert">{error}</p>{/if}
	</section>
{/if}

<style>
	.block {
		display: grid;
		gap: 10px;
	}
	.list {
		display: grid;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: flex-start;
		gap: 6px;
		padding-block: 8px;
		border-block-end: 1px solid var(--dx-line);
	}
	.text {
		flex: 1;
		min-inline-size: 0;
		display: grid;
		gap: 2px;
	}
	.q {
		font-size: 13.5px;
		line-height: 1.4;
	}
	.small {
		margin: 0;
		font-size: 12.5px;
	}
	.rm {
		flex: none;
		inline-size: 28px;
		block-size: 28px;
	}
</style>
