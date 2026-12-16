<script lang="ts" module>
	export type MotionMode = 'still' | 'twinkle' | 'drift' | 'pointer' | 'shooting';
</script>

<script lang="ts">
	import { reducedMotion } from '#lib/dx/dither.ts';
	import { toRgb } from './Backdrop.svelte';
	import { starList } from './paint.ts';
	import { look, paintColours, themeOf, themeStyle } from './themes.svelte.ts';

	/**
	 * The sky moving one way, live. Every star sits on one of three depths; drift and pointer move the near ones more.
	 * In an option card there is no pointer, so "follows the pointer" follows a pretend one circling slowly. Reduced
	 * motion shows it still, and says so.
	 */
	let { mode }: { mode: MotionMode } = $props();

	const t = $derived(themeOf(look.theme));
	let el = $state<HTMLCanvasElement>();
	let root = $state<HTMLElement>();
	let w = $state(0);
	let h = $state(0);
	let still = $state(false);

	$effect(() => {
		const c = el;
		const box = root;
		const css = paintColours(t);
		const m = mode;
		if (!c || !box || !w || !h) return;
		const frozen = m !== 'still' && reducedMotion();
		still = frozen;
		const r = devicePixelRatio || 1;
		const unit = Math.max(1, Math.round(r));
		c.width = Math.round(w * r);
		c.height = Math.round(h * r);
		const g = c.getContext('2d', { alpha: false })!;
		const col = toRgb(css);
		const rgb = (k: readonly number[], a: number) => `rgba(${k[0]},${k[1]},${k[2]},${a})`;
		const tints = [col.ink, col.accent, col.chat];
		// a margin of sky around the window, so drifting and leaning never show an edge
		const pad = 40;
		const list = starList(w + 2 * pad, h + 2 * pad, { cell: 40, bright: 0.05 }).map((s, i) => ({
			...s,
			x: s.x - pad,
			y: s.y - pad,
			depth: [0.35, 0.65, 1][i % 3],
			phase: (i * 2.399) % (Math.PI * 2),
			speed: 0.5 + ((i * 0.618) % 1)
		}));
		const fake = !!box.closest('[inert]');
		let aim = { x: 0, y: 0 };
		let at = { x: 0, y: 0 };
		const onMove = (e: PointerEvent) => {
			const b = box.getBoundingClientRect();
			aim = { x: (e.clientX - b.left) / b.width - 0.5, y: (e.clientY - b.top) / b.height - 0.5 };
		};
		if (m === 'pointer' && !fake) box.addEventListener('pointermove', onMove);

		const draw = (ms: number) => {
			const s = ms / 1000;
			g.fillStyle = rgb(col.ground, 1);
			g.fillRect(0, 0, c.width, c.height);
			if (m === 'pointer') {
				if (fake) aim = { x: 0.4 * Math.cos(s * 0.6), y: 0.3 * Math.sin(s * 0.9) };
				at = { x: at.x + (aim.x - at.x) * 0.06, y: at.y + (aim.y - at.y) * 0.06 };
			}
			for (const st of list) {
				let x = st.x;
				let y = st.y;
				let a = Math.min(1, st.a * 1.6);
				if (m === 'twinkle') a *= 0.55 + 0.45 * Math.sin(s * st.speed * 1.4 + st.phase);
				if (m === 'drift') x = ((((x + pad + s * 6 * st.depth) % (w + 2 * pad)) + w + 2 * pad) % (w + 2 * pad)) - pad;
				if (m === 'pointer') {
					x -= at.x * 36 * st.depth;
					y -= at.y * 24 * st.depth;
				}
				const k = tints[st.tint];
				const px = Math.round(x * r);
				const py = Math.round(y * r);
				g.fillStyle = rgb(k, a);
				g.fillRect(px, py, unit, unit);
				if (st.halo) {
					g.fillStyle = rgb(k, a * 0.5);
					g.fillRect(px - unit, py, unit, unit);
					g.fillRect(px + unit, py, unit, unit);
					g.fillRect(px, py - unit, unit, unit);
					g.fillRect(px, py + unit, unit, unit);
				}
			}
			if (m === 'shooting') {
				// one shooting star every 6 s in the preview (every few minutes in the app), 0.7 s long
				const cyc = s % 6;
				if (cyc < 0.7) {
					const p = cyc / 0.7;
					const n = Math.floor(s / 6);
					const x0 = w * (0.15 + ((n * 0.37) % 0.5));
					const y0 = h * 0.12;
					for (let i = 0; i < 26; i++) {
						const q = p - i * 0.012;
						if (q < 0) break;
						g.fillStyle = rgb(col.ink, (1 - i / 26) * (1 - p * 0.6));
						g.fillRect(Math.round((x0 + q * w * 0.35) * r), Math.round((y0 + q * h * 0.3) * r), unit, unit);
					}
				}
			}
		};

		if (m === 'still' || frozen) {
			draw(0);
			return () => box.removeEventListener('pointermove', onMove);
		}
		let raf = 0;
		let on = true;
		const loop = (ms: number) => {
			draw(ms);
			raf = on ? requestAnimationFrame(loop) : 0;
		};
		// paused while scrolled out of sight
		const io = new IntersectionObserver(([e]) => {
			on = e.isIntersecting;
			if (on && !raf) raf = requestAnimationFrame(loop);
		});
		io.observe(c);
		return () => {
			on = false;
			cancelAnimationFrame(raf);
			io.disconnect();
			box.removeEventListener('pointermove', onMove);
		};
	});
</script>

<div class="dx motion" style={themeStyle(t)} bind:this={root} bind:clientWidth={w} bind:clientHeight={h}>
	<canvas bind:this={el} aria-hidden="true"></canvas>
	<div class="pane">
		<p>What are we studying today?</p>
		<span>Ask the tutor, or pick a course…</span>
	</div>
	{#if still}<p class="note dx-mono">Reduced motion is on, so this stays still</p>{/if}
</div>

<style>
	.motion {
		position: relative;
		block-size: 100%;
		overflow: hidden;
		background: var(--dx-ground);
		color: var(--dx-ink);
		font-family: var(--dx-sans);
	}
	canvas {
		position: absolute;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
	}
	.pane {
		position: absolute;
		inset: 50% auto auto 50%;
		translate: -50% -50%;
		display: grid;
		gap: 10px;
		justify-items: center;
		inline-size: min(360px, 80%);
	}
	.pane p {
		font-size: 17px;
		font-weight: 500;
	}
	.pane span {
		inline-size: 100%;
		padding: 8px 10px;
		font-size: 12px;
		color: var(--dx-ink-3);
		background: var(--dx-pane);
		border: 1px solid var(--dx-line-2);
		border-radius: var(--dx-r);
	}
	.note {
		position: absolute;
		inset: auto 8px 8px auto;
		font-size: 11px;
		color: var(--dx-ink-3);
	}
</style>
