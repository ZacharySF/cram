<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import Bed from '@lucide/svelte/icons/bed';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import type { CourseStore } from '#lib/api/events.svelte.ts';
	import { beginCram } from '#lib/actions.ts';
	import { BEDTIME, defaultChoice, howLongChoices, hmWords, plannedToday } from '#lib/crunch.ts';
	import { minutes } from '#lib/format.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * Begin, when time is short: "How long do you have right now?" The answer sizes one session and never changes a
	 * setting. Defaults to what today's plan holds; 1 to 5 pick, Enter begins.
	 */
	let { store }: { store: CourseStore } = $props();

	const course = $derived(store.graph.value!.course);
	const choices = $derived(howLongChoices(course));
	const planned = $derived(plannedToday(store.plan.value));
	let picked = $state<string | null>(null);
	const value = $derived(picked ?? defaultChoice(choices, planned));
	const chosen = $derived(choices.find((c) => c.value === value) ?? choices[1]);
	let busy = $state(false);

	const close = () => (ui.howLong = null);

	async function begin() {
		if (busy) return;
		busy = true;
		await beginCram(store, chosen.minutes);
		busy = false;
		close();
	}

	function key(e: KeyboardEvent) {
		const n = Number(e.key);
		if (n >= 1 && n <= choices.length && !e.ctrlKey && !e.metaKey && !e.altKey) {
			e.preventDefault();
			picked = choices[n - 1].value;
		} else if (e.key === 'Enter' && (e.target as HTMLElement).tagName !== 'BUTTON') {
			e.preventDefault();
			void begin();
		}
	}
	function arrows(e: KeyboardEvent, i: number) {
		const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
		if (!d) return;
		e.preventDefault();
		const j = (i + d + choices.length) % choices.length;
		picked = choices[j].value;
		((e.currentTarget as HTMLElement).parentElement?.children[j] as HTMLElement | undefined)?.focus();
	}
</script>

<svelte:window onkeydown={key} />

<Sheet title="How long do you have right now?" about="The session fits what you pick. Your settings stay as they are." onclose={close} width={520}>
	<div class="choices" role="radiogroup" aria-label="How long you have">
		{#each choices as c, i (c.value)}
			{@const on = c.value === value}
			<button
				type="button"
				role="radio"
				aria-checked={on}
				tabindex={on ? 0 : -1}
				class="choice"
				class:on
				class:bed={c.value === 'bed'}
				onclick={() => (picked = c.value)}
				ondblclick={begin}
				onkeydown={(e) => arrows(e, i)}
			>
				{#if on}<DitherFill ramp="up" from={-0.6} to={0.3} cell={2} colors={[ink.accent]} opacity={0.7} />{/if}
				<span class="k dx-label" aria-hidden="true">{i + 1}</span>
				{#if c.value === 'bed'}
					<span class="big"><Bed aria-hidden="true" /> Until bed</span>
					<span class="dx-label num">{hmWords(course.settings.bedtime || BEDTIME)} · {minutes(c.minutes)}</span>
				{:else}
					<span class="big num">{c.label}</span>
				{/if}
			</button>
		{/each}
	</div>
	<p class="dx-hint plan">
		{#if planned > 0}Today’s plan holds about {minutes(planned)}.{:else}Today’s plan is done; anything now is extra.{/if}
		Stop any time; the plan moves what’s left.
	</p>
	{#snippet footer()}
		<Button variant="quiet" onclick={close}>Not now</Button>
		<Button variant="primary" busy={busy} onclick={begin}>
			{#snippet icon()}<Play />{/snippet}
			Begin {chosen.value === 'bed' ? 'until bed' : chosen.label}
		</Button>
	{/snippet}
</Sheet>

<style>
	.choices {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: var(--dx-gap);
	}
	.choice {
		position: relative;
		isolation: isolate;
		display: grid;
		align-content: center;
		justify-items: start;
		gap: 4px;
		min-block-size: 76px;
		padding: 12px 14px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
		cursor: pointer;
		text-align: start;
		color: var(--dx-ink-2);
		transition: border-color 140ms var(--dx-ease);
	}
	.choice > :not(:global(canvas)) {
		position: relative;
	}
	.choice:hover {
		border-color: var(--dx-line-3);
		color: var(--dx-ink);
	}
	.choice.on {
		border-color: var(--dx-accent);
		color: var(--dx-ink);
	}
	.choice.bed {
		grid-column: 1 / -1;
		min-block-size: 64px;
	}
	.choice > .k {
		position: absolute;
		inset-block-start: 6px;
		inset-inline-end: 8px;
	}
	.big {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-family: var(--dx-sans);
		font-weight: 300;
		font-variant-numeric: tabular-nums;
		font-size: 22px;
		line-height: 1.1;
	}
	.big :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	.plan {
		margin-block-start: 14px;
	}
	@media (max-width: 600px) {
		.choices {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.choice {
			min-block-size: 84px;
		}
		.k {
			display: none;
		}
	}
</style>
