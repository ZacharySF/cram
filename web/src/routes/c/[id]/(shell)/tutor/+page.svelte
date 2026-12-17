<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import Plus from '@lucide/svelte/icons/plus';
	import Check from '@lucide/svelte/icons/check';
	import GitBranch from '@lucide/svelte/icons/git-branch';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Search from '@lucide/svelte/icons/search';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import Orbit from '#lib/dx/Orbit.svelte';
	import { api } from '#lib/api/client.ts';
	import { live } from '#lib/api/events.svelte.ts';
	import type { LessonProgress } from '#lib/api/bindings.ts';
	import { newTutorSession } from '#lib/actions.ts';
	import { ago } from '#lib/format.ts';
	import { filterHome, lastSession, needsTopics, openTopic, tutorHome, type Session, type Topic } from '#lib/tutorhome.ts';
	import { ui } from '#lib/ui.svelte.ts';

	/**
	 * The Tutor page: the course's tutor sessions by topic (tutorhome.ts). Topics down the left, the open topic's
	 * sessions beside them, newest first, each with where its lesson stopped; a session opens in the dock. A filter
	 * and Continue last session on top. On phones the topics and one topic's sessions take turns (`?topic=`). While
	 * every session is a whole-course one there is no list to pick from, so the sessions fill the page alone.
	 */
	const store = $derived(live.course(page.params.id ?? ''));
	const g = $derived(store.graph.value!);

	// where each lesson stands: fetched again as chats come, go or finish a turn
	let progress = $state<LessonProgress[]>([]);
	const turns = $derived(store.chats.map((c) => `${c.id}${c.status}${c.updatedAt}`).join());
	$effect(() => {
		void turns;
		const id = store.id;
		api.lessons(id).then(
			(p) => id === store.id && (progress = p),
			() => {}
		);
	});

	let query = $state('');
	const home = $derived(tutorHome(g.units, store.chats, progress));
	const shown = $derived(filterHome(home, query));
	const last = $derived(lastSession(home));
	const topics = $derived(needsTopics(home));
	const asked = $derived(page.url.searchParams.get('topic'));
	const topic = $derived(openTopic(shown, asked));
	const showing = $derived(ui.dock.isOpen(store.id) ? ui.dock.activeChat(store.id) : null);

	let starting = $state(false);
	async function start(t: Topic) {
		starting = true;
		await newTutorSession(store, t.unit?.id ?? null);
		starting = false;
	}
	const open = (s: Session) => ui.dock.open({ courseId: store.id, chatId: s.chat.id });
</script>

