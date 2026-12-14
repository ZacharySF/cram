<script lang="ts">
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { goto } from '$app/navigation';
	import Button from '#lib/dx/Button.svelte';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { api } from '#lib/api/client.ts';
	import { live, message } from '#lib/api/events.svelte.ts';
	import type { Course } from '#lib/api/bindings.ts';
	import { learnWithTutor, newQuiz, resumeStep, reviewUnits, withResumeSources } from '#lib/actions.ts';
	import { lastSeen } from '#lib/last.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { promptChips, routeAsk, type Chip } from './ask.ts';

	/**
	 * Home's ask block: "What are we studying today?", one big field and chips under it. What is typed goes where it
	 * names (ask.ts): a course opens, a unit is learnt with the tutor, anything else becomes a quick cram on it (the same
	 * `POST /api/quick` as the Quick cram sheet, without material). The chips come from the learner's courses: Continue
	 * the last unfinished thing (what Begin's Continue does, in whichever course), review the course with the most due,
	 * a quiz on the weakest unit, and a plan for the week before the nearest exam.
	 */
	let { courses }: { courses: Course[] } = $props();

	// each course's store with what Continue reads, made here and not in a derived that reads it: state a derived
	// creates is not tracked by that derived, so it would never see the course or its quiz load
	const stores = $derived(new Map(courses.map((c) => [c.id, withResumeSources(live.course(c.id))])));

	const resume = $derived.by(() => {
		const seen = courses
			.map((c) => ({ c, at: lastSeen.of(c.id)?.at ?? 0 }))
			.filter((x) => x.at > 0)
			.sort((a, b) => b.at - a.at);
		for (const { c } of seen) {
			const store = stores.get(c.id);
			const step = store ? resumeStep(store) : null;
			if (step) return { courseId: c.id, step };
		}
		return null;
	});

	const chips = $derived(
		promptChips({
			courses: courses.map((c) => {
				const g = stores.get(c.id)?.graph.value;
				return { id: c.id, title: c.title, quick: !!c.quick, examAt: c.examAt, examLabel: c.examLabel, units: g?.units ?? [], states: g?.states ?? null };
			}),
			resume: resume ? { courseId: resume.courseId, label: resume.step.label } : null,
			now: Date.now()
		})
	);

	let text = $state('');
	let busy = $state(false);
	let field = $state<HTMLInputElement>();

	async function graphOf(courseId: string) {
		const store = live.course(courseId);
		if (!store.graph.value) await store.graph.load();
		return store;
	}

	async function ask() {
		if (busy) return;
		const route = routeAsk(
			text,
			courses.map((c) => ({ id: c.id, title: c.title, subject: c.subject, units: stores.get(c.id)?.graph.value?.units ?? [] }))
		);
		if (!route) return field?.focus();
		busy = true;
		try {
			if (route.kind === 'course') {
				const quick = courses.find((c) => c.id === route.courseId)?.quick;
				await goto(quick ? `/c/${route.courseId}?dock=1` : `/c/${route.courseId}`);
			} else if (route.kind === 'unit') {
				await learnWithTutor(await graphOf(route.courseId), route.unitId);
			} else {
				const q = await api.createQuick({ topic: route.topic, links: [] }, []);
				void live.courses.load();
				live.course(q.course.id).upsertChat(q.chat);
				if (live.agent.value?.available === false) ui.say('Made. omp is off, so the tutor starts on it once omp runs; you can add cards by hand meanwhile.');
				ui.dock.open({ courseId: q.course.id, chatId: q.chat.id, focus: true });
			}
			text = '';
		} catch (e) {
			ui.say(`Couldn’t start that: ${message(e)}`);
		} finally {
			busy = false;
		}
	}

	async function pick(chip: Chip) {
		if (chip.kind === 'review') return reviewUnits(chip.courseId);
		if (chip.kind === 'plan') return void goto(`/c/${chip.courseId}/plan`);
		if (chip.kind === 'continue') {
			const step = resume?.step;
			await goto(`/c/${chip.courseId}`);
			return step?.run();
		}
		const store = await graphOf(chip.courseId);
		await goto(`/c/${chip.courseId}`);
		newQuiz(store, 'practice', [chip.unitId]);
	}
</script>

<section class="ask" aria-labelledby="ask-title">
	<h2 id="ask-title" class="question">What are we studying today?</h2>
	<form
		class="field"
		onsubmit={(e) => {
			e.preventDefault();
			void ask();
		}}
	>
		<DitherFill ramp="center" from={-0.2} to={0.4} cell={3} colors={ink.sweep} opacity={0.4} />
		<span class="in">
			<Sparkles aria-hidden="true" />
			<input
				bind:this={field}
				bind:value={text}
				class="text"
				placeholder="Ask the tutor, or pick a course…"
				aria-label="What to study: a course, a unit, or any topic for a quick cram"
				autocomplete="off"
				enterkeyhint="go"
				disabled={busy}
			/>
			<Button variant="primary" type="submit" busy={busy} disabled={!text.trim()}>
				{#snippet icon()}<ArrowUp />{/snippet}
				Ask
			</Button>
		</span>
	</form>
	{#if chips.length}
		<div class="prompts">
			{#each chips as c (c.kind)}
				<button type="button" class="dx-chip prompt" onclick={() => pick(c)}><span class="dx-dot" aria-hidden="true"></span>{c.label}</button>
			{/each}
		</div>
	{/if}
</section>

<style>
	.ask {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding-block: 7vh 2vh;
	}
	.question {
		margin: 0;
		font-family: var(--dx-sans);
		font-size: 40px;
		font-weight: 500;
		line-height: 1.15;
		letter-spacing: -0.01em;
		text-align: center;
		text-wrap: balance;
		color: var(--dx-ink);
	}
	/* one big pill with the centre dither behind the words */
	.field {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		inline-size: min(720px, 100%);
		block-size: 60px;
		margin: 32px 0 0;
		border: 1px solid var(--dx-line-2);
		border-radius: 999px;
		background: var(--dx-sunk);
		transition: border-color 160ms var(--dx-ease);
	}
	.field:focus-within {
		border-color: var(--dx-line-3);
	}
	.in {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 12px;
		block-size: 100%;
		padding: 0 12px 0 24px;
		color: var(--dx-ink-3);
	}
	.in > :global(svg) {
		inline-size: 18px;
		block-size: 18px;
		flex: none;
	}
	.text {
		flex: 1;
		min-inline-size: 0;
		block-size: 100%;
		padding: 0;
		border: 0;
		outline: 0;
		background: none;
		color: var(--dx-ink);
		font: inherit;
		font-size: 16px;
	}
	.text::placeholder {
		color: var(--dx-ink-3);
	}
	.prompts {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
		max-inline-size: 760px;
		margin-block-start: 18px;
	}
	.prompt {
		min-block-size: 30px;
		padding: 0 14px;
		font-size: 12.5px;
		max-inline-size: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	@media (max-width: 760px) {
		.ask {
			padding-block: 2vh 0;
		}
		.question {
			font-size: 28px;
		}
		.field {
			block-size: 52px;
			margin-block-start: 20px;
		}
		.in {
			padding-inline-start: 18px;
		}
	}
</style>
