<script lang="ts">
	import { untrack } from 'svelte';
	import Button from '#lib/dx/Button.svelte';
	import Sheet from '#lib/dx/Sheet.svelte';
	import Slider from '#lib/dx/Slider.svelte';

	/**
	 * Placing a chosen picture in the round face: the picture under a circle, dragged (or moved with the arrow keys) to
	 * position it and zoomed with the slider (or the wheel, + and −). Save hands back a 512×512 WebP of what the
	 * circle's square shows (JPEG where the browser can't write WebP); the circle itself is drawn by the faces.
	 */
	let { file, onsave, oncancel }: { file: Blob; onsave: (photo: Blob) => void; oncancel: () => void } = $props();

	const OUT = 512;
	const MAX_ZOOM = 4;

	let img = $state<HTMLImageElement | null>(null);
	let failed = $state(false);
	let saving = $state(false);
	/** The stage's width in CSS pixels (it is square). */
	let view = $state(0);
	let zoom = $state(1);
	/** The picture's point under the middle of the circle, in its own pixels. */
	let cx = $state(0);
	let cy = $state(0);

	$effect(() => {
		const url = URL.createObjectURL(file);
		const next = new Image();
		next.onload = () => {
			img = next;
			zoom = 1;
			cx = next.naturalWidth / 2;
			cy = next.naturalHeight / 2;
		};
		next.onerror = () => (failed = true);
		next.src = url;
		return () => URL.revokeObjectURL(url);
	});

	const w = $derived(img?.naturalWidth ?? 1);
	const h = $derived(img?.naturalHeight ?? 1);
	/** Screen pixels per picture pixel: at zoom 1 the short side just fills the circle. */
	const scale = $derived(((view || 1) / Math.min(w, h)) * zoom);

	/** Keeps the circle's square inside the picture. */
	function place(x: number, y: number) {
		const half = view / 2 / scale;
		cx = Math.min(Math.max(x, half), w - half);
		cy = Math.min(Math.max(y, half), h - half);
	}
	// zooming out (or the stage resizing) pulls the picture back over the circle
	$effect(() => {
		void scale;
		if (img) untrack(() => place(cx, cy));
	});

	let drag = $state<{ id: number; x: number; y: number } | null>(null);
	function down(e: PointerEvent) {
		if (!img || drag) return;
		drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}
	function move(e: PointerEvent) {
		if (drag?.id !== e.pointerId) return;
		place(cx - (e.clientX - drag.x) / scale, cy - (e.clientY - drag.y) / scale);
		drag = { ...drag, x: e.clientX, y: e.clientY };
	}
	function up(e: PointerEvent) {
		if (drag?.id === e.pointerId) drag = null;
	}
	function zoomBy(d: number) {
		zoom = Math.min(MAX_ZOOM, Math.max(1, Math.round((zoom + d) * 100) / 100));
	}
	function wheel(e: WheelEvent) {
		e.preventDefault();
		zoomBy(-e.deltaY / 500);
	}
	function key(e: KeyboardEvent) {
		const step = (e.shiftKey ? 40 : 10) / scale;
		const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
		if (moves[e.key]) place(cx + moves[e.key][0], cy + moves[e.key][1]);
		else if (e.key === '+' || e.key === '=') zoomBy(0.1);
		else if (e.key === '-') zoomBy(-0.1);
		else return;
		e.preventDefault();
	}

	function encode(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
		const { promise, resolve } = Promise.withResolvers<Blob | null>();
		canvas.toBlob(resolve, type, 0.9);
		return promise;
	}

	async function save() {
		if (!img || saving) return;
		saving = true;
		const side = view / scale;
		const canvas = document.createElement('canvas');
		canvas.width = canvas.height = OUT;
		const draw = (ground: string | null) => {
			const g = canvas.getContext('2d');
			if (!g || !img) return;
			g.clearRect(0, 0, OUT, OUT);
			if (ground) {
				g.fillStyle = ground;
				g.fillRect(0, 0, OUT, OUT);
			}
			g.imageSmoothingQuality = 'high';
			g.drawImage(img, cx - side / 2, cy - side / 2, side, side, 0, 0, OUT, OUT);
		};
		draw(null);
		let photo = await encode(canvas, 'image/webp');
		// browsers that can't write WebP hand back a PNG: JPEG is far smaller (and has no see-through, so white under)
		if (photo?.type !== 'image/webp') {
			draw('#fff');
			photo = await encode(canvas, 'image/jpeg');
		}
		saving = false;
		if (photo) onsave(photo);
		else failed = true;
	}

	const pct = (v: number) => `${Math.round(v * 100)}%`;
</script>

<Sheet title="Your photo" about="Drag the picture to place it in the circle; zoom with the slider." onclose={oncancel} width={440}>
	{#if failed}
		<p class="dx-error" role="alert">That picture couldn’t be opened here. Try a PNG, JPEG or WebP photo.</p>
	{:else}
		<div class="crop">
			<!-- a picture you move: arrow keys and +/− do what dragging and the slider do -->
			<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
			<div
				class="stage"
				class:grabbing={!!drag}
				bind:clientWidth={view}
				role="img"
				aria-label="The photo in the circle. Arrow keys move it, plus and minus zoom."
				tabindex="0"
				onpointerdown={down}
				onpointermove={move}
				onpointerup={up}
				onpointercancel={up}
				onwheel={wheel}
				onkeydown={key}
			>
				{#if img}
					<img
						src={img.src}
						alt=""
						draggable="false"
						style:inline-size={`${w * scale}px`}
						style:block-size={`${h * scale}px`}
						style:transform={`translate(${view / 2 - cx * scale}px, ${view / 2 - cy * scale}px)`}
					/>
				{/if}
				<span class="mask" aria-hidden="true"></span>
			</div>
			<Slider bind:value={zoom} min={1} max={MAX_ZOOM} step={0.01} label="Zoom" format={pct} />
		</div>
	{/if}
	{#snippet footer()}
		<Button variant="quiet" onclick={oncancel} disabled={saving}>Cancel</Button>
		{#if !failed}<Button variant="primary" onclick={save} busy={saving} disabled={!img}>Save</Button>{/if}
	{/snippet}
</Sheet>

<style>
	.crop {
		display: grid;
		justify-items: center;
		gap: 14px;
	}
	.crop :global(.slider) {
		inline-size: min(320px, 100%);
	}
	.stage {
		position: relative;
		inline-size: min(320px, 100%);
		aspect-ratio: 1;
		overflow: hidden;
		border-radius: var(--dx-r);
		background: var(--dx-sunk);
		cursor: grab;
		touch-action: none;
		user-select: none;
		outline: none;
	}
	.stage:focus-visible {
		box-shadow: 0 0 0 2px var(--dx-accent-ink, var(--dx-ink));
	}
	.stage.grabbing {
		cursor: grabbing;
	}
	img {
		position: absolute;
		inset-block-start: 0;
		inset-inline-start: 0;
		max-inline-size: none;
		transform-origin: 0 0;
		pointer-events: none;
	}
	/* the circle the face shows; outside it dims */
	.mask {
		position: absolute;
		inset: 0;
		border-radius: inherit;
		background: radial-gradient(circle closest-side, transparent calc(100% - 1px), color-mix(in srgb, var(--dx-ground) 68%, transparent) 100%);
		pointer-events: none;
	}
	.mask::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 999px;
		box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--dx-ink) 70%, transparent);
	}
	.dx-error {
		margin: 0;
	}
</style>
