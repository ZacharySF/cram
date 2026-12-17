<script lang="ts">
	import { comfort } from '#lib/comfort/comfort.svelte.ts';
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Swords from '@lucide/svelte/icons/swords';
	import UserPlus from '@lucide/svelte/icons/user-plus';
	import { goto } from '$app/navigation';
	import Button from '#lib/dx/Button.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import Face from '#lib/components/account/Face.svelte';
	import { api } from '#lib/api/client.ts';
	import { message } from '#lib/api/events.svelte.ts';
	import type { TimerAction } from '#lib/api/bindings.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import Invite from './Invite.svelte';
	import { clock, firstName, names, timeLeft } from './clock.ts';
	import { together } from './room.svelte.ts';

	/**
	 * The room bar over a study screen: everyone's faces, "Studying with Marcus", the course and what you're doing, the
	 * shared timer as a ring with the time left (the host's clock, so it reads the same on both screens), each person's
	 * "12 of 30", and Leave. Given `done` and `total`, it reports this member's progress to the room as it changes. A
	 * duel waiting for you shows as Play. Renders nothing outside a room.
	 */
	let {
		mode,
		course = '',
		done,
		total,
		duelLink = true
	}: { mode: string; course?: string; done?: number; total?: number; duelLink?: boolean } = $props();

	$effect(() => together.ensure());
	const room = $derived(together.room);
	// primitives, so effects below re-run only when these change, not on every room update
	const active = $derived(together.active);
	const running = $derived(room?.timer.runningSince !== null && room?.timer.runningSince !== undefined);

	let now = $state(Date.now());
	$effect(() => {
		if (!active || !running) return;
		now = Date.now();
		const t = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(t);
	});

	$effect(() => {
		if (!active || done === undefined || total === undefined) return;
		const body = { done, total, course };
		const t = setTimeout(() => void api.roomProgress(body).catch(() => {}), 250);
		return () => clearTimeout(t);
	});

	const R = 22;
	const C = 2 * Math.PI * R;
	const left = $derived(room ? timeLeft(room.timer, now) : 0);
	const full = $derived(room ? room.timer.minutes * 60_000 : 1);
	const people = $derived(room ? [...together.others, ...(together.me ? [together.me] : [])] : []);
	const myDuel = $derived(room?.duel?.players.find((p) => p.member === room.me));
	const duelWaiting = $derived(!!room?.duel && !room.duel.finished && !!myDuel && myDuel.answered < room.duel.questions.length);

	let leaving = $state(false);
	async function leave() {
		leaving = true;
		try {
			together.apply(await api.leaveRoom());
		} catch (e) {
			ui.say(`Couldn’t leave the room: ${message(e)}`);
		} finally {
			leaving = false;
		}
	}

	async function timer(action: TimerAction) {
		try {
			together.apply(await api.roomTimer({ action }));
		} catch (e) {
			ui.say(`The timer didn’t change: ${message(e)}`);
		}
	}

	let inviting = $state(false);
</script>

