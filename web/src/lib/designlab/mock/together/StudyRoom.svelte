<script lang="ts">
	import SendHorizontal from '@lucide/svelte/icons/send-horizontal';
	import PkButton from '../picked/PkButton.svelte';
	import Face from '../people/accounts/Face.svelte';
	import { firstName } from '../people/accounts/accounts.ts';
	import { CARD, COURSE } from '../data.ts';
	import { MARCUS, ME, ROOM } from './data.ts';

	/**
	 * q38 B: a study room you joined from Marcus. The room bar on top (both faces, the shared 25-minute timer as a ring,
	 * both your progress bars, Leave), today's review card in the middle with its one primary, the chat strip under it.
	 */
	const R = 22;
	const C = 2 * Math.PI * R;
	const bars = [
		{ p: ME, name: 'You', done: ROOM.done.me },
		{ p: MARCUS, name: firstName(MARCUS), done: ROOM.done.marcus }
	];
</script>

<div class="room">
	<header class="bar pk-pane">
		<div class="who">
			<span class="faces"><Face p={MARCUS} size={36} /><Face p={ME} size={36} /></span>
			<div class="names">
				<span class="pk-h3">Studying with {firstName(MARCUS)}</span>
				<span class="pk-faint">{COURSE.code} · Review</span>
			</div>
		</div>

		<div class="timer">
			<svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
				<circle class="track" cx="28" cy="28" r={R} />
				<circle class="spent" cx="28" cy="28" r={R} stroke-dasharray={`${C * (1 - ROOM.elapsed)} ${C}`} />
			</svg>
			<div class="left">
				<span class="clock">{ROOM.left}</span>
				<span class="pk-faint">left of 25 min, together</span>
			</div>
		</div>

		<div class="progress">
			{#each bars as b (b.name)}
				<div class="line">
					<span class="name">{b.name}</span>
					<span class="meter" style:--tone={b.p.tone}><i style:inline-size={`${(b.done / ROOM.total) * 100}%`}></i></span>
					<span class="count pk-soft">{b.done} of {ROOM.total}</span>
				</div>
			{/each}
		</div>

		<PkButton variant="quiet">Leave</PkButton>
	</header>

	<section class="card pk-pane">
		<div class="front">
			<span class="pk-chip">{CARD.unit}</span>
			<p class="q">{CARD.front}</p>
		</div>
		<footer>
			<PkButton variant="primary" size="lg">Show answer</PkButton>
			<span class="pk-faint"><span class="pk-kbd">Space</span></span>
		</footer>
	</section>

	<footer class="strip pk-pane">
		<ul class="msgs">
			{#each ROOM.chat as m, i (i)}
				<li><Face p={m.who} size={22} /><span>{m.text}</span></li>
			{/each}
		</ul>
		<span class="pk-input say">Say something to {firstName(MARCUS)}<span class="grow"></span><SendHorizontal /></span>
	</footer>
</div>

<style>
	.room {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
		gap: 6px;
	}

	.bar {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 40px;
		padding: 16px 16px 16px 22px;
	}
	.who {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.faces {
		display: inline-flex;
	}
	.faces :global(.face + .face) {
		margin-inline-start: -6px;
		box-shadow: 0 0 0 2px var(--dx-pane-solid);
	}
	.names {
		display: grid;
		gap: 1px;
		font-size: 13.5px;
	}
	.timer {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	svg {
		transform: rotate(-90deg);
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
	}
	.left {
		display: grid;
		font-size: 13px;
	}
	.clock {
		font: 300 32px / 1 var(--pk-ui);
		letter-spacing: -0.02em;
		font-variant-numeric: tabular-nums;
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
		background: var(--tone);
	}
	.count {
		text-align: end;
		font-variant-numeric: tabular-nums;
	}

	.card {
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto;
		justify-items: center;
		padding: 40px;
	}
	.front {
		align-self: center;
		display: grid;
		justify-items: center;
		gap: 22px;
		max-inline-size: 640px;
		text-align: center;
	}
	.q {
		margin: 0;
		font: 400 28px / 1.35 var(--pk-ui);
		letter-spacing: -0.01em;
		text-wrap: balance;
	}
	.card footer {
		display: grid;
		justify-items: center;
		gap: 10px;
	}

	.strip {
		display: flex;
		align-items: center;
		gap: 20px;
		padding: 10px 10px 10px 18px;
	}
	.msgs {
		flex: 1;
		display: flex;
		gap: 22px;
		margin: 0;
		padding: 0;
		list-style: none;
		overflow: hidden;
		font-size: 14px;
	}
	.msgs li {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		white-space: nowrap;
		color: var(--dx-ink-2);
	}
	.msgs li:last-child {
		color: var(--dx-ink);
	}
	.say {
		inline-size: 340px;
		min-block-size: 40px;
	}
	.grow {
		flex: 1;
	}
</style>
