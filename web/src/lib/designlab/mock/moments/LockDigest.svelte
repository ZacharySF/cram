<script lang="ts">
	import Flashlight from '@lucide/svelte/icons/flashlight';
	import Camera from '@lucide/svelte/icons/camera';
	import Mail from '@lucide/svelte/icons/mail';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import DitherFill from '#lib/dx/DitherFill.svelte';
	import { ink } from '#lib/dx/theme.svelte.ts';
	import { pct } from '#lib/format.ts';
	import PkFrame from '../picked/PkFrame.svelte';
	import PkButton from '../picked/PkButton.svelte';
	import Phone from '../picked/Phone.svelte';
	import { COURSES } from '../data.ts';

	/**
	 * q34 B: the phone's lock screen at the time you chose, with CRAM's one notification ("38 cards, about 20
	 * minutes"), and beside it the weekly email digest: what you did, how recall moved, what's next, one button.
	 */
	const WEEK: Record<string, { cards: number; up: number }> = { m251: { cards: 214, up: 0.04 }, e214: { cards: 96, up: 0.02 }, c107: { cards: 41, up: -0.01 } };
</script>

<PkFrame>
	<div class="stage">
		<Phone scale={0.92} label="Every evening at the time you picked">
			<div class="lock">
				<div class="wall"><DitherFill ramp="up" from={-0.25} to={0.5} cell={4} colors={ink.sweep} /></div>
				<p class="date">Tuesday, December 8</p>
				<p class="clock">9:41</p>
				<div class="note">
					<span class="app"><span class="pk-word">c<span class="bang">!</span></span></span>
					<div class="body">
						<div class="line"><strong>CRAM</strong><span>now</span></div>
						<p class="title">MATH 251 is ready for you</p>
						<p>38 cards, about 20 minutes.</p>
					</div>
				</div>
				<div class="corners">
					<span><Flashlight /></span>
					<span><Camera /></span>
				</div>
			</div>
		</Phone>

		<figure class="mail">
			<div class="client pk-raised">
				<header class="head">
					<span class="from"><span class="sender"><span class="pk-word">c<span class="bang">!</span></span></span><span><strong>cram!</strong><span class="pk-faint"> · weekly</span></span></span>
					<span class="pk-faint">Sunday 8:00 am</span>
				</header>
				<p class="subject"><Mail />Your week: 351 cards, recall up in MATH 251</p>
				<div class="letter">
					<h2 class="pk-title">Nice week, Zachary.</h2>
					<p class="pk-soft lede">You studied 5 of 7 days. Here’s where each course stands.</p>
					<ul>
						{#each COURSES as c (c.id)}
							{@const w = WEEK[c.id]}
							<li>
								<span class="code">{c.code}</span>
								<span class="pk-soft">{w.cards} cards</span>
								<span class="recall">{pct(c.recall)}<span class:down={w.up < 0} class="move"><ArrowUp />{pct(Math.abs(w.up))}</span></span>
								<span class="pk-faint exam">{c.daysLeft === null ? 'No exam set' : `${c.exam.split(' · ')[0]} in ${c.daysLeft} days`}</span>
							</li>
						{/each}
					</ul>
					<p class="next">Next week: about <strong>25 minutes a day</strong>, mostly Partial derivatives and Chain rule.</p>
					<PkButton variant="primary" size="lg">Open CRAM</PkButton>
					<p class="pk-faint foot">Sent every Sunday. Change the day or stop these in Settings.</p>
				</div>
			</div>
			<figcaption>Once a week, by email</figcaption>
		</figure>
	</div>
</PkFrame>

<style>
	.stage {
		block-size: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 72px;
		padding-block-start: 18px;
	}
	.lock {
		position: absolute;
		inset: -50px 0 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 96px 14px 0;
		color: var(--dx-ink);
	}
	.wall {
		position: absolute;
		inset: 0;
		opacity: 0.38;
	}
	.date,
	.clock,
	.note,
	.corners {
		position: relative;
	}
	.date {
		margin: 0;
		font: 500 19px / 1.2 var(--pk-ui);
		color: var(--dx-ink-2);
	}
	.clock {
		margin: 0 0 40px;
		font: 300 96px / 1 var(--pk-ui);
		letter-spacing: -0.03em;
	}
	.note {
		align-self: stretch;
		display: flex;
		gap: 12px;
		padding: 14px 14px 15px;
		border-radius: 22px;
		background: color-mix(in oklch, var(--dx-pane-2) 78%, transparent);
		backdrop-filter: blur(20px);
		box-shadow: inset 0 0 0 1px var(--dx-line);
	}
	.app {
		display: inline-grid;
		place-items: center;
		inline-size: 38px;
		block-size: 38px;
		flex: none;
		border-radius: 10px;
		background: var(--dx-ink);
		color: var(--dx-ground);
		font-size: 21px;
	}
	.body {
		flex: 1;
		display: grid;
		gap: 1px;
		font-size: 15px;
		line-height: 1.35;
	}
	.body p {
		margin: 0;
	}
	.line {
		display: flex;
		justify-content: space-between;
		font-size: 13px;
		color: var(--dx-ink-3);
	}
	.line strong {
		color: var(--dx-ink-2);
		font-weight: 600;
	}
	.title {
		font-weight: 600;
	}
	.corners {
		margin-block-start: auto;
		align-self: stretch;
		display: flex;
		justify-content: space-between;
		padding: 0 34px 50px;
	}
	.corners span {
		display: inline-grid;
		place-items: center;
		inline-size: 50px;
		block-size: 50px;
		border-radius: 999px;
		background: color-mix(in oklch, var(--dx-ground) 60%, transparent);
		backdrop-filter: blur(12px);
	}
	.corners :global(svg) {
		inline-size: 20px;
		block-size: 20px;
	}
	.mail {
		margin: 0;
		display: grid;
		justify-items: center;
		gap: 12px;
	}
	.client {
		inline-size: 600px;
	}
	figcaption {
		color: var(--dx-ink-2);
		font: 500 14px / 1.3 var(--pk-ui);
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 14px 20px;
		border-block-end: 1px solid var(--dx-line);
		font-size: 13px;
	}
	.from {
		display: inline-flex;
		align-items: center;
		gap: 10px;
	}
	.sender {
		display: inline-grid;
		place-items: center;
		inline-size: 28px;
		block-size: 28px;
		border-radius: 999px;
		background: var(--dx-ink);
		color: var(--dx-ground);
		font-size: 15px;
	}
	.from strong {
		font-weight: 600;
	}
	.subject {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		padding: 12px 20px;
		border-block-end: 1px solid var(--dx-line);
		font-weight: 600;
		font-size: 14.5px;
	}
	.subject :global(svg) {
		inline-size: 16px;
		block-size: 16px;
		color: var(--dx-ink-3);
	}
	.letter {
		display: grid;
		justify-items: start;
		gap: 16px;
		padding: 30px 36px 28px;
	}
	.letter .pk-title {
		font-size: 30px;
	}
	.lede {
		margin: -8px 0 4px;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		justify-self: stretch;
		border-block-start: 1px solid var(--dx-line);
	}
	li {
		display: grid;
		grid-template-columns: 96px 96px 110px 1fr;
		align-items: baseline;
		gap: 12px;
		padding: 12px 0;
		border-block-end: 1px solid var(--dx-line);
		font-size: 14px;
	}
	.code {
		font-weight: 600;
	}
	.recall {
		display: inline-flex;
		align-items: baseline;
		gap: 8px;
		font-variant-numeric: tabular-nums;
	}
	.move {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		color: var(--dx-a3);
		font-size: 12.5px;
	}
	.move :global(svg) {
		inline-size: 12px;
		block-size: 12px;
	}
	.move.down {
		color: var(--dx-a2);
	}
	.move.down :global(svg) {
		transform: rotate(180deg);
	}
	.exam {
		justify-self: end;
		font-size: 13px;
	}
	.next {
		margin: 4px 0 4px;
		font-size: 14.5px;
	}
	.next strong {
		font-weight: 600;
	}
	.foot {
		margin: 0;
		font-size: 12.5px;
	}
</style>
