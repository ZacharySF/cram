<script lang="ts">
	/**
	 * A photo of a page of handwritten notes for phone mocks: warm paper, ruled lines, ink scribbles and a boxed
	 * formula, on a dark desk. Fills its parent (cropped to cover). `seed` varies the scribbles between pages.
	 */
	let { seed = 1, desk = true }: { seed?: number; desk?: boolean } = $props();

	const lines = $derived.by(() => {
		let s = (seed * 9301 + 49297) % 233280;
		const rnd = () => ((s = (s * 9301 + 49297) % 233280), s / 233280);
		return Array.from({ length: 15 }, (_, i) => {
			const y = 22 + i * 6.4;
			const indent = rnd() < 0.25 ? 10 : 4;
			const len = 30 + rnd() * 42;
			const skip = rnd() < 0.18;
			return { y, x: 10 + indent, len, skip };
		});
	});
</script>

<svg viewBox="0 0 100 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
	{#if desk}<rect width="100" height="130" fill="#2a241f" />{/if}
	<g transform={desk ? 'rotate(-2.5 50 65) translate(6 6) scale(0.88)' : ''}>
		<rect width="100" height="130" fill="#efe9dc" />
		{#each Array.from({ length: 18 }, (_, i) => i) as i (i)}<line x1="0" x2="100" y1={18 + i * 6.4} y2={18 + i * 6.4} stroke="#b9c7d8" stroke-width="0.35" />{/each}
		<line x1="9" x2="9" y1="0" y2="130" stroke="#d99a9a" stroke-width="0.5" />
		<path d="M14 12 q4 -4 8 0 t8 0 t8 0" fill="none" stroke="#24324a" stroke-width="1.1" stroke-linecap="round" />
		{#each lines as l, i (i)}
			{#if !l.skip}
				<path d={`M${l.x} ${l.y} q${l.len / 6} -2 ${l.len / 3} 0 t${l.len / 3} 0 t${l.len / 3} 0`} fill="none" stroke="#2b3a55" stroke-width="0.7" stroke-linecap="round" opacity="0.85" />
			{/if}
		{/each}
		<rect x="40" y="88" width="46" height="14" fill="none" stroke="#b0413e" stroke-width="0.7" />
		<path d="M44 96 q5 -3 9 0 t9 0 t9 0 t8 0" fill="none" stroke="#b0413e" stroke-width="0.8" stroke-linecap="round" />
	</g>
</svg>

<style>
	svg {
		display: block;
		inline-size: 100%;
		block-size: 100%;
	}
</style>
