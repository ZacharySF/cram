/**
 * One burst of rainbow confetti over the whole window, for finding the Cat tutor: square dots snapped to a pixel
 * grid like the rest of the dither, thrown up from the bottom centre, falling for two seconds, then the canvas is
 * gone. It never takes a click.
 */
import { dpr } from '#lib/dx/dither.ts';

const LIFE = 2000;
const COUNT = 160;
const GRAVITY = 1400;

export function confetti(): void {
	const ratio = dpr();
	const W = innerWidth;
	const H = innerHeight;
	const c = document.createElement('canvas');
	c.className = 'cat-confetti';
	c.setAttribute('aria-hidden', 'true');
	c.width = Math.round(W * ratio);
	c.height = Math.round(H * ratio);
	Object.assign(c.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', zIndex: '200', pointerEvents: 'none', imageRendering: 'pixelated' });
	document.body.append(c);
	const g = c.getContext('2d')!;
	// the dither's pitch: a bit of confetti is 2 to 4 cells of 3 CSS px
	const cell = 3;
	const bits = Array.from({ length: COUNT }, (_, i) => {
		const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
		const speed = 700 + Math.random() * 700;
		return {
			x: W / 2 + (Math.random() - 0.5) * W * 0.3,
			y: H + 8,
			vx: Math.cos(angle) * speed,
			vy: Math.sin(angle) * speed * (H / 800),
			size: cell * (2 + Math.floor(Math.random() * 3)),
			hue: (i / COUNT) * 360,
			spin: Math.random() * Math.PI
		};
	});
	const start = performance.now();
	let last = start;
	const frame = (now: number) => {
		const t = now - start;
		const dt = Math.min(0.05, (now - last) / 1000);
		last = now;
		g.clearRect(0, 0, c.width, c.height);
		g.globalAlpha = t > LIFE - 400 ? Math.max(0, (LIFE - t) / 400) : 1;
		for (const b of bits) {
			b.vy += GRAVITY * dt;
			b.vx *= 0.99;
			b.x += b.vx * dt;
			b.y += b.vy * dt;
			b.spin += dt * 6;
			// a square seen turning: its width breathes, snapped to whole cells
			const w = Math.max(cell, Math.round((b.size * Math.abs(Math.cos(b.spin))) / cell) * cell);
			const x = Math.round(b.x / cell) * cell;
			const y = Math.round(b.y / cell) * cell;
			g.fillStyle = `oklch(0.78 0.16 ${b.hue})`;
			g.fillRect(x * ratio, y * ratio, w * ratio, b.size * ratio);
		}
		if (t < LIFE) requestAnimationFrame(frame);
		else c.remove();
	};
	requestAnimationFrame(frame);
}