{#if room && together.state}
	{#if room.ended}
		<div class="ended dx-pane" role="status">
			<span class="dx-soft">{together.state.notice || 'The room has ended.'}</span>
			<Button variant="secondary" busy={leaving} onclick={leave}>Close</Button>
		</div>
	{:else}
		<header class="bar dx-pane" aria-label="Study room">
			<div class="who">
				<span class="faces">
					{#each people as p (p.id)}<span class="face" class:away={!p.online}><Face person={p} size={36} /></span>{/each}
				</span>
				<div class="names">
					<span class="title">{together.others.length ? `Studying with ${names(together.others)}` : 'Waiting for your friend'}</span>
					<span class="dx-faint">{course || room.courseTitle} · {mode}</span>
				</div>
			</div>

			<div class="timer">
				<svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
					<circle class="track" cx="28" cy="28" r={R} />
					<circle class="spent" cx="28" cy="28" r={R} stroke-dasharray={`${C * Math.min(1, left / full)} ${C}`} />
				</svg>
				<div class="left">
					<!-- Calm mode: no countdown, the ring alone shows how far along -->
					{#if !comfort.calm}<span class="clock" data-testid="room-clock">{clock(left)}</span>{/if}
					<span class="dx-faint">{running ? (comfort.calm ? `${room.timer.minutes} min, together` : `left of ${room.timer.minutes} min, together`) : left === full ? `${room.timer.minutes} min, starts when a friend joins` : 'paused'}</span>
				</div>
				{#if together.host}
					<span class="controls">
						{#if running}
							<button type="button" class="dx-icon" aria-label="Pause the timer" title="Pause" onclick={() => timer('pause')}><Pause /></button>
						{:else}
							<button type="button" class="dx-icon" aria-label="Start the timer" title="Start" onclick={() => timer('start')}><Play /></button>
						{/if}
						<button type="button" class="dx-icon" aria-label="Restart the timer" title="From the top" onclick={() => timer('restart')}><RotateCcw /></button>
					</span>
				{/if}
			</div>

			<div class="progress">
				{#each room.members as m (m.id)}
					<div class="line" class:mine={m.id === room.me}>
						<span class="name">{m.id === room.me ? 'You' : firstName(m.name)}</span>
						<span class="meter"><i style:inline-size={`${m.total ? (m.done / m.total) * 100 : 0}%`}></i></span>
						<span class="count dx-soft" data-testid="room-count">{m.total ? `${m.done} of ${m.total}` : '—'}</span>
					</div>
				{/each}
			</div>

			<div class="acts">
				{#if duelWaiting && duelLink}
					<Button variant="primary" onclick={() => goto('/together')}>{#snippet icon()}<Swords />{/snippet}Quiz duel · Play</Button>
				{/if}
				{#if together.host}
					<Button variant="quiet" onclick={() => (inviting = true)}>{#snippet icon()}<UserPlus />{/snippet}Invite</Button>
				{/if}
				<Button variant="quiet" busy={leaving} onclick={leave} title={together.host ? 'Ends the room for everyone' : 'Leave the room'}>{together.host ? 'End room' : 'Leave'}</Button>
			</div>
		</header>
		{#if together.state.notice}<p class="notice dx-hint" role="status">{together.state.notice}</p>{/if}
	{/if}
	{#if inviting && together.state.invite}
		<Sheet title="Invite a friend" about="Anyone with this can join while the room is open, so send it only to the people you study with." onclose={() => (inviting = false)} width={560}>
			<Invite invite={together.state.invite} />
		</Sheet>
	{/if}
{/if}

<style>
	.bar {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr) auto;
		align-items: center;
		gap: clamp(16px, 3vw, 40px);
		margin: 0 clamp(12px, 2vw, 18px);
		padding: 14px 16px 14px 20px;
		background: var(--dx-pane-solid);
	}
	.who {
		display: flex;
		align-items: center;
		gap: 14px;
		min-inline-size: 0;
	}
	.faces {
		display: inline-flex;
	}
	.face + .face {
		margin-inline-start: -6px;
	}
	.face :global(.face) {
		box-shadow: 0 0 0 2px var(--dx-pane-solid);
	}
	.away {
		opacity: 0.45;
	}
	.names {
		display: grid;
		gap: 1px;
		min-inline-size: 0;
		font-size: 13.5px;
	}
	.title {
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.timer {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	svg {
		transform: rotate(-90deg);
		flex: none;
	}
	circle {
		fill: none;
		stroke-width: 4;
	}
	.track {
		stroke: var(--dx-line-2);
	}
	.spent {
		stroke: var(--dx-accent);
		stroke-linecap: round;
		transition: stroke-dasharray 900ms linear;
	}
	.left {
		display: grid;
		font-size: 13px;
	}
	.clock {
		font: 300 32px / 1 var(--dx-sans);
		letter-spacing: -0.02em;
		font-variant-numeric: tabular-nums;
	}
	.controls {
		display: inline-flex;
		gap: 2px;
	}
	.progress {
		display: grid;
		gap: 10px;
	}
	.line {
		display: grid;
		grid-template-columns: 64px minmax(0, 1fr) 64px;
		align-items: center;
		gap: 12px;
		font-size: 13.5px;
	}
	.name {
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.meter {
		block-size: 6px;
		border-radius: 999px;
		background: var(--dx-line);
		overflow: hidden;
	}
	.meter i {
		display: block;
		block-size: 100%;
		border-radius: 999px;
		background: var(--dx-ink-3);
		transition: inline-size 300ms var(--dx-ease);
	}
	.mine .meter i {
		background: var(--dx-accent);
	}
	.count {
		text-align: end;
		font-variant-numeric: tabular-nums;
	}
	.acts {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.ended {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin: 0 clamp(12px, 2vw, 18px);
		padding: 10px 16px;
	}
	.notice {
		margin: 6px clamp(12px, 2vw, 18px) 0;
	}
	@media (max-width: 900px) {
		.bar {
			grid-template-columns: 1fr auto;
		}
		.progress {
			grid-column: 1 / -1;
		}
	}
</style>
