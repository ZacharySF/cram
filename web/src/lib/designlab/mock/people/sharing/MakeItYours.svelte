<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import { ECEN_UNITS, PREVIEW } from './data.ts';
	import PkPreviewCard from './PkPreviewCard.svelte';
	import PkSegment from './PkSegment.svelte';

	/**
	 * q18 A: the preview card from Priya (her note), then “Make it yours” before anything is added: a 30-second sort of
	 * what you already know (one unit at a time, three big answers), your exam date and minutes a day, then Add.
	 */
	const AT = 2;
	const unit = ECEN_UNITS[AT];
	const CHOICES = [
		{ key: '1', word: 'I know this', hint: 'Skip ahead, check later' },
		{ key: '2', word: 'Sort of', hint: 'A quick refresher' },
		{ key: '3', word: 'New to me', hint: 'Teach it from the start' }
	];
	const MINUTES = ['15', '30', '45', '60'].map((m) => ({ value: m, label: `${m} min` }));
</script>

<PkFrame>
	<div class="page">
		<header class="bar"><span class="pk-word">cram<span class="bang">!</span></span></header>
		<div class="steps">
			<section class="step done">
				<span class="pk-label n">1 · What Priya sent</span>
				<PkPreviewCard>
					{#snippet actions()}
						<PkButton variant="quiet">Not now</PkButton>
						<PkButton variant="primary" state="pressed" icon={ArrowRight}>Make it yours</PkButton>
					{/snippet}
				</PkPreviewCard>
			</section>

			<span class="arrow"><ArrowRight /></span>

			<section class="step">
				<span class="pk-label n">2 · Make it yours</span>
				<div class="pane pk-pane">
					<div class="head">
						<h2 class="pk-title">Make it yours</h2>
						<p class="pk-soft">About 30 seconds, so it starts where you are, not where Priya is.</p>
					</div>

					<div class="sort">
						<div class="progress">
							<span class="pk-label">What do you already know?</span>
							<span class="dots">
								{#each ECEN_UNITS as u, i (u.id)}<i class:past={i < AT} class:now={i === AT}></i>{/each}
							</span>
							<span class="pk-faint count">{AT + 1} of {ECEN_UNITS.length}</span>
						</div>
						<div class="unit pk-sunk">
							<span class="pk-faint">{unit.module}</span>
							<h3 class="pk-h2">{unit.title}</h3>
						</div>
						<div class="choices">
							{#each CHOICES as c (c.key)}
								<span class="choice" class:hover={c.key === '2'}>
									<span class="pk-kbd">{c.key}</span>
									<span class="word">{c.word}</span>
									<span class="pk-faint">{c.hint}</span>
								</span>
							{/each}
						</div>
					</div>

					<div class="two">
						<div class="field">
							<span class="pk-label">Your exam</span>
							<span class="pk-input filled"><CalendarDays />{PREVIEW.exam}</span>
							<span class="pk-faint hint">Priya’s date. Change it if yours is different.</span>
						</div>
						<div class="field">
							<span class="pk-label">Minutes a day</span>
							<PkSegment options={MINUTES} value="30" />
						</div>
					</div>

					<footer>
						<PkButton variant="quiet">Skip, add as it is</PkButton>
						<PkButton variant="primary" size="lg">Add {PREVIEW.code}</PkButton>
					</footer>
				</div>
			</section>
		</div>
	</div>
</PkFrame>

<style>
	.page {
		block-size: 100%;
		display: grid;
		grid-template-rows: 64px minmax(0, 1fr);
		padding: 0 48px;
	}
	.bar {
		display: flex;
		align-items: center;
	}
	.steps {
		display: grid;
		grid-template-columns: 500px 40px 1fr;
		align-items: start;
		gap: 24px;
		padding-block-start: 28px;
	}
	.step {
		display: grid;
		gap: 12px;
	}
	.step.done {
		opacity: 0.62;
		padding-block-start: 80px;
	}
	.n {
		padding-inline-start: 4px;
	}
	.arrow {
		display: grid;
		place-items: center;
		padding-block-start: 320px;
		color: var(--dx-ink-3);
	}
	.arrow :global(svg) {
		inline-size: 28px;
		block-size: 28px;
	}
	.pane {
		display: grid;
		gap: 28px;
		padding: 32px 36px 28px;
		background: var(--dx-pane-solid, var(--dx-pane));
	}
	.head {
		display: grid;
		gap: 6px;
	}
	.head p {
		margin: 0;
		font-size: 16px;
	}
	.sort {
		display: grid;
		gap: 14px;
	}
	.progress {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.dots {
		display: flex;
		gap: 5px;
		flex: 1;
	}
	.dots i {
		flex: 1;
		block-size: 4px;
		border-radius: 999px;
		background: var(--dx-line-2);
	}
	.dots i.past {
		background: var(--dx-accent);
	}
	.dots i.now {
		background: var(--dx-ink);
	}
	.count {
		font-size: 13px;
	}
	.unit {
		display: grid;
		gap: 4px;
		padding: 22px 24px;
		border-radius: 14px;
	}
	.unit h3 {
		font-size: 26px;
	}
	.choices {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 10px;
	}
	.choice {
		display: grid;
		justify-items: start;
		gap: 6px;
		padding: 16px 18px;
		border: 1px solid var(--dx-line-2);
		border-radius: 16px;
		background: var(--dx-sunk);
	}
	.choice.hover {
		border-color: var(--dx-accent);
		background: color-mix(in oklch, var(--dx-accent) 12%, var(--dx-sunk));
	}
	.word {
		font: 600 18px / 1.2 var(--pk-ui);
	}
	.choice .pk-faint {
		font-size: 13px;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 20px;
		padding-block-start: 22px;
		border-block-start: 1px solid var(--dx-line);
	}
	.field {
		display: grid;
		gap: 8px;
		align-content: start;
		justify-items: start;
	}
	.field .pk-input {
		inline-size: 100%;
		min-block-size: 38px;
	}
	.hint {
		font-size: 12.5px;
	}
	footer {
		display: flex;
		justify-content: flex-end;
		align-items: center;
		gap: 10px;
	}
</style>
