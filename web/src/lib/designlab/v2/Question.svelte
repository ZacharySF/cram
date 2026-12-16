<script lang="ts">
	import Toggle from '#lib/dx/Toggle.svelte';
	import type { LabAnswer } from '../../api/bindings.ts';
	import { optionComment } from './answers.ts';
	import OptionCard from './OptionCard.svelte';
	import type { LabOption, LabQuestion, LabSection } from './types.ts';

	/**
	 * One decision, about a window tall: what to pick, the option cards (each with its pins and comment), a note, and
	 * "None of these, show me more".
	 */
	let {
		key,
		section,
		question,
		index,
		answer,
		current,
		onpick,
		onnote,
		onmore,
		oncloser,
		oncomment
	}: {
		key: string;
		section: LabSection;
		question: LabQuestion;
		index: number;
		answer: LabAnswer | undefined;
		current: boolean;
		onpick: (optionId: string) => void;
		onnote: (note: string) => void;
		onmore: (more: boolean) => void;
		oncloser: (option: LabOption) => void;
		oncomment: (optionId: string, text: string) => void;
	} = $props();

	const layout = $derived(question.layout ?? 'grid');
	const picked = $derived(answer?.picked ?? []);
	const frameHeight = $derived(layout === 'full' ? 'calc(100dvh - 330px)' : layout === 'wide' ? '460px' : '300px');
</script>

<section class="q" class:current id={key} data-key={key} aria-labelledby={`${key}-title`}>
	<header>
		<p class="dx-label">{section.title} · {index + 1} of {section.questions.length}</p>
		<h2 id={`${key}-title`}>{question.title}</h2>
		<p class="ask">
			{question.ask}
			{#if question.multi}<span class="multi dx-mono">Pick several to mix them</span>{/if}
		</p>
	</header>
	<div class="options {layout}" class:more={answer?.more}>
		{#each question.options as option (option.id)}
			<OptionCard
				{key}
				{option}
				{question}
				{frameHeight}
				picked={picked.includes(option.id)}
				dim={(picked.length > 0 && !picked.includes(option.id)) || !!answer?.more}
				comment={optionComment(answer, option.id)}
				onpick={() => onpick(option.id)}
				oncloser={() => oncloser(option)}
				oncomment={(text) => oncomment(option.id, text)}
			/>
		{/each}
	</div>
	<footer>
		<input
			class="note"
			type="text"
			placeholder="Anything to add about this question?"
			aria-label={`Anything to add about ${question.title}?`}
			value={answer?.note ?? ''}
			oninput={(e) => onnote(e.currentTarget.value)}
		/>
		<Toggle label="None of these, show me more" checked={answer?.more ?? false} onchange={onmore} />
	</footer>
</section>

<style>
	.q {
		display: flex;
		flex-direction: column;
		gap: 20px;
		min-block-size: calc(100dvh - 140px);
		padding-block: 40px 56px;
		border-block-start: 1px solid var(--dx-line);
		scroll-margin-block-start: 96px;
	}
	header {
		display: grid;
		gap: 6px;
	}
	h2 {
		font-size: 24px;
		font-weight: 600;
		line-height: 1.2;
	}
	.current h2::before {
		content: '';
		display: inline-block;
		inline-size: 8px;
		block-size: 8px;
		margin-inline-end: 10px;
		vertical-align: middle;
		background: var(--dx-accent-ink);
	}
	.ask {
		color: var(--dx-ink-2);
		font-size: 15px;
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 10px;
	}
	.multi {
		color: var(--dx-accent-ink);
		font-size: 12px;
	}
	.options {
		display: grid;
		gap: 20px;
	}
	.options.grid {
		grid-template-columns: repeat(auto-fit, minmax(380px, 1fr));
	}
	footer {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px 24px;
	}
	.note {
		flex: 1 1 320px;
		min-block-size: var(--dx-tap);
		padding: 0 12px;
		font: inherit;
		color: var(--dx-ink);
		background: var(--dx-sunk);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
	}
	.note::placeholder {
		color: var(--dx-ink-3);
	}
	.note:focus {
		outline: none;
		border-color: var(--dx-accent-ink);
	}
</style>
