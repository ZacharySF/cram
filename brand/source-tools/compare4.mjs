// Writes review-4/compare.json (round 4: the round-3 Reach C on the left, one variant per item on the right) and
// builds the page. Run after gen4.mjs and `render3.mjs --r4`: node tools/compare4.mjs
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { OPTIONS4 } from './gen4.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const T = path.join(os.homedir(), '.omp/agent/managed-skills/compare-review/template');
const DIR = path.join(ROOT, 'review-4');

const GROUP = { fixed: 'The fix', heavy: 'Shape', light: 'Shape', mouth: 'Shape', banded: 'Dither', dusk: 'Dither', dot: 'The exam', inverted: 'Tile and motion', lit: 'Tile and motion', motion: 'Tile and motion' };
const NOTES = {
	fixed: ['No seam at any size: the solid part and the jaw are one dither layer, so they share pixels.', 'At 16 px the mouth opens wider (104° instead of 90°), the jaw steps solid, checkerboard, sparse, and the ring sits clear of the C.', 'Every other variant is built on this fix.'],
	heavy: ['Closer in weight to Geist Bold, so the lockup feels like one piece.', 'The narrower mouth makes the C more closed; at 16 px it is the most solid of the set.'],
	light: ['The most modern-icon feel; the dither has less room, so the fade is shorter.', 'At 16 px the thinner stroke is still 3 px, the same as the fix.'],
	banded: ['The 512 px mark and the 16 px drawing now use the same three levels, so the mark looks the same at every size.'],
	dusk: ['The only variant with three colours. In mono it is identical to the fix.'],
	dot: ['Reads as "C." at 16 px; the dot is easier to see than a 1 px ring.', 'Loses the open "goal" of the ring.'],
	mouth: ['The most compact silhouette, good for square spaces like the app icon.', 'At 16 px the ring nearly touches the tips, on purpose.'],
	inverted: ['The strongest favicon: a coral square in a row of tabs is easy to find.', 'On light grounds the tile goes deeper coral; the mono versions keep the tile and knock the C out.'],
	lit: ['Only the app icon changes; the mark is the fix. Compare the app icon and dock panes with the other variants.'],
	motion: ['A still-frame proposal for a launch or loading moment: about 400 ms, cells switching on in Bayer order, the ring landing last with a dithered core for one frame.', 'Under reduced motion it would appear at once.']
};

const data = {
	config: {
		title: 'CRAM logo: Reach C',
		subtitle: 'Round 4: variations of Reach C, with its seam and its 16 px drawing fixed first. Geist Bold wordmark. Killed before this page: Upper jaw, Both tips (the C vanished at 16 px), Ring with a core (muddy), Square goal and Cut ends (the cut only showed on one tip).',
		left: { label: 'Reach C', detail: 'round 3', keep: 'Keep round 3', absent: 'Not in round 3' },
		right: { label: 'Variant', detail: '', take: 'Take variant', absent: 'Not in this variant' },
		groupBy: 'group',
		tags: ['group'],
		storageKey: 'compare-cram-logo-4',
		exportName: 'cram-logo-4-decisions'
	},
	items: OPTIONS4.map((o, i) => ({
		id: o.slug,
		title: o.name,
		summary: `${o.line}\n\nThe sheet shows the mark at 512 px actual size, light-ground colours, the app icon, mono white and mono ink at 128, then 128 and 64 px from the master and 32 and 16 px from its own 16 px drawing (actual size and enlarged) on dark and light, the Geist Bold lockup on both grounds, browser tabs and a 48 px dock. Files: \`options-4/${o.slug}/\`.`,
		notes: NOTES[o.slug],
		group: GROUP[o.slug],
		kind: 'changed',
		labels: ['Keep round 3', `Take ${o.name}`],
		left: { image: '../sheets-3/reach-c.png' },
		right: { image: `../sheets-4/${o.slug}.png`, label: o.name, detail: `variant ${i + 1} of ${OPTIONS4.length}` }
	}))
};

if (!fs.existsSync(path.join(DIR, 'index.html'))) execFileSync('node', [path.join(T, 'new.mjs'), DIR, '--title', data.config.title, '--left', 'Reach C', '--right', 'Variant'], { stdio: 'ignore' });
fs.writeFileSync(path.join(DIR, 'compare.json'), JSON.stringify(data, null, '\t') + '\n');
execFileSync('node', [path.join(T, 'build.mjs'), DIR, '--strict'], { stdio: 'inherit' });
