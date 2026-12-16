<script lang="ts">
	import Button from '#lib/dx/Button.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import { answerKey, commentLines, isAnswered, type Answers } from './answers.ts';
	import type { LabSection } from './types.ts';

	/** Every pick, note and comment on one sheet, to look over after "I'm done"; a row jumps back to its question. */
	let {
		sections,
		answers,
		onjump,
		onreopen,
		onclose
	}: { sections: LabSection[]; answers: Answers; onjump: (key: string) => void; onreopen: () => void; onclose: () => void } = $props();
</script>

<Sheet title="Your picks" about="Saved. Click any row to change it." {onclose} width={760}>
	<div class="all">
		{#each sections as s (s.id)}
			<section>
				<h3 class="dx-label">{s.title}</h3>
				<ul>
					{#each s.questions as q (q.id)}
						{@const key = answerKey(s.id, q.id)}
						{@const a = answers[key]}
						<li>
							<button type="button" onclick={() => onjump(key)}>
								<span class="title">{q.title}</span>
								<span class="pick">
									{#if a?.picked.length}
										{a.picked.map((id) => `${id} · ${q.options.find((o) => o.id === id)?.name ?? id}`).join(' + ')}
									{:else if a?.more}
										Show me more
									{:else if !isAnswered(a)}
										<span class="dx-faint">Not answered</span>
									{/if}
								</span>
								{#if a?.note.trim()}<span class="note">“{a.note.trim()}”</span>{/if}
								{#each commentLines(a) as line, i (i)}<span class="note">{line}</span>{/each}
							</button>
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	</div>
	{#snippet footer()}
		<Button variant="quiet" onclick={onreopen}>Not done yet</Button>
		<Button variant="primary" onclick={onclose}>Close</Button>
	{/snippet}
</Sheet>

<style>
	.all {
		display: grid;
		gap: 20px;
	}
	h3 {
		margin: 0 0 6px;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 2px;
	}
	button {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
		gap: 2px 16px;
		inline-size: 100%;
		padding: 8px 10px;
		text-align: start;
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line);
		border-radius: var(--dx-r);
		cursor: pointer;
	}
	button:hover {
		border-color: var(--dx-line-3);
	}
	.title {
		color: var(--dx-ink-2);
	}
	.pick {
		font-weight: 600;
	}
	.note {
		grid-column: 2;
		color: var(--dx-ink-2);
		font-size: 13px;
	}
</style>
