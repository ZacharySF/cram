<script lang="ts">
	/**
	 * A static, QR-looking code for the mocks: a 25×25 module grid with the three finder squares, the timing rows and
	 * a fixed pseudo-random fill (not scannable). Dark modules on a white quiet zone, `size` CSS px square.
	 */
	let { size = 160 }: { size?: number } = $props();

	const N = 25;
	const finder = (x: number, y: number) => (x < 8 && y < 8) || (x >= N - 8 && y < 8) || (x < 8 && y >= N - 8);
	const ring = (x: number, y: number, ox: number, oy: number) => {
		const dx = x - ox;
		const dy = y - oy;
		const m = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
		return m === 3 || m <= 1;
	};
	// LCG, fixed seed: the same code every render
	let s = 0x2f6b;
	const rnd = () => {
		s = (Math.imul(s, 1103515245) + 12345) >>> 0;
		return (s >>> 16) / 65536;
	};
	const cells: [number, number][] = [];
	for (let y = 0; y < N; y++)
		for (let x = 0; x < N; x++) {
			if (finder(x, y)) {
				const ox = x < 8 ? 0 : N - 7;
				const oy = y < 8 ? 0 : N - 7;
				if (x - ox >= 0 && x - ox < 7 && y - oy >= 0 && y - oy < 7 && ring(x, y, ox, oy)) cells.push([x, y]);
				continue;
			}
			const timing = (y === 6 || x === 6) && (x + y) % 2 === 0;
			const align = Math.max(Math.abs(x - 18), Math.abs(y - 18));
			if (align <= 2) {
				if (align !== 1) cells.push([x, y]);
				continue;
			}
			if (timing || (y !== 6 && x !== 6 && rnd() > 0.52)) cells.push([x, y]);
		}
</script>

<svg class="qr" width={size} height={size} viewBox="-2 -2 29 29" role="img" aria-label="QR code">
	<rect x="-2" y="-2" width="29" height="29" fill="#fff" />
	{#each cells as [x, y] (`${x},${y}`)}<rect {x} {y} width="1.02" height="1.02" fill="#0b0d12" />{/each}
</svg>

<style>
	.qr {
		display: block;
		flex: none;
		shape-rendering: crispEdges;
	}
</style>
