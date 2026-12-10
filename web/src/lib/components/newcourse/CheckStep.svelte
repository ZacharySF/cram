<script lang="ts">
	import { countdown, fromInputs, minutes } from '#lib/format.ts';
	import PrivacyChoice from '#lib/components/account/PrivacyChoice.svelte';
	import { live } from '#lib/api/events.svelte.ts';
	import EffortSlider from '#lib/components/EffortSlider.svelte';
	import { MIX, type Draft } from './draft.svelte.ts';

	/**
	 * Step 6: everything at a glance before Build, each line a way back to its question, who can see the course, and
	 * the notes omp gets (what was said, the kept topics and worries) with room for anything else.
	 */
	let { draft, goto }: { draft: Draft; goto: (step: number) => void } = $props();

	const exam = $derived(draft.examOn ? `${draft.examLabel.trim() || 'Exam'} · ${countdown(fromInputs(draft.examDay, draft.examTime)).words}` : 'No exam, just keep it fresh');
	const material = $derived.by(() => {
		const files = draft.files.filter((f) => !f.error).length;
		const links = draft.links.length;
		const part = (n: number, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : '');
		return [part(files, 'file', 'files'), part(links, 'link', 'links')].filter(Boolean).join(' and ') || 'Nothing yet';
	});
	const videos = $derived(draft.videos === 'off' ? 'Off' : draft.videos === 'short' ? 'Short ones from YouTube' : 'From YouTube, any length');
	const mix = $derived(MIX.filter((m) => draft.kinds.includes(m.kind)).map((m) => m.label).join(', '));
	const daily = $derived(draft.week ? `By weekday, ${minutes(draft.dailyMinutes.reduce((a, b) => a + b, 0))} a week` : minutes(draft.minutes));
</script>

<section class="sum dx-pane">
	<div class="head">
		<h2 class="code">{draft.title.trim() || 'New course'}</h2>
		{#if draft.subject.trim()}<p class="dx-soft">{draft.subject.trim()}</p>{/if}
	</div>
	<dl>
		<div><dt class="dx-faint">Exam</dt><dd><button type="button" class="dx-link" onclick={() => goto(3)}>{exam}</button></dd></div>
		<div><dt class="dx-faint">Material</dt><dd><button type="button" class="dx-link" onclick={() => goto(2)}>{material}</button></dd></div>
		<div><dt class="dx-faint">Videos</dt><dd><button type="button" class="dx-link" onclick={() => goto(4)}>{videos}</button></dd></div>
		<div><dt class="dx-faint">Each day</dt><dd><button type="button" class="dx-link" onclick={() => goto(4)}>{daily}</button></dd></div>
		<div><dt class="dx-faint">Quiz mix</dt><dd><button type="button" class="dx-link" onclick={() => goto(4)}>{mix}</button></dd></div>
	</dl>
	<div class="who"><PrivacyChoice bind:value={draft.visibility} /></div>
</section>

{#if draft.heardNotes}
	<details class="notes">
		<summary class="dx-label">What omp gets from what you told it</summary>
		<p class="dx-soft">{draft.heardNotes}</p>
	</details>
{/if}

<label class="dx-field">
	<span class="dx-label">Anything else omp should know <span class="dx-faint">(optional)</span></span>
	<textarea class="dx-textarea" bind:value={draft.extra} rows="2" placeholder="Only chapters 12–16 are on the final. Lagrange multipliers always show up."></textarea>
</label>

<EffortSlider bind:value={draft.effort} model="" agent={live.agent.value} />

<style>
	.sum {
		display: grid;
		gap: 14px;
		padding: 20px 22px;
	}
	.head {
		display: grid;
		gap: 2px;
	}
	.code {
		margin: 0;
		font: 300 38px / 1.05 var(--dx-sans);
		letter-spacing: -0.02em;
		overflow-wrap: anywhere;
	}
	.head p {
		margin: 0;
		font-size: 15px;
	}
	dl {
		margin: 0;
		display: grid;
	}
	dl > div {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 12px;
		padding: 10px 0;
		border-block-start: 1px solid var(--dx-line);
		font-size: 14px;
	}
	dd {
		margin: 0;
		text-align: end;
	}
	dd .dx-link {
		font-size: 14px;
		color: var(--dx-ink);
		text-align: end;
	}
	.notes summary {
		cursor: pointer;
	}
	.notes p {
		margin: 8px 0 0;
		font-size: 13.5px;
		line-height: 1.5;
		white-space: pre-line;
	}
	.who {
		padding-block-start: 14px;
		border-block-start: 1px solid var(--dx-line);
	}
</style>
