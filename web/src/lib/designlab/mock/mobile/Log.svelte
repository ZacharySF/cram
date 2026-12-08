<script lang="ts">
	import { TUTOR } from './data.ts';

	/**
	 * The tutor chat's messages in the picked look, the first `count` of TUTOR, sitting at the bottom. Plain by
	 * default (yours in a square sunk pane on the right, the tutor's as plain text, like the dock today); `bubbles`
	 * rounds both into bubbles and puts each tutor message's quick replies under it as chips, the one you sent
	 * lit (`chips` off hides them).
	 */
	let { count = 2, bubbles = false, chips = bubbles }: { count?: number; bubbles?: boolean; chips?: boolean } = $props();

	const lines = $derived(TUTOR.slice(0, count));
</script>

<div class="log" class:bubbles>
	{#each lines as m, i (i)}
		{#if m.who === 'you'}
			<p class="you">{m.text}</p>
		{:else}
			<div class="tutor">
				<p>{m.text}</p>
				{#if chips && 'replies' in m}
					{@const sent = lines[i + 1]?.text}
					<div class="chips">
						{#each m.replies as r (r)}<span class="chip" class:on={r === sent} class:dim={sent !== undefined && r !== sent}>{r}</span>{/each}
					</div>
				{/if}
			</div>
		{/if}
	{/each}
</div>

<style>
	.log {
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 16px;
		padding: 12px 16px;
		font-size: 15.5px;
		line-height: 1.5;
		overflow: hidden;
	}
	p {
		margin: 0;
	}
	.you {
		align-self: flex-end;
		max-inline-size: 82%;
		padding: 10px 14px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
		color: var(--dx-ink-2);
	}
	.tutor {
		display: grid;
		gap: 10px;
	}
	.bubbles .you {
		border: 0;
		border-radius: 20px 20px 6px 20px;
		background: color-mix(in oklch, var(--dx-accent) 28%, var(--dx-pane-solid));
		color: var(--dx-ink);
	}
	.bubbles .tutor {
		justify-items: start;
		max-inline-size: 88%;
	}
	.bubbles .tutor p {
		padding: 10px 14px;
		border: 1px solid var(--dx-line);
		border-radius: 20px 20px 20px 6px;
		background: var(--dx-pane-solid);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		min-block-size: 36px;
		padding: 0 14px;
		border: 1px dotted color-mix(in oklch, var(--dx-accent) 70%, transparent);
		border-radius: 999px;
		color: var(--dx-ink);
		font-size: 14px;
		font-weight: 500;
	}
	.chip.on {
		border-style: solid;
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 16%, transparent);
	}
	.chip.dim {
		opacity: 0.4;
	}
</style>