{#snippet topicLink(t: Topic)}
	<li>
		<a class="topic dx-dith" href={`?topic=${encodeURIComponent(t.id)}`} data-sveltekit-noscroll aria-current={t.id === topic?.id ? 'true' : undefined}>
			<span class="name">{t.title}</span>
			<span class="num count">{t.sessions.length}</span>
		</a>
	</li>
{/snippet}

<section class="page dx-pane" class:picked={asked !== null || !topics} class:single={!topics}>
	<header class="head">
		<h1 class="dx-title">Tutor</h1>
		<label class="filter">
			<Search aria-hidden="true" />
			<input class="dx-input" type="search" placeholder="Filter" aria-label="Filter topics and sessions" bind:value={query} />
		</label>
		{#if last}
			<Button variant="primary" title={last.chat.title} onclick={() => open(last)}>{#snippet icon()}<Play />{/snippet}Continue last session</Button>
		{/if}
	</header>

	<div class="split">
		{#if topics}
			<nav class="topics" aria-label="Topics">
				{#if shown.course}<ul>{@render topicLink(shown.course)}</ul>{/if}
				{#each shown.sections as s (s.title)}
					{#if s.title}<h2 class="dx-label section">{s.title}</h2>{/if}
					<ul>
						{#each s.topics as t (t.id)}{@render topicLink(t)}{/each}
					</ul>
				{/each}
				{#if !shown.course && !shown.sections.length}<p class="dx-faint none">Nothing matches.</p>{/if}
			</nav>
		{/if}

		{#if topic}
			<section class="sessions" aria-label={topic.title}>
				<header class="topic-head">
					{#if topics}<a class="back dx-icon" href="?" aria-label="All topics" title="All topics"><ChevronLeft /></a>{/if}
					<h2>{topic.title}</h2>
					<Button variant="secondary" busy={starting} disabled={starting} onclick={() => start(topic)}>{#snippet icon()}<Plus />{/snippet}New session</Button>
				</header>
				{#if topic.sessions.length}
					<ul>
						{#each topic.sessions as s (s.chat.id)}
							<li>
								<button type="button" class="session dx-dith" aria-current={s.chat.id === showing ? 'true' : undefined} onclick={() => open(s)}>
									<span class="title">{#if s.chat.parentId}<GitBranch size={12} aria-label="Branch" />{/if}{s.chat.title}</span>
									<span class="where">
										{#if s.chat.status === 'working'}<Orbit size={14} label="Working" />
										{:else if s.chat.status === 'asking'}<span class="turn">your turn</span>
										{:else if s.done}<span class="done"><Check size={13} aria-hidden="true" />Finished</span>
										{:else if s.step}<span class="num">Step {s.step.current + 1} of {s.step.steps}</span>{/if}
									</span>
									<span class="when dx-label">{ago(s.chat.updatedAt)}</span>
								</button>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="dx-faint none">No sessions yet.</p>
				{/if}
			</section>
		{:else if !topics}
			<p class="dx-faint none">Nothing matches.</p>
		{/if}
	</div>
</section>

<style>
	.page {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		gap: 16px;
		padding: 22px 24px;
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
	}
	.head h1 {
		margin-inline-end: auto;
	}
	.filter {
		position: relative;
		inline-size: min(260px, 100%);
	}
	.filter :global(svg) {
		position: absolute;
		inset-inline-start: 10px;
		inset-block-start: 50%;
		translate: 0 -50%;
		inline-size: 14px;
		block-size: 14px;
		color: var(--dx-ink-3);
		pointer-events: none;
	}
	.filter input {
		padding-inline-start: 30px;
	}
	.split {
		display: grid;
		grid-template-columns: minmax(220px, 320px) minmax(0, 1fr);
		gap: 0;
		min-block-size: 0;
		border: 1px solid var(--dx-line);
	}
	.single .split {
		grid-template-columns: minmax(0, 1fr);
	}
	.topics,
	.sessions {
		overflow: auto;
		min-block-size: 0;
	}
	.topics {
		border-inline-end: 1px solid var(--dx-line);
		padding-block: 6px 12px;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.section {
		margin: 14px 14px 4px;
		font-size: 11px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.topic {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 7px 14px;
		color: var(--dx-ink-2);
		font-size: 13.5px;
		text-decoration: none;
	}
	.topic[aria-current='true'] {
		color: var(--dx-ink);
	}
	.topic .name {
		flex: 1;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.count {
		font-family: var(--dx-mono);
		font-size: 11px;
		color: var(--dx-ink-3);
	}
	.topic-head {
		position: sticky;
		inset-block-start: 0;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 12px 14px;
		background: var(--dx-pane);
		border-block-end: 1px solid var(--dx-line);
	}
	.topic-head h2 {
		flex: 1;
		min-inline-size: 0;
		font-size: 15px;
		font-weight: 500;
		color: var(--dx-ink);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.back {
		display: none;
	}
	.sessions li + li {
		border-block-start: 1px solid var(--dx-line);
	}
	.session {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto 76px;
		align-items: center;
		gap: 14px;
		inline-size: 100%;
		padding: 11px 14px;
		text-align: start;
		color: inherit;
		font: inherit;
		background: none;
		border: 0;
		cursor: pointer;
	}
	.session .title {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--dx-ink);
	}
	.session .title :global(svg) {
		flex: none;
		color: var(--dx-ink-3);
	}
	.where {
		display: inline-flex;
		align-items: center;
		font-size: 12.5px;
		color: var(--dx-ink-2);
	}
	.done {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		color: var(--dx-accent-ink);
	}
	.turn {
		color: var(--dx-accent-ink);
	}
	.when {
		text-align: end;
	}
	.none {
		padding: 12px 14px;
	}
	@media (max-width: 760px) {
		.page {
			padding: 16px 12px;
		}
		.filter {
			order: 3;
			inline-size: 100%;
		}
		.split {
			grid-template-columns: minmax(0, 1fr);
		}
		.topics {
			border-inline-end: 0;
		}
		/* phones: the topics, or one topic's sessions */
		.page:not(.picked) .sessions,
		.page.picked .topics {
			display: none;
		}
		.back {
			display: inline-grid;
		}
		.session {
			grid-template-columns: minmax(0, 1fr) auto;
		}
		.session .when {
			grid-column: 2;
			grid-row: 1;
		}
		.where:empty {
			display: none;
		}
		.where {
			grid-column: 1;
		}
	}
</style>
