<script lang="ts">
	import BadgeCheck from '@lucide/svelte/icons/badge-check';
	import Button from '#lib/dx/Button.svelte';
	import { dissolve } from '#lib/dx/dither.ts';
	import Markdown from '#lib/components/Markdown.svelte';
	import type { CourseStore } from '#lib/api/events.svelte.ts';
	import type { Familiarity, PrimingResult } from '#lib/api/bindings.ts';
	import { LEVEL_WORD, planLine, readyLine } from '#lib/priming.ts';

	/**
	 * What a finished session found: how the units sorted (live, so a level changed on the map counts), the plan change
	 * in one line, the answers the learner was sure of and missed, and the way on to the plan.
	 */
	let { store, result, onplan, onclose }: { store: CourseStore; result: PrimingResult; onplan: () => void; onclose: () => void } = $props();

	const g = $derived(store.graph.value!);
	const scope = $derived(new Set(result.session.unitIds));
	const counts = $derived.by(() => {
		const c: Record<Familiarity, number> = { known: 0, partial: 0, new: 0 };
		let prove = 0;
		for (const u of g.units) {
			if (!scope.has(u.id)) continue;
			const proven = u.testedOut || u.masteredAt !== null;
			c[proven ? 'known' : (u.prior?.level ?? 'new')]++;
			if (!proven && u.prior?.level === 'known') prove++;
		}
		return { ...c, prove };
	});
	const proveDay = $derived.by(() => {
		const days = store.plan.value?.days ?? [];
		const at = days.findIndex((d) => d.items.some((i) => i.kind === 'proveIt' && !i.done));
		return at === 0 ? 'today' : at === 1 ? 'tomorrow' : null;
	});
	const ready = $derived(readyLine(result.readyBefore, result.readyAfter));
	const title = (id: string) => g.units.find((u) => u.id === id)?.title ?? 'A unit';
</script>

<div class="result" in:dissolve={{ duration: 240 }}>
	<ul class="counts" aria-label="How the units sorted">
		{#each ['known', 'partial', 'new'] as const as l (l)}
			<li class={l}>
				<span class="n num">{counts[l]}</span>
				<span class="dx-label">{LEVEL_WORD[l].toLowerCase()}</span>
			</li>
		{/each}
	</ul>

	<div class="plan">
		<p class="num"><strong>{planLine(result.session.planMinutesBefore, result.session.planMinutesNow, true)}.</strong>{#if ready}&nbsp;{ready}{/if}</p>
		<p class="dx-hint">Click a unit on the map to change its level. The plan follows.</p>
	</div>

	{#if counts.prove}
		<p class="prove">
			<BadgeCheck size={16} aria-hidden="true" />
			<span>
				Prove it is on your plan{proveDay ? ` for ${proveDay}` : ''}: a short quiz on the {counts.prove === 1 ? 'unit' : `${counts.prove} units`} you know. Pass it and
				{counts.prove === 1 ? 'it counts' : 'they count'} as mastered.
			</span>
		</p>
	{/if}

	{#if result.confidentMisses.length}
		<section class="misses" aria-labelledby="misses-title">
			<h3 id="misses-title">You were sure about these and they were off</h3>
			<p class="dx-hint">Worth a look now: a confident mistake fixed right away tends to stay fixed. The tutor starts here too.</p>
			<ol>
				{#each result.confidentMisses as m, i (i)}
					<li>
						<span class="dx-label">{title(m.unitId)}</span>
						<div class="prompt"><Markdown text={m.prompt} /></div>
						<dl>
							<div class="said"><dt class="dx-label">You said</dt><dd><Markdown text={m.response || 'nothing'} inline /></dd></div>
							<div class="answer"><dt class="dx-label">Answer</dt><dd><Markdown text={m.answer} inline /></dd></div>
						</dl>
						{#if m.explanation}<div class="why"><Markdown text={m.explanation} /></div>{/if}
					</li>
				{/each}
			</ol>
		</section>
	{/if}

	<div class="row">
		<Button variant="primary" onclick={onplan}>Go to my plan</Button>
		<Button variant="quiet" onclick={onclose}>Back to the map</Button>
	</div>
</div>

<style>
	.result {
		display: grid;
		gap: 18px;
	}
	.counts {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 6px;
	}
	.counts li {
		display: grid;
		gap: 2px;
		padding: 10px 12px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-sunk);
	}
	.counts .known {
		border-color: var(--dx-accent);
	}
	.counts .partial {
		border-color: var(--dx-a3);
	}
	.n {
		font: 300 30px / 1 var(--dx-sans);
		font-variant-numeric: tabular-nums;
	}
	.known .n {
		color: var(--dx-accent-ink);
	}
	.partial .n {
		color: var(--dx-a3);
	}
	.plan {
		display: grid;
		gap: 4px;
		font-size: 15px;
	}
	.plan strong {
		font-weight: 600;
	}
	.prove {
		display: flex;
		gap: 10px;
		align-items: flex-start;
		padding: 10px 12px;
		border: 1px dashed var(--dx-accent);
		font-size: 13.5px;
		color: var(--dx-ink-2);
	}
	.prove :global(svg) {
		flex: none;
		margin-block-start: 2px;
		color: var(--dx-accent-ink);
	}
	.misses {
		display: grid;
		gap: 8px;
	}
	h3 {
		font-size: 15px;
		font-weight: 600;
	}
	ol {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}
	ol li {
		display: grid;
		gap: 8px;
		padding: 12px;
		border: 1px solid var(--dx-line-2);
		background: var(--dx-pane-solid);
	}
	.prompt {
		font-size: 14.5px;
	}
	dl {
		margin: 0;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	dl div {
		display: grid;
		gap: 2px;
	}
	dd {
		margin: 0;
		font-size: 14px;
	}
	.said dd {
		color: var(--dx-ink-3);
		text-decoration: line-through;
		text-decoration-color: var(--dx-line-3);
	}
	.answer dd {
		color: var(--dx-accent-ink);
	}
	.why {
		font-size: 13.5px;
		color: var(--dx-ink-2);
		padding-block-start: 8px;
		border-block-start: 1px solid var(--dx-line);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
</style>
