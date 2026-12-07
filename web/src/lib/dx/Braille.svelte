<script lang="ts">
	import { reducedMotion } from './dither.ts';

	/** A braille spinner that sits inside a line of monospace text. */
	let { kind = 'dots', label = 'Working' }: { kind?: 'dots' | 'wave' | 'fill'; label?: string } = $props();

	const FRAMES = {
		dots: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'],
		wave: ['⠁⠂⠄', '⠂⠄⡀', '⠄⡀⢀', '⡀⢀⠠', '⢀⠠⠐', '⠠⠐⠈', '⠐⠈⠁', '⠈⠁⠂'],
		fill: ['⣀', '⣄', '⣤', '⣦', '⣶', '⣷', '⣿', '⣷', '⣶', '⣦', '⣤', '⣄']
	} as const;

	let i = $state(0);
	const frames = $derived(FRAMES[kind]);

	$effect(() => {
		if (reducedMotion()) return;
		const id = setInterval(() => (i = (i + 1) % frames.length), 90);
		return () => clearInterval(id);
	});
</script>

<span class="braille" role="img" aria-label={label}>{frames[i % frames.length]}</span>

<style>
	.braille {
		font-family: var(--dx-mono);
		color: var(--dx-accent);
		display: inline-block;
		min-width: 1ch;
	}
</style>
