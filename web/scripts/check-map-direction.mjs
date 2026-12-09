// The unit map flows top→bottom (prerequisites above what they unlock); fail `pnpm check` if layout.ts drifts from it.
import { readFileSync } from 'node:fs';

const file = new URL('../src/lib/components/map/layout.ts', import.meta.url);
const src = readFileSync(file, 'utf8');
const dirs = [...src.matchAll(/rankdir:\s*['"](\w+)['"]/g)].map((m) => m[1]);
if (!dirs.length || dirs.some((d) => d !== 'TB')) {
	console.error(`check-map-direction: src/lib/components/map/layout.ts must lay the map out with rankdir: 'TB' (vertical), found ${dirs.length ? dirs.join(', ') : 'none'}`);
	process.exit(1);
}
