<script lang="ts">
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Meter from '#lib/dx/Meter.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import CardEditor from '#lib/components/CardEditor.svelte';
	import Forecast from '#lib/components/insights/Forecast.svelte';
	import Activity from '#lib/components/insights/Activity.svelte';
	import { live } from '#lib/api/events.svelte.ts';
	import type { CalibrationBin, Insights, Mistake } from '#lib/api/bindings.ts';
	import { startChat } from '#lib/actions.ts';
	import { capital, date, daysUntil, pct, recallWords, shortDate } from '#lib/format.ts';

	/** The three headline numbers: recall now, the week's reviews, and whether "sure" can be trusted. */
	function tiles(v: Insights, target: number) {
		const now = v.forecast[0]?.recall ?? null;
		const sure = v.calibration.find((b) => b.confidence === 'sure');
		const right = sure && sure.total ? sure.correct / sure.total : null;
		return [
			{
				label: 'Recall now',
				figure: now === null ? '—' : pct(now),
				words: now === null ? 'Shows up after your first reviews.' : `${capital(recallWords(now))}. Your target is ${pct(target)}.`
			},
			{
				label: 'Reviews coming up this week',
				figure: String(v.dueWeek),
				words: v.dueWeek ? `About ${Math.ceil(v.dueWeek / 7)} a day.` : 'Nothing coming up. Learn something new.'
			},
			{
				label: 'Calibration',
				figure: right === null ? '—' : pct(right),
				words:
					right === null
						? 'Say how sure you are during reviews and this fills in.'
						: right >= 0.85
							? 'Right when you’re sure. Trust it.'
							: 'Right when you’re sure. A little less than it feels.'
			}
		];
	}
	const examLine = (at: number | null, label: string) => {
		if (at === null) return 'No exam date';
		const d = daysUntil(at);
		if (d < 0) return `${label} was ${shortDate(at)}`;
		return `${label} on ${shortDate(at)}, ${d === 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`}`;
	};

	/** How memory is holding, how well confidence matches reality, and what keeps going wrong. */
	const store = $derived(live.course(page.params.id ?? ''));
	const g = $derived(store.graph.value!);
	const ins = $derived(store.insights);
	$effect(() => {
		void store.id;
		void ins.load();
	});
	const agentOff = $derived(live.agent.value?.available === false);

	// what each confidence level claims, roughly
	const CLAIM = { guess: 0.33, unsure: 0.6, sure: 0.92 } as const;
	const sentence = (b: CalibrationBin) => {
		const r = b.correct / b.total;
		const p = pct(r);
		if (b.confidence === 'sure') return r >= 0.85 ? `When you’re sure, you’re right ${p} of the time. Trust it.` : `When you’re sure, you’re right ${p} of the time: a little less than it feels.`;
		if (b.confidence === 'unsure') return `When you’re unsure, you’re right ${p} of the time.`;
		return r > 0.45 ? `When you guess, you’re right ${p} of the time: you know more than you think.` : `When you guess, you’re right ${p} of the time.`;
	};
	const title = (id: string) => g.units.find((u) => u.id === id)?.title ?? 'a unit';
	let carding = $state<Mistake | null>(null);
	let asking = $state(false);
	async function ask(ms: Mistake[]) {
		asking = true;
		try {
			const lines = ms.map((m) => `- ${m.prompt} I said “${m.response}”; the answer is ${m.correct}.`);
			await startChat(store, 'guide', [...new Set(ms.map((m) => m.unitId))], `Help me understand where I went wrong:\n\n${lines.join('\n')}`);
		} catch {
			// startChat said why
		} finally {
			asking = false;
		}
	}
</script>

<section class="page dx-pane">
	<header class="head">
		<h1 class="dx-title">Insights</h1>
		<span class="dx-soft">{examLine(g.course.examAt, g.course.examLabel || 'Exam')}</span>
	</header>
	{#if ins.error && !ins.value}
		<div class="dx-error" role="alert"><span>Couldn’t load insights: {ins.error}</span><button type="button" class="dx-link" onclick={() => ins.load()}>Try again</button></div>
	{:else if !ins.value}
		<Loader kind="breathe" size={18} label="Loading insights" />
	{:else}
		{@const v = ins.value}
		{@const target = g.course.settings.targetRetention}
		{@const exam = g.course.examAt !== null && daysUntil(g.course.examAt) >= 0}
		<div class="tiles">
			{#each tiles(v, target) as t (t.label)}
				<section class="tile">
					<h2 class="dx-label">{t.label}</h2>
					<span class="dx-figure">{t.figure}</span>
					<p class="dx-soft">{t.words}</p>
				</section>
			{/each}
		</div>
		<section class="tile graph">
			<h2 class="h3">Recall to the {exam ? 'exam' : 'next 30 days'}, if you stopped reviewing today</h2>
			{#if v.forecast.length > 1}
				<Forecast points={v.forecast} {target} {exam} />
				<p class="dx-faint">Your plan brings each unit back before it drops under the target.</p>
			{:else}
				<p class="dx-hint">Shows up after your first reviews.</p>
			{/if}
		</section>
		<h2 class="dx-label more">The detail</h2>
		<div class="grid">
			<section class="block">
				<h2 class="dx-label">How sure vs how right</h2>
				{#each v.calibration.filter((b) => b.total > 0) as b (b.confidence)}
					<div class="cal">
						<p>{sentence(b)}</p>
						<div class="bar">
							<Meter value={b.correct / b.total} mark={CLAIM[b.confidence]} label={`${b.confidence}: right ${pct(b.correct / b.total)}`} />
							<span class="dx-label num">{b.total}×</span>
						</div>
					</div>
				{:else}
					<p class="dx-hint">Say how sure you are during reviews and this fills in.</p>
				{/each}
				{#if v.calibration.some((b) => b.total)}<p class="dx-hint">The tick is what that word usually means; the bar is you.</p>{/if}
			</section>

			<section class="block">
				<h2 class="dx-label">Weakest objectives</h2>
				<ul class="weak">
					{#each v.weakObjectives as o (o.unitId + o.objective)}
						<li>
							<span><Markdown text={o.objective} inline /> <span class="dx-label">· {title(o.unitId)}</span></span>
							<Meter value={o.score} label={`${o.objective}: ${pct(o.score)}`} />
						</li>
					{:else}
						<li class="dx-hint">Nothing stands out yet.</li>
					{/each}
				</ul>
			</section>

			<section class="block wide">
				<div class="row">
					<h2 class="dx-label">Mistakes, confident ones first</h2>
					<span class="grow"></span>
					{#if v.mistakes.some((m) => m.confident)}
						<Button variant="quiet" busy={asking} disabled={agentOff} onclick={() => ask(v.mistakes.filter((m) => m.confident))}>Ask the tutor about the sure ones</Button>
					{/if}
				</div>
				<ul class="mistakes">
					{#each v.mistakes as m, i (i)}
						<li class:sure={m.confident}>
							<div class="q"><Markdown text={m.prompt} /></div>
							<div class="pair">
								<div><span class="dx-label">You{m.confident ? ', sure' : ''}</span><Markdown text={m.response || '—'} /></div>
								<div><span class="dx-label">Answer</span><Markdown text={m.correct} /></div>
							</div>
							<div class="meta">
								<span class="dx-label">{title(m.unitId)} · {date(m.at)}</span>
								<span class="grow"></span>
								{#if !m.cardId}<button type="button" class="dx-link" onclick={() => (carding = m)}>Make a card</button>{/if}
								<button type="button" class="dx-link" disabled={agentOff} onclick={() => ask([m])}>Ask the tutor</button>
							</div>
						</li>
					{:else}
						<li class="dx-hint">No mistakes logged yet.</li>
					{/each}
				</ul>
			</section>

			<section class="block wide">
				<h2 class="dx-label">The last 30 days</h2>
				<Activity days={v.activity} />
			</section>
		</div>
	{/if}
</section>

{#if carding}
	{@const m = carding}
	<Sheet title="Make a card" about="From this mistake. Reword it if the question was a quiz’s." onclose={() => (carding = null)} width={760}>
		<CardEditor {store} unitId={m.unitId} front={m.prompt} back={m.correct} onsaved={() => (carding = null)} oncancel={() => (carding = null)} />
	</Sheet>
{/if}

<style>
	.page {
		position: absolute;
		inset: 0;
		overflow: auto;
		padding: 22px 24px 40px;
		display: grid;
		align-content: start;
		gap: 18px;
	}
	.head {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 6px 18px;
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--dx-gap);
	}
	.tile {
		display: grid;
		align-content: start;
		gap: 12px;
		padding: 22px 24px 24px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	.tile p {
		margin: 0;
		font-size: 14px;
	}
	.tile .dx-figure {
		font-size: 64px;
	}
	.graph {
		gap: 16px;
	}
	.h3 {
		margin: 0;
		font-size: 16px;
		font-weight: 500;
		color: var(--dx-ink);
	}
	/* the forecast grown to a headline chart */
	.graph :global(.chart .plot) {
		block-size: clamp(240px, 42vh, 460px);
	}
	.more {
		margin: 14px 0 0;
	}
	.grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: var(--dx-gap);
	}
	.block {
		display: grid;
		gap: 12px;
		align-content: start;
		padding: 16px 18px;
		border: 1px solid var(--dx-line);
		background: var(--dx-pane-solid);
	}
	.wide {
		grid-column: 1 / -1;
	}
	.cal {
		display: grid;
		gap: 6px;
		font-size: 14px;
	}
	.bar {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 5ch;
		align-items: center;
		gap: 10px;
	}
	.weak,
	.mistakes {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 10px;
	}
	.weak li {
		display: grid;
		gap: 6px;
		font-size: 14px;
	}
	.mistakes li {
		display: grid;
		gap: 8px;
		padding: 12px;
		border: 1px solid var(--dx-line);
		background: var(--dx-sunk);
	}
	.mistakes li.sure {
		border-color: color-mix(in oklch, var(--dx-a2) 40%, var(--dx-line));
	}
	.q {
		font-size: 14.5px;
	}
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
		font-size: 13.5px;
		color: var(--dx-ink-2);
	}
	.pair > div {
		display: grid;
		gap: 2px;
	}
	.row,
	.meta {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
	}
	.grow {
		flex: 1;
	}
	@media (max-width: 900px) {
		.tiles {
			grid-template-columns: 1fr;
		}
		.grid {
			grid-template-columns: 1fr;
		}
	}
	@media (max-width: 600px) {
		.page {
			padding: 16px 12px 32px;
		}
		.pair {
			grid-template-columns: 1fr;
		}
	}
</style>
