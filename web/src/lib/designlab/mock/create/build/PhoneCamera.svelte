<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Zap from '@lucide/svelte/icons/zap-off';
	import Loader from '#lib/dx/Loader.svelte';
	import FieldFill from '../../FieldFill.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import PkFrame from '../../picked/PkFrame.svelte';
	import Phone from '../../picked/Phone.svelte';
	import { COURSE } from '../../data.ts';
	import PagePhoto from './PagePhoto.svelte';
	import Qr from './Qr.svelte';

	/**
	 * q13 B: the phone as a camera. On the computer (left) the course shows a QR code and the photos arriving, each
	 * with a tick; the phone (right) scanned it and is in camera mode, snapping pages straight into the course.
	 */
	const ARRIVED = [
		{ seed: 2, name: 'Page 1', when: 'just now' },
		{ seed: 5, name: 'Page 2', when: 'just now' },
		{ seed: 8, name: 'Page 3', when: 'arriving' }
	];
</script>

<PkFrame>
	<div class="scene">
		<figure class="laptop">
			<div class="lid">
				<div class="display">
					<FieldFill />
					<div class="app">
						<header class="top">
							<span class="pk-word mark">cram<span class="bang">!</span></span>
							<span class="pk-soft crumb">{COURSE.code} · Your material</span>
						</header>
						<div class="panel pk-pane">
							<section class="scan">
								<div class="code"><Qr size={176} /></div>
								<div class="how">
									<h2 class="pk-h2">Add from your phone</h2>
									<ol>
										<li>Open your phone’s camera</li>
										<li>Point it at this code</li>
										<li>Snap your pages. They land here.</li>
									</ol>
									<span class="pk-chip on"><span class="pk-dot" style:--tone="var(--dx-accent)"></span>Phone connected</span>
								</div>
							</section>
							<section class="arriving">
								<header class="arr-head"><span class="pk-h3">From your phone</span><span class="pk-faint">2 added</span></header>
								<div class="grid">
									{#each ARRIVED as p (p.name)}
										<div class="shot" class:wait={p.when === 'arriving'}>
											<span class="img"><PagePhoto seed={p.seed} /></span>
											<span class="cap">
												<span>{p.name}</span>
												{#if p.when === 'arriving'}<Loader kind="rain" size={14} label="Arriving" />{:else}<span class="ok"><Check /></span>{/if}
											</span>
										</div>
									{/each}
								</div>
							</section>
						</div>
						<footer class="foot"><PkButton variant="primary" size="lg">Done adding</PkButton></footer>
					</div>
				</div>
			</div>
			<div class="base"></div>
			<figcaption>Computer</figcaption>
		</figure>

		<Phone scale={0.9} label="Phone, after scanning the code">
			<div class="cam">
				<div class="finder"><span class="page"><PagePhoto seed={11} desk={false} /></span></div>
				<svg class="frame" viewBox="0 0 390 794" preserveAspectRatio="none" aria-hidden="true">
					<path d="M52 142 v-30 h30 M308 112 h30 v30 M338 449 v30 h-30 M82 479 h-30 v-30" />
				</svg>
				<div class="pill"><span class="pk-dot" style:--tone="var(--dx-accent)"></span>Adding to {COURSE.code}</div>
				<span class="flash"><Zap /></span>
				<p class="tip">Page found. Hold still…</p>
				<div class="tray">
					<div class="strip">
						{#each [2, 5, 8] as s (s)}<span class="mini"><PagePhoto seed={s} /><i class="tick"><Check /></i></span>{/each}
					</div>
					<div class="controls">
						<span class="count">3 sent</span>
						<span class="shutter"><i></i></span>
						<span class="done">Done</span>
					</div>
				</div>
			</div>
		</Phone>
	</div>
</PkFrame>

<style>
	.scene {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 64px;
		block-size: 100%;
	}
	.laptop {
		margin: 0;
		display: grid;
		justify-items: center;
		gap: 0;
	}
	.lid {
		inline-size: 830px;
		padding: 14px 14px 18px;
		border-radius: 18px 18px 6px 6px;
		background: #111;
		box-shadow: inset 0 0 0 1px #333;
	}
	.display {
		position: relative;
		overflow: hidden;
		block-size: 540px;
		background: var(--dx-ground);
	}
	.app {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-rows: auto 1fr auto;
		gap: 16px;
		block-size: 100%;
		padding: 14px 22px 20px;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 16px;
	}
	.mark {
		font-size: 22px;
	}
	.crumb {
		font-size: 13.5px;
	}
	.panel {
		display: grid;
		grid-template-rows: auto 1fr;
		min-block-size: 0;
	}
	.scan {
		display: flex;
		gap: 24px;
		padding: 20px;
		border-block-end: 1px solid var(--dx-line);
	}
	.code {
		padding: 6px;
		border-radius: 8px;
		background: #fff;
	}
	.how {
		display: grid;
		align-content: start;
		justify-items: start;
		gap: 12px;
	}
	.how ol {
		margin: 0;
		padding-inline-start: 20px;
		display: grid;
		gap: 4px;
		color: var(--dx-ink-2);
		font-size: 14px;
	}
	.arriving {
		display: grid;
		align-content: start;
		gap: 12px;
		padding: 16px 20px;
	}
	.arr-head {
		display: flex;
		justify-content: space-between;
		font-size: 13px;
	}
	.grid {
		display: flex;
		gap: 12px;
	}
	.shot {
		display: grid;
		gap: 6px;
		inline-size: 96px;
	}
	.shot .img {
		display: block;
		block-size: 96px;
		overflow: hidden;
		border: 1px solid var(--dx-line-2);
	}
	.shot.wait .img {
		opacity: 0.45;
		border-style: dashed;
	}
	.cap {
		display: flex;
		align-items: center;
		justify-content: space-between;
		font-size: 12.5px;
	}
	.ok {
		display: grid;
		place-items: center;
		inline-size: 18px;
		block-size: 18px;
		border-radius: 999px;
		background: var(--dx-accent);
		color: var(--dx-ground);
	}
	.ok :global(svg),
	.tick :global(svg) {
		inline-size: 12px;
		block-size: 12px;
		stroke-width: 3;
	}
	.foot {
		display: flex;
		justify-content: flex-end;
	}
	.base {
		inline-size: 910px;
		block-size: 16px;
		border-radius: 2px 2px 14px 14px;
		background: linear-gradient(#2a2a2c, #161617);
		box-shadow: 0 20px 40px -16px rgb(0 0 0 / 0.8);
	}
	figcaption {
		margin-block-start: 12px;
		color: var(--dx-ink-2);
		font: 500 14px / 1.3 var(--pk-ui);
	}

	/* phone camera */
	.cam {
		position: absolute;
		inset: -50px 0 0;
		overflow: hidden;
		background: #000;
	}
	.finder {
		position: absolute;
		inset: 0;
		background: radial-gradient(circle at 40% 45%, #3a322b, #1d1915 75%);
	}
	.page {
		position: absolute;
		inset-inline-start: 60px;
		inset-block-start: 170px;
		inline-size: 270px;
		block-size: 351px;
		transform: rotate(-1.5deg);
		box-shadow: 0 10px 30px rgb(0 0 0 / 0.6);
		filter: brightness(0.92);
	}
	.frame {
		position: absolute;
		inset: 50px 0 0;
		inline-size: 100%;
		block-size: calc(100% - 50px);
	}
	.frame path {
		fill: none;
		stroke: var(--dx-accent);
		stroke-width: 4;
		stroke-linecap: round;
	}
	.pill {
		position: absolute;
		inset-block-start: 64px;
		inset-inline: 0;
		margin-inline: auto;
		inline-size: max-content;
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 8px 14px;
		border-radius: 999px;
		background: rgb(0 0 0 / 0.6);
		backdrop-filter: blur(10px);
		color: #fff;
		font: 600 14px / 1 var(--pk-ui);
	}
	.flash {
		position: absolute;
		inset-block-start: 62px;
		inset-inline-start: 20px;
		display: grid;
		place-items: center;
		inline-size: 36px;
		block-size: 36px;
		border-radius: 999px;
		background: rgb(0 0 0 / 0.5);
		color: #fff;
	}
	.flash :global(svg) {
		inline-size: 18px;
		block-size: 18px;
	}
	.tip {
		position: absolute;
		inset-block-end: 236px;
		inset-inline: 0;
		margin: 0;
		text-align: center;
		color: #fff;
		font: 600 15px / 1 var(--pk-ui);
		text-shadow: 0 1px 6px rgb(0 0 0 / 0.8);
	}
	.tray {
		position: absolute;
		inset-inline: 0;
		inset-block-end: 0;
		display: grid;
		gap: 18px;
		padding: 16px 20px 44px;
		background: rgb(0 0 0 / 0.72);
		backdrop-filter: blur(12px);
	}
	.strip {
		display: flex;
		gap: 8px;
	}
	.mini {
		position: relative;
		inline-size: 46px;
		block-size: 58px;
		border-radius: 6px;
		overflow: hidden;
		border: 1px solid rgb(255 255 255 / 0.3);
	}
	.tick {
		position: absolute;
		inset-block-end: 3px;
		inset-inline-end: 3px;
		display: grid;
		place-items: center;
		inline-size: 18px;
		block-size: 18px;
		border-radius: 999px;
		background: var(--dx-accent);
		color: var(--dx-ground);
	}
	.controls {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		color: #fff;
		font: 500 16px / 1 var(--pk-ui);
	}
	.count {
		color: rgb(255 255 255 / 0.75);
		font-size: 14px;
	}
	.shutter {
		display: grid;
		place-items: center;
		inline-size: 76px;
		block-size: 76px;
		border: 4px solid #fff;
		border-radius: 999px;
	}
	.shutter i {
		inline-size: 60px;
		block-size: 60px;
		border-radius: 999px;
		background: #fff;
	}
	.done {
		justify-self: end;
		color: var(--dx-accent-ink);
		font-weight: 600;
		font-size: 17px;
	}
</style>
