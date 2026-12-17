<script lang="ts">
	import { goto } from '$app/navigation';
	import Check from '@lucide/svelte/icons/check';
	import Button from '#lib/dx/Button.svelte';
	import { api } from '#lib/api/client.ts';
	import { live, message, type CourseStore } from '#lib/api/events.svelte.ts';
	import type { LevelAction, UnitLevel } from '#lib/api/bindings.ts';
	import { needs, STEPS } from '#lib/levels.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * A unit's level as five rising steps (docs/levels.md): the steps cleared are dotted, the one it stands on is lit
	 * with "you" over it, and one line says what the next step still needs. Fix opens a quiz of the twins ready now;
	 * Quiz me writes a short quiz at the next step; Move up anyway and Stay here always work. `compact` is the quiz
	 * results' size, with the unit's title over it.
	 */
	let { store, unitId, compact = false, title }: { store: CourseStore; unitId: string; compact?: boolean; title?: string } = $props();

	$effect(() => store.levels.ensure());
	const l = $derived(store.levels.value?.find((x) => x.unitId === unitId));
	const n = $derived(l ? needs(l) : null);
	const agentOff = $derived(live.agent.value?.available === false);
	let busy = $state<'fix' | 'quiz' | LevelAction | null>(null);

	const RULE = 'Moves up when 3 of your last 4 first tries are right, one of them from memory, and each miss has a fresh twin answered right.';
	const line = $derived.by(() => {
		if (!l || !n) return '';
		if (n.top) return 'Top step';
		if (n.ready) return `Ready for Level ${l.level + 1}`;
		// what is still needed, nothing about what is done
		const parts: string[] = [];
		if (n.rights) parts.push(`${n.rights} more right${n.memory ? `, ${n.rights === 1 ? 'it' : '1 of them'} from memory` : ''}`);
		else if (n.memory) parts.push('1 more right from memory');
		if (n.fix) parts.push(`fix ${n.fix} ${n.fix === 1 ? 'miss' : 'misses'}`);
		const waits = [n.making && `${n.making} ${n.making === 1 ? 'twin' : 'twins'} being made`, n.later && `${n.later} tomorrow`].filter(Boolean);
		return `To Level ${l.level + 1}: ${parts.join(', ')}${waits.length ? ` (${waits.join(', ')})` : ''}`;
	});

	async function open(what: 'fix' | 'quiz') {
		busy = what;
		try {
			const q = what === 'fix' ? await api.fixLevel(unitId) : await api.quizAtLevel(unitId);
			store.upsertQuiz(q);
			await goto(`/c/${store.id}/quiz/${q.id}`);
		} catch (e) {
			ui.say(`Couldn’t ${what === 'fix' ? 'open the fixes' : 'start the quiz'}: ${message(e)}`);
		} finally {
			busy = null;
		}
	}

	async function act(action: LevelAction) {
		busy = action;
		try {
			const next: UnitLevel = await api.moveLevel(unitId, { action });
			const list = store.levels.value;
			if (list) {
				const i = list.findIndex((x) => x.unitId === unitId);
				if (i >= 0) list[i] = next;
			}
		} catch (e) {
			ui.say(`Couldn’t change the level: ${message(e)}`);
		} finally {
			busy = null;
		}
	}
</script>

{#if l && n}
	<section class="ladder" class:compact aria-label={`Level ${l.level} of 5`}>
		{#if title}<p class="unit">{title}</p>{/if}
		<div class="stairs" title={RULE}>
			{#each STEPS as name, i (name)}
				{@const step = i + 1}
				<div class="stair" class:past={step < l.level} class:cur={step === l.level} style:block-size="{18 + step * (compact ? 12 : 20)}px">
					{#if step === l.level}<span class="you">you</span>{/if}
					<span class="nm">{step}{compact ? '' : ` ${name}`}</span>
				</div>
			{/each}
		</div>
		<div class="say">
			<p class="where"><strong>{l.level ? `Level ${l.level} · ${STEPS[l.level - 1]}` : 'Level 0'}</strong></p>
			<p class="need" title={RULE}>{line}</p>
		</div>
		<div class="acts">
			{#if l.fixable}
				<Button variant="primary" busy={busy === 'fix'} onclick={() => open('fix')}>Fix ({l.fixable})</Button>
			{/if}
			{#if !compact}
				<Button busy={busy === 'quiz'} disabled={agentOff} title={agentOff ? 'The agents are off' : `Five questions at Level ${Math.min(5, l.level + 1)}`} onclick={() => open('quiz')}>Quiz me</Button>
			{/if}
			{#if !n.top}
				<Button variant="quiet" busy={busy === 'up'} onclick={() => act('up')}>Move up anyway</Button>
			{/if}
			<Button variant="quiet" busy={busy === 'stay' || busy === 'release'} aria-pressed={l.held} title={l.held ? 'CRAM won’t move it up by itself; press to let it' : 'Keep it on this step until you move it up'} onclick={() => act(l.held ? 'release' : 'stay')}>
				{#snippet icon()}{#if l.held}<Check />{/if}{/snippet}
				Stay here
			</Button>
		</div>
	</section>
{/if}

<style>
	.ladder {
		display: grid;
		grid-template-columns: minmax(260px, 420px) minmax(0, 1fr);
		grid-template-areas: 'stairs say' 'stairs acts';
		align-items: end;
		gap: 10px 28px;
		padding-block: 16px 18px;
		border-block-end: 1px solid var(--dx-line);
	}
	.compact {
		grid-template-columns: minmax(180px, 260px) minmax(0, 1fr);
		grid-template-areas: 'unit unit' 'stairs say' 'stairs acts';
		gap: 8px 20px;
		padding: 14px 16px;
		border: 1px solid var(--dx-line);
	}
	.unit {
		grid-area: unit;
		margin: 0;
		font-size: 14px;
		font-weight: 600;
	}
	.stairs {
		grid-area: stairs;
		display: flex;
		align-items: end;
		gap: 3px;
		padding-block-start: 20px;
	}
	.stair {
		position: relative;
		flex: 1;
		display: flex;
		align-items: end;
		padding: 4px 6px;
		border: 1px solid var(--dx-line-3);
		border-radius: 4px 4px 0 0;
		transition: block-size 0.3s var(--dx-ease, ease);
	}
	.stair.past {
		background: radial-gradient(color-mix(in oklch, var(--dx-accent) 70%, transparent) 0.9px, transparent 1.2px) 0 0 / 3px 3px;
	}
	.stair.cur {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 18%, transparent);
	}
	.you {
		position: absolute;
		inset-block-start: -20px;
		inset-inline-start: 6px;
		font: 11px var(--dx-mono);
		color: var(--dx-accent);
	}
	.nm {
		font: 11px var(--dx-mono);
		color: var(--dx-ink-3);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.cur .nm,
	.past .nm {
		color: var(--dx-ink);
	}
	.say {
		grid-area: say;
		display: grid;
		gap: 2px;
	}
	.say p {
		margin: 0;
	}
	.where {
		font-family: var(--dx-mono);
		font-size: 13px;
	}
	.need {
		font-size: 13px;
		color: var(--dx-ink-3);
	}
	.acts {
		grid-area: acts;
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	@container (max-width: 720px) {
		.ladder {
			grid-template-columns: minmax(0, 1fr);
			grid-template-areas: 'unit' 'stairs' 'say' 'acts';
		}
	}
</style>
