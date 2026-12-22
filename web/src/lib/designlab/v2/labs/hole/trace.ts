/**
 * The black hole's sight lines, as lib/dx/blackhole.ts traces them, copied here so the lab's mocks stay as they are
 * while the real sky changes: the orbit equation of light round a Schwarzschild hole (M = 1), traced from the viewer
 * in through the first three crossings of the disk's plane, or until it falls in or leaves. On top of what the sky
 * needs, a ray that leaves says how far it was bent (`bend`), so the mocks can show the starlight behind it bent too.
 */

/** The radius of the shadow, in M: rays closer to the centre than this fall in. */
export const B_C = 3 * Math.sqrt(3);

export const DISK = {
	/** how far it opens toward us, in radians */
	tilt: 0.18,
	/** how far its long axis turns up to the right, in radians */
	roll: 0.05,
	/** its inner and outer edges, in M */
	inner: 6,
	outer: 19.5
};

/** How far it reaches from its centre across (`w`) and up (`h`), in shadow radii. */
export const REACH = { w: 4, h: 2.3 };

const sT = Math.sin(DISK.tilt);
const cT = Math.cos(DISK.tilt);
const sR = Math.sin(DISK.roll);
const cR = Math.cos(DISK.roll);

/** Where a sight line crosses the disk: the radius, the angle round it, the light's shift `g`, and whether the ray had
 * already crossed the disk's plane once, wound round behind the hole. */
export type DiskHit = { r: number; theta: number; g: number; behind: boolean };

/** What one sight line meets: whether it falls in, the first place it crosses the disk, and, if it leaves, how far
 * it was bent on the way, in radians (Infinity when it falls in). */
export type RayHit = { falls: boolean; disk: DiskHit | null; bend: number };

/** The orbit equation of light, u'' = 3u² − u, one fourth-order Runge-Kutta step of `h` from (u, u'). */
function step(u: number, w: number, h: number): [number, number] {
	const k1u = w;
	const k1w = 3 * u * u - u;
	let uu = u + (h / 2) * k1u;
	const k2u = w + (h / 2) * k1w;
	const k2w = 3 * uu * uu - uu;
	uu = u + (h / 2) * k2u;
	const k3u = w + (h / 2) * k2w;
	const k3w = 3 * uu * uu - uu;
	uu = u + h * k3u;
	const k4u = w + h * k3w;
	const k4w = 3 * uu * uu - uu;
	return [u + (h / 6) * (k1u + 2 * k2u + 2 * k3u + k4u), w + (h / 6) * (k1w + 2 * k2w + 2 * k3w + k4w)];
}

/** The step the rays are traced in, in radians round the hole. */
const H = 0.02;

/** What the sight line through (`X`, `Y`) meets, in M from the hole's centre on screen (y up). */
export function traceRay(X: number, Y: number): RayHit {
	const a = X * cR + Y * sR;
	const v = -X * sR + Y * cR;
	const b = Math.hypot(a, v);
	if (b === 0) return { falls: true, disk: null, bend: Infinity };
	const ea = a / b;
	const ev = v / b;
	let psi0 = Math.atan2(-sT, ev * cT);
	if (psi0 <= 0) psi0 += Math.PI;
	let u = 0;
	let w = 1 / b;
	let psi = 0;
	let cross = psi0;
	let disk: DiskHit | null = null;
	let crossings = 0;
	while (psi < 4 * Math.PI) {
		while (!disk && crossings < 3 && cross <= psi + H) {
			const [cu, cw] = step(u, w, cross - psi);
			crossings++;
			if (cu > 0) {
				const r = 1 / cu;
				if (r >= DISK.inner && r <= DISK.outer) disk = { ...hitAt(r, cw, cross, ea, ev), behind: crossings > 1 };
			}
			cross += Math.PI;
		}
		const [nu, nw] = step(u, w, H);
		if (nu > 0.5) return { falls: true, disk, bend: Infinity };
		if (nu < 0) {
			// out again where u comes back to 0, a straight line turned by π if nothing bent it
			const out = psi + (H * u) / (u - nu);
			return { falls: false, disk, bend: out - Math.PI };
		}
		u = nu;
		w = nw;
		psi += H;
	}
	return { falls: false, disk, bend: 3 * Math.PI };
}

/** How far a sight line passing `b` M from the centre is bent, in radians (Infinity if it falls in). */
export function bendAt(b: number): number {
	return traceRay(b, 0).bend;
}

/** The disk where a ray crosses it at `r`, its u' `w`, `psi` round the hole in the plane of (`ea`, `ev`) on screen. */
function hitAt(r: number, w: number, psi: number, ea: number, ev: number): Omit<DiskHit, 'behind'> {
	const s = Math.sin(psi);
	const c = Math.cos(psi);
	const pv = r * s * ev;
	const pz = r * c;
	const theta = Math.atan2(-pv * sT + pz * cT, r * s * ea);
	const dr = -w * r * r;
	let ka = -(dr * s * ea + r * c * ea);
	let kv = -(dr * s * ev + r * c * ev);
	let kz = -(dr * c - r * s);
	const kl = Math.hypot(ka, kv, kz);
	ka /= kl;
	kv /= kl;
	kz /= kl;
	// the gas goes round so that its left side comes toward us
	const along = Math.sin(theta) * ka - Math.cos(theta) * (-kv * sT + kz * cT);
	const speed = Math.sqrt(1 / (r - 2));
	const g = (Math.sqrt(1 - 2 / r) * Math.sqrt(1 - speed * speed)) / (1 - speed * along);
	return { r, theta, g };
}
