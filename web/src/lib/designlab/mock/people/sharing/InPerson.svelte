<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import PkFrame from '../../picked/PkFrame.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import Phone from '../../picked/Phone.svelte';
	import Qr from '../../create/build/Qr.svelte';
	import { COURSE, UNITS } from '../../data.ts';
	import { ME } from '../people.ts';
	import { SHARE_COUNTS } from './data.ts';

	/**
	 * q17 C: sharing in person. Your phone shows a big QR code for the course; your friend's camera frames it and
	 * offers “MATH 251 from Zachary”; opening it shows the course preview on their phone.
	 */
	const first = ME.name.split(' ')[0];
	const MODULES = [...new Set(UNITS.map((u) => u.module))];
</script>

<PkFrame>
	<div class="scene">
		<Phone scale={0.9} label="Your phone">
			<div class="mine">
				<header class="top"><span class="x"><X /></span><span class="pk-h3">Share in person</span><span class="x"></span></header>
				<div class="code">
					<div class="card"><Qr size={270} /></div>
					<h2 class="pk-title">{COURSE.code}</h2>
					<p class="pk-soft">{COURSE.title}</p>
				</div>
				<p class="scan">Scan to get {COURSE.code}</p>
				<p class="pk-faint small">Your friend points their camera here. They get their own copy and start fresh.</p>
			</div>
		</Phone>

		<Phone scale={0.9} label="Your friend’s camera">
			<div class="camera">
				<div class="banner">
					<span class="app">cram<b>!</b></span>
					<span class="b-words"><strong>{COURSE.code} from {first}</strong><span>Open in cram</span></span>
				</div>
				<div class="viewfinder">
					<div class="held"><div class="card small-card"><Qr size={150} /></div></div>
					<i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i>
				</div>
				<div class="shutter"><i></i></div>
			</div>
		</Phone>

		<Phone scale={0.9} label="Then the preview opens">
			<div class="preview">
				<div class="from">
					<span class="pk-avatar" style:--tone={ME.tone}>{ME.initials}</span>
					<span><strong>{first}</strong> <span class="pk-soft">shared a course with you</span></span>
				</div>
				<h2 class="pk-title">{COURSE.code}</h2>
				<p class="pk-soft sub">{COURSE.title}</p>
				<p class="pk-soft facts">{SHARE_COUNTS.units} units · {SHARE_COUNTS.cards} cards · 3 quizzes</p>
				<div class="chips">{#each MODULES as m (m)}<span class="pk-chip">{m}</span>{/each}</div>
				<p class="pk-faint small">Your progress starts fresh. Nothing of {first}’s comes with it but the course.</p>
				<div class="foot">
					<PkButton variant="primary" size="lg" wide>Add to my courses</PkButton>
					<PkButton variant="quiet" wide>Not now</PkButton>
				</div>
			</div>
		</Phone>
	</div>
</PkFrame>

<style>
	.scene {
		block-size: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 56px;
	}
	.mine,
	.preview {
		block-size: 100%;
		display: flex;
		flex-direction: column;
		padding: 8px 24px 40px;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		block-size: 44px;
	}
	.x {
		display: inline-grid;
		place-items: center;
		inline-size: 32px;
		color: var(--dx-ink-2);
	}
	.x :global(svg) {
		inline-size: 20px;
		block-size: 20px;
	}
	.code {
		display: grid;
		justify-items: center;
		gap: 6px;
		margin-block-start: 48px;
		text-align: center;
	}
	.code p {
		margin: 0;
		font-size: 15px;
	}
	.card {
		padding: 14px;
		border-radius: 22px;
		background: #fff;
		margin-block-end: 22px;
	}
	.scan {
		margin: auto 0 8px;
		text-align: center;
		font: 600 20px / 1.3 var(--pk-ui);
	}
	.small {
		margin: 0;
		text-align: center;
		font-size: 13.5px;
	}

	/* the friend's camera */
	.camera {
		position: absolute;
		inset: -50px 0 0;
		overflow: hidden;
		background:
			radial-gradient(120% 70% at 50% 45%, oklch(0.42 0.02 60) 0%, oklch(0.26 0.02 50) 55%, oklch(0.14 0.01 40) 100%);
	}
	.banner {
		position: absolute;
		z-index: 2;
		inset-block-start: 62px;
		inset-inline: 12px;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px 14px;
		border-radius: 20px;
		background: color-mix(in oklch, var(--dx-pane-2) 88%, transparent);
		backdrop-filter: blur(20px);
		box-shadow: 0 10px 30px -10px #000;
	}
	.app {
		display: inline-grid;
		place-items: center;
		inline-size: 40px;
		block-size: 40px;
		flex: none;
		border-radius: 10px;
		background: var(--dx-ground);
		font: 600 11px / 1 var(--pk-word);
		white-space: nowrap;
	}
	.app b {
		color: var(--dx-accent);
	}
	.b-words {
		display: grid;
		font-size: 14px;
	}
	.b-words strong {
		font-weight: 600;
	}
	.b-words span {
		color: var(--dx-ink-2);
	}
	.viewfinder {
		position: absolute;
		inset-block-start: 270px;
		inset-inline-start: 50%;
		inline-size: 230px;
		block-size: 230px;
		transform: translateX(-50%);
	}
	/* your phone, seen at an angle in their camera */
	.held {
		position: absolute;
		inset: 10px;
		display: grid;
		place-items: center;
		border-radius: 26px;
		background: #0b0d12;
		box-shadow: 0 0 0 5px #1a1a1a;
		transform: rotate(-7deg);
	}
	.small-card {
		margin: 0;
		padding: 8px;
		border-radius: 12px;
	}
	.c {
		position: absolute;
		inline-size: 36px;
		block-size: 36px;
		border: 0 solid #ffd60a;
	}
	.tl {
		top: 0;
		left: 0;
		border-top-width: 4px;
		border-left-width: 4px;
		border-top-left-radius: 14px;
	}
	.tr {
		top: 0;
		right: 0;
		border-top-width: 4px;
		border-right-width: 4px;
		border-top-right-radius: 14px;
	}
	.bl {
		bottom: 0;
		left: 0;
		border-bottom-width: 4px;
		border-left-width: 4px;
		border-bottom-left-radius: 14px;
	}
	.br {
		bottom: 0;
		right: 0;
		border-bottom-width: 4px;
		border-right-width: 4px;
		border-bottom-right-radius: 14px;
	}
	.shutter {
		position: absolute;
		inset-block-end: 48px;
		inset-inline-start: 50%;
		inline-size: 72px;
		block-size: 72px;
		display: grid;
		place-items: center;
		border: 4px solid #fff;
		border-radius: 999px;
		transform: translateX(-50%);
	}
	.shutter i {
		inline-size: 58px;
		block-size: 58px;
		border-radius: 999px;
		background: #fff;
	}

	/* the preview on their phone */
	.preview {
		gap: 10px;
		padding-block-start: 36px;
	}
	.from {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 14px;
		margin-block-end: 18px;
	}
	.from strong {
		font-weight: 600;
	}
	.preview p {
		margin: 0;
	}
	.sub {
		font-size: 16px;
	}
	.facts {
		font-size: 14px;
		margin-block-start: 8px !important;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-block-end: 10px;
	}
	.preview .small {
		text-align: start;
	}
	.foot {
		margin-block-start: auto;
		display: grid;
		gap: 8px;
	}
</style>
