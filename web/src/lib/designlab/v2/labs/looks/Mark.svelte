<script lang="ts" module>
	import CramMark from '#lib/dx/cram-mark.mjs';

	/** A mark's colours: the C from solid to the end of its dissolve, the exam dot, and the tile behind (tile only). */
	export type MarkColours = { stops: [string, string, string]; dot: string; tile?: string };

	/** cram-mark.mjs draws named schemes from its SCHEMES table; the lab draws its own colours under one spare name. */
	const M = CramMark as unknown as {
		SCHEMES: Record<'mark' | 'tile', Record<string, MarkColours>>;
		drawMark: (ctx: CanvasRenderingContext2D, o: { variant: 'mark' | 'tile'; scheme: string; px: number }) => void;
	};
</script>

<script lang="ts">
	/** The CRAM mark (the shared reference drawing) at `size` CSS px in any colours. */
	let { size, colours, variant = 'mark' }: { size: number; colours: MarkColours; variant?: 'mark' | 'tile' } = $props();

	let el = $state<HTMLCanvasElement>();

	$effect(() => {
		const c = el;
		if (!c) return;
		const px = Math.round(size * (devicePixelRatio || 1));
		c.width = px;
		c.height = px;
		const g = c.getContext('2d')!;
		M.SCHEMES[variant]['lab-looks'] = { ...colours };
		M.drawMark(g, { variant, scheme: 'lab-looks', px });
	});
</script>

<canvas bind:this={el} style:inline-size={`${size}px`} style:block-size={`${size}px`} aria-hidden="true"></canvas>

<style>
	canvas {
		display: block;
		flex: none;
	}
</style>
