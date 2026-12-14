<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Button from '#lib/dx/Button.svelte';
	import Loader from '#lib/dx/Loader.svelte';
	import Logo from '#lib/dx/Logo.svelte';
	import Select from '#lib/dx/Select.svelte';
	import { live } from '#lib/api/events.svelte.ts';
	import Invite from '#lib/components/together/Invite.svelte';
	import JoinRoom from '#lib/components/together/JoinRoom.svelte';
	import QuizDuel from '#lib/components/together/QuizDuel.svelte';
	import RoomBar from '#lib/components/together/RoomBar.svelte';
	import RoomChat from '#lib/components/together/RoomChat.svelte';
	import StartRoom from '#lib/components/together/StartRoom.svelte';
	import { together } from '#lib/components/together/room.svelte.ts';

	/**
	 * Studying together, directly between your CRAM and a friend's (same Wi-Fi or Tailscale; no server in between).
	 * Outside a room: start one on a course, or join a friend's from their invite (`?join` puts the cursor there,
	 * `?duel=<course>` comes from a course's quizzes). In a room: the room bar, the quiz duel, the invite (host),
	 * Review together on one of your own courses, and the chat.
	 */
	$effect(() => together.ensure());
	$effect(() => live.courses.ensure());
	const courses = $derived(live.courses.value ?? []);
	const joinFirst = $derived(page.url.searchParams.has('join'));
	const duelCourse = $derived(page.url.searchParams.get('duel') ?? '');
	const room = $derived(together.room);

	let hostCourse = $state('');
	$effect(() => {
		if (!hostCourse && courses.length) hostCourse = courses.find((c) => c.id === duelCourse)?.id ?? courses[0].id;
	});

	// Review together: on one of your own courses, the one with the room's name when you have it
	let mine = $state('');
	$effect(() => {
		if (!mine && room && courses.length) mine = (courses.find((c) => c.id === room.courseId) ?? courses.find((c) => c.title === room.courseTitle) ?? courses[0]).id;
	});
	const duelOn = $derived(!!room?.duel && !room.duel.finished);
</script>

<svelte:head><title>Study together · CRAM</title></svelte:head>

<main class="together">
	<header class="top">
		<a class="mark" href="/" aria-label="CRAM, all courses"><Logo size={26} /></a>
		<span class="grow"></span>
		<a class="back dx-dith" href="/"><ArrowLeft aria-hidden="true" />Courses</a>
	</header>

	{#if !together.state}
		{#if together.error}
			<p class="dx-error" role="alert">Couldn’t read the room: {together.error}</p>
		{:else}
			<Loader kind="breathe" size={18} label="Looking for your room" />
		{/if}
	{:else if !room}
		<div class="intro">
			<h1 class="dx-title">Study together</h1>
			<p class="dx-soft">
				A room between your CRAM and a friend’s, on the same Wi-Fi or both on Tailscale. Nothing goes through a server: one timer for both of you, each other’s progress, a chat strip, and quiz duels. You each review your own cards.
			</p>
		</div>
		<div class="cols">
			<section class="dx-pane box">
				<h2 class="dx-label">Start a room</h2>
				{#if courses.length}
					<Select label="Course" options={courses.map((c) => ({ value: c.id, label: c.title }))} bind:value={hostCourse} />
					{#if hostCourse}{#key hostCourse}<StartRoom courseId={hostCourse} />{/key}{/if}
				{:else}
					<p class="dx-soft">Make a course first: the room is about one of yours.</p>
				{/if}
			</section>
			<section class="dx-pane box">
				<h2 class="dx-label">Join a friend</h2>
				<JoinRoom autofocus={joinFirst} />
			</section>
		</div>
	{:else}
		<RoomBar mode={duelOn ? 'Quiz duel' : 'Together'} duelLink={false} />
		<div class="room">
			{#if !room.ended}<QuizDuel courseId={duelCourse} />{/if}
			<aside class="side">
				{#if together.host && together.state.invite && !room.ended}
					<section class="dx-pane box">
						<h2 class="dx-label">Invite</h2>
						<Invite invite={together.state.invite} />
					</section>
				{/if}
				{#if !room.ended && courses.length}
					<section class="dx-pane box">
						<h2 class="dx-label">Review together</h2>
						<p class="dx-hint">Each of you reviews your own cards; the room shows how far you both are.</p>
						<Select label="Your course" options={courses.map((c) => ({ value: c.id, label: c.title }))} bind:value={mine} />
						<div><Button variant="secondary" disabled={!mine} onclick={() => goto(`/c/${mine}/review`)}>Review together</Button></div>
					</section>
				{/if}
				<RoomChat full />
			</aside>
		</div>
	{/if}
</main>

<style>
	.together {
		display: grid;
		align-content: start;
		gap: 18px;
		min-block-size: 100dvh;
		padding-block-end: 24px;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px clamp(12px, 2vw, 18px) 0;
	}
	.grow {
		flex: 1;
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 6px 10px;
		color: var(--dx-ink-2);
		text-decoration: none;
	}
	.back :global(svg) {
		inline-size: 16px;
		block-size: 16px;
	}
	.intro,
	.cols {
		inline-size: min(980px, 100% - 32px);
		margin-inline: auto;
	}
	.intro {
		display: grid;
		gap: 8px;
	}
	.intro p {
		margin: 0;
		max-inline-size: 70ch;
	}
	.cols {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
		gap: 12px;
		align-items: start;
	}
	.box {
		display: grid;
		gap: 12px;
		padding: 18px;
		background: var(--dx-pane-solid);
	}
	.room {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(280px, 380px);
		gap: 12px;
		align-items: start;
		margin-inline: clamp(12px, 2vw, 18px);
	}
	.side {
		display: grid;
		gap: 12px;
	}
	@media (max-width: 900px) {
		.room {
			grid-template-columns: 1fr;
		}
	}
</style>
