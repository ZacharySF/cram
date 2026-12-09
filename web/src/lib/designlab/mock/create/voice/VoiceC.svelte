<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import X from '@lucide/svelte/icons/x';
	import Phone from '../../picked/Phone.svelte';
	import PkButton from '../../picked/PkButton.svelte';
	import PkFrame from '../../picked/PkFrame.svelte';
	import HeardChip from './HeardChip.svelte';
	import Listening from './Listening.svelte';
	import MicButton from './MicButton.svelte';
	import Spoken from './Spoken.svelte';
	import Wave from './Wave.svelte';
	import { BUBBLES, HEARD } from './voice.ts';

	/**
	 * q23 C on the phone. 1: holding the big mic under the thumb, the wave around it, the words landing as bubbles.
	 * 2: let go: what you said as bubbles (the bits omp used underlined), the chips it lifted out, and “Build with
	 * omp” with a small mic beside it to add more.
	 */
</script>

{#snippet bar(back: boolean)}
	<div class="bar">
		<span class="nav">{#if back}<ChevronLeft />{:else}<X />{/if}</span>
		<span class="title">New course</span>
		<span class="nav"></span>
	</div>
{/snippet}

<PkFrame>
	<div class="phones">
		<Phone scale={0.9} label="1 · Hold and talk">
			<div class="screen talk">
				{@render bar(false)}
				<div class="top">
					<h2 class="q">Tell omp about it</h2>
					<p class="pk-soft hint">Hold the button and just talk: the class, the exam, what worries you.</p>
					<div class="bubbles">
						<p class="bubble"><Spoken pieces={BUBBLES[0]} marks={false} /></p>
						<p class="bubble live"><Spoken pieces={BUBBLES[1]} marks={false} live /></p>
					</div>
				</div>
				<div class="thumb">
					<div class="band"><Wave energy={0.95} seed={7} pitch={2.5} /></div>
					<Listening size={15} />
					<div class="stage"><MicButton size={112} state="held" /></div>
					<span class="pk-faint let">Let go when you’re done</span>
				</div>
			</div>
		</Phone>

		<Phone scale={0.9} label="2 · Check it, then build">
			<div class="screen check">
				{@render bar(true)}
				<div class="chat">
					<div class="bubbles">
						{#each BUBBLES as b, i (i)}<p class="bubble small"><Spoken pieces={b} /></p>{/each}
					</div>
					<div class="omp">
						<p class="says"><b>omp</b><span class="pk-soft">Got it. Here’s what I heard, tap one to fix it.</span></p>
						<div class="chips">
							{#each HEARD as h (h.id)}<HeardChip label={h.label} value={h.value} size="lg" />{/each}
						</div>
					</div>
				</div>
				<div class="go">
					<MicButton size={54} />
					<span class="build"><PkButton variant="primary" size="lg" wide>Build with omp</PkButton></span>
				</div>
			</div>
		</Phone>
	</div>
</PkFrame>

<style>
	.phones {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 120px;
		block-size: 100%;
	}
	.screen {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr) auto;
	}
	.bar {
		display: grid;
		grid-template-columns: 44px 1fr 44px;
		align-items: center;
		block-size: 48px;
		padding: 0 14px;
	}
	.nav {
		display: grid;
		place-items: center;
		inline-size: 36px;
		block-size: 36px;
		color: var(--dx-ink-2);
	}
	.nav :global(svg) {
		inline-size: 22px;
		block-size: 22px;
	}
	.title {
		justify-self: center;
		font: 600 15px / 1 var(--pk-ui);
	}
	.top {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 18px 22px 0;
		min-block-size: 0;
	}
	.q {
		margin: 0;
		font: 600 28px / 1.15 var(--pk-ui);
		letter-spacing: -0.02em;
	}
	.hint {
		margin: 0 0 12px;
		font-size: 14.5px;
		line-height: 1.45;
	}
	.bubbles {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 8px;
	}
	.bubble {
		margin: 0;
		max-inline-size: 300px;
		padding: 10px 14px;
		border-radius: 20px 20px 6px 20px;
		background: color-mix(in oklch, var(--dx-accent) 16%, var(--dx-pane-2));
		font-size: 16.5px;
		line-height: 1.45;
	}
	.bubble.live {
		border: 1px dashed color-mix(in oklch, var(--dx-accent) 60%, transparent);
		background: transparent;
	}
	.bubble.small {
		font-size: 14.5px;
		padding: 8px 13px;
	}
	.thumb {
		display: grid;
		justify-items: center;
		gap: 6px;
		padding-block-end: 34px;
	}
	.band {
		position: relative;
		inline-size: 100%;
		block-size: 120px;
		margin-block-end: 8px;
	}
	.stage {
		display: grid;
		place-items: center;
		block-size: 200px;
	}
	.let {
		font-size: 13.5px;
	}
	.chat {
		display: flex;
		flex-direction: column;
		gap: 18px;
		padding: 12px 16px 0;
		min-block-size: 0;
	}
	.omp {
		display: grid;
		gap: 12px;
	}
	.says {
		display: flex;
		align-items: baseline;
		gap: 8px;
		margin: 0;
		font-size: 14.5px;
	}
	.says b {
		font: 600 16px / 1 var(--pk-word);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.go {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px 18px 38px;
	}
	.go :global(.btn) {
		block-size: 54px;
		font-size: 17px;
	}
	.build {
		flex: 1;
		min-inline-size: 0;
	}
</style>
