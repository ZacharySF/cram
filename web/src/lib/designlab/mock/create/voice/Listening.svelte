<script lang="ts">
	import { ELAPSED } from './voice.ts';

	/** “● Listening… 0:23”: a softly pulsing accent dot, the word, and the running time in light figures. */
	let { size = 15 }: { size?: number } = $props();
</script>

<span class="listening" style:font-size={`${size}px`}><i class="dot"></i>Listening…<span class="time">{ELAPSED}</span></span>

<style>
	.listening {
		display: inline-flex;
		align-items: center;
		gap: 0.55em;
		color: var(--dx-ink-2);
		font-family: var(--pk-ui);
		font-weight: 500;
	}
	.dot {
		inline-size: 0.55em;
		block-size: 0.55em;
		border-radius: 999px;
		background: var(--dx-accent);
		box-shadow: 0 0 0 0.3em color-mix(in oklch, var(--dx-accent) 22%, transparent);
		animation: beat 1.4s ease-in-out infinite;
	}
	.time {
		color: var(--dx-ink);
		font-weight: 300;
		font-variant-numeric: tabular-nums;
		letter-spacing: 0.01em;
	}
	@keyframes beat {
		50% {
			box-shadow: 0 0 0 0.12em color-mix(in oklch, var(--dx-accent) 10%, transparent);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.dot {
			animation: none;
		}
	}
</style>
