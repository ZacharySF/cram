// Writes review-3/compare.json (round 3: the Study map original on the left, one modern option per item on the right)
// and builds the page. Run after gen3.mjs and render3.mjs: node tools/compare3.mjs
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { OPTIONS3 } from './gen3.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const T = path.join(os.homedir(), '.omp/agent/managed-skills/compare-review/template');
const DIR = path.join(ROOT, 'review-3');

const C_GROUP = new Set(['reach-c', 'orbit-c', 'map-c']);
const NOTES = {
	map: ['The closest descendant of the Study map you liked: same three roles, now as discs, one ring and a single curve.', 'At 16 px the learning node becomes a ring that is half filled; the curve stays visible.'],
	rise: ['Symmetric and calm; the exam sits on top as the goal.', 'Reads a little like a molecule or a share icon out of context.'],
	track: ['The simplest of the six and the most legible at 16 px: a bar, a few dots, a ring.', 'The dither is a fade along one edge, so it reads as "fading memory" rather than decoration.', 'Wide rather than square, so it sits small inside the app icon.'],
	'reach-c': ['The C is the mastered part and its lower jaw dissolves; the exam sits in its mouth.', 'At 16 px the jaw becomes the same coral at low opacity.'],
	'orbit-c': ['The strongest C: one heavy stroke, coral to sky dither, ending in a dot. Works as a monogram and as an app icon.', 'At 16 px the dither becomes a clean coral and sky split.'],
	'map-c': ['The study map laid on a C, so it is both. The busiest of the six.', 'At 16 px the arc is dropped and three nodes on a C read as one by adjacency.']
};

const data = {
	config: {
		title: 'CRAM logo: modern',
		subtitle: 'Round 3: smooth vector marks with the Bayer dither as one accent. Each sheet tries two wordmarks: (a) Geist Pixel and (b) Geist Bold. Killed before this page: Link (two overlapping circles, too close to a payment-card logo) and Bridge (two squares on a diagonal; the dithered band read as noise).',
		left: { label: 'Study map', detail: 'round 1 original', keep: 'Keep the original', absent: 'Not in the original' },
		right: { label: 'Option', detail: '', take: 'Take option', absent: 'Not in this option' },
		groupBy: 'group',
		tags: ['group'],
		storageKey: 'compare-cram-logo-3',
		exportName: 'cram-logo-3-decisions'
	},
	items: OPTIONS3.map((o, i) => ({
		id: o.slug,
		title: o.name,
		summary: `${o.line}\n\nThe dither is real ordered dither now, the app's way: gapless Bayer cells on the output pixel grid (4 px cells at 512, 2 px at 128, 1 px at 64), masked by the vector shape. The sheet shows the mark at 512 px actual size, light-ground colours, the app icon, mono white and mono ink at 128, then 128 and 64 px from the master and 32 and 16 px from a separate 16 px drawing (actual size and enlarged) on dark and light, lockups with both wordmarks at 64 px, browser tabs and a 48 px dock. Every image is shown at its native size or an integer multiple. Files: \`options-3/${o.slug}/\`.`,
		notes: NOTES[o.slug],
		group: C_GROUP.has(o.slug) ? 'With the C' : 'Study map',
		kind: 'changed',
		labels: ['Keep the original', `Take ${o.name}`],
		left: { image: '../sheets/study-map.png' },
		right: { image: `../sheets-3/${o.slug}.png`, label: o.name, detail: `option ${i + 1} of ${OPTIONS3.length}` }
	}))
};

if (!fs.existsSync(path.join(DIR, 'index.html'))) execFileSync('node', [path.join(T, 'new.mjs'), DIR, '--title', data.config.title, '--left', 'Study map', '--right', 'Option'], { stdio: 'ignore' });
fs.writeFileSync(path.join(DIR, 'compare.json'), JSON.stringify(data, null, '\t') + '\n');
execFileSync('node', [path.join(T, 'build.mjs'), DIR, '--strict'], { stdio: 'inherit' });
