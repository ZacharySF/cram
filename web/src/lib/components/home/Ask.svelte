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
	import { learnWithTutor } from '#lib/actions.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { routeAsk } from './ask.ts';

	/**
	 * Home's ask block: "What are we studying today?" and one big field. What is typed goes where it names (ask.ts): a
	 * course opens, a unit is learnt with the tutor, anything else becomes a quick cram on it (the same `POST /api/quick`
	 * as the Quick cram sheet, without material).
	 */
	let { courses }: { courses: Course[] } = $props();

	// each course's store, for the unit titles the field matches against (Home's course panes load their graphs)
	const stores = $derived(new Map(courses.map((c) => [c.id, live.course(c.id)])));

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
				if (live.agent.value?.available === false) ui.say('Made. The agents are off, so the tutor starts on it once they’re on; you can add cards by hand meanwhile.');
				ui.dock.open({ courseId: q.course.id, chatId: q.chat.id, focus: true });
			}
			text = '';
		} catch (e) {
			ui.say(`Couldn’t start that: ${message(e)}`);
		} finally {
			busy = false;
		}
	}
</script>

<section class="ask" aria-labelledby="ask-title">
	<h2 id="ask-title" class="question">What are we studying today?</h2>
	<form
		class="field dx-frost"
		onsubmit={(e) => {
			e.preventDefault();
			void ask();
		}}
	>
		<span class="grain" aria-hidden="true"><DitherFill ramp="flat" from={0.2} to={0.2} cell={3} colors={ink.sweep} opacity={0.55} /></span>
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
			<span class="go">
				<Button variant="primary" type="submit" busy={busy} disabled={!text.trim()}>
					{#snippet icon()}<ArrowUp />{/snippet}
					Ask
				</Button>
			</span>
		</span>
	</form>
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
	/* one big box, square like the panes and the chat composer, with the field's grain across almost all of it */
	.field {
		--inset: 7px;
		position: relative;
		isolation: isolate;
		overflow: hidden;
		inline-size: min(720px, 100%);
		block-size: 60px;
		margin: 32px 0 0;
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		transition: border-color 160ms var(--dx-ease);
	}
	/* the grain fades out only at the box's ends */
	.grain {
		position: absolute;
		inset: 0 3%;
		z-index: -1;
		mask-image: linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent);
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
		/* the Ask key sits as far from the field's border on the right as on top and bottom */
		padding: var(--inset) var(--inset) var(--inset) 24px;
		color: var(--dx-ink-3);
	}
	.go {
		display: flex;
		align-self: stretch;
		flex: none;
	}
	.go :global(button) {
		block-size: 100%;
		/* a touch tighter than the box's corner, as keys sit inside it */
		border-radius: var(--dx-r-sm);
		padding-inline: 20px 22px;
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
