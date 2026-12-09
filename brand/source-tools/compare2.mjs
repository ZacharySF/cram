// Writes review-2/compare.json (round 2: the round-1 Study map on the left, one variant per item on the right) and
// builds the page. Run after gen2.mjs and `render.mjs 2`: node tools/compare2.mjs
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { OPTIONS2 } from './gen2.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const T = path.join(os.homedir(), '.omp/agent/managed-skills/compare-review/template');
const DIR = path.join(ROOT, 'review-2');

const GROUP = { 'node-c': 'Hybrids with the Dithered C', trail: 'Hybrids with the Dithered C', 'c-goal': 'Hybrids with the Dithered C' };
const NOTES = {
	converge: ['Three inputs make the "many units, one exam" idea plainer than two.', 'The target is the boldest exam of the set and stays clear at 16 px.'],
	flag: ['The finish flag is the most literal "exam day" of the set; the checks are Bayer-like at 2 px.', 'Corner-to-corner edges make it feel lighter and quicker than elbows.'],
	stairs: ['No tile, so it sits straight on any ground; ink turns dark on light grounds (mark-light.svg).', 'Also reads as a rising bar chart, which suits "recall going up".'],
	tree: ['Bottom to top, so the exam sits on top as the goal; the star is the only non-square shape in the set.', 'At 16 px the star is 5 px wide and still reads as a star.'],
	open: ['The same composition as the original, only bigger: the nodes gain about a third in size at 16 px.', 'Ink turns dark on light grounds (mark-light.svg).'],
	'node-c': ['Seven units on a grid form a C, so the map and the letter are one shape.', 'At 16 px it is a ring of small squares; the C opening carries the letter.'],
	trail: ['Fewer, bigger units than C of nodes, joined by dotted edges.', 'At 16 px the dots between units are single 2 px squares.'],
	'c-goal': ['The Dithered C keeps its ramp and dissolving terminals; the map is small and feeds it from the left.', 'At 16 px the C reads first and the two units read as a tail.']
};

const data = {
	config: {
		title: 'CRAM logo: study map',
		subtitle: 'Round 2. The round-1 Study map on the left, a variant on the right of each item. Killed before this page: round pixel-circle nodes and a three-in-a-row "fill levels" chain, both weak at 16 px.',
		left: { label: 'Study map', detail: 'round 1', keep: 'Keep the original', absent: 'Not in the original' },
		right: { label: 'Variant', detail: '', take: 'Take variant', absent: 'Not in this variant' },
		groupBy: 'group',
		tags: ['group'],
		storageKey: 'compare-cram-logo-2',
		exportName: 'cram-logo-2-decisions'
	},
	items: OPTIONS2.map((o, i) => ({
		id: o.slug,
		title: o.name,
		summary: `${o.line}\n\nThe sheet shows the 32 px grid master large, the mark with the Geist Pixel wordmark on dark and light grounds, 64, 32 and 16 px at actual size and enlarged (16 and 32 use a separate hand-tuned 16 px drawing), and a browser tab with the favicon. Files: \`options-2/${o.slug}/\`.`,
		notes: NOTES[o.slug],
		group: GROUP[o.slug] || 'Study map variants',
		kind: 'changed',
		labels: ['Keep the original', `Take ${o.name}`],
		left: { image: '../sheets/study-map.png' },
		right: { image: `../sheets-2/${o.slug}.png`, label: o.name, detail: `variant ${i + 1} of ${OPTIONS2.length}${o.frameless ? ', no tile' : ''}` }
	}))
};

if (!fs.existsSync(path.join(DIR, 'index.html'))) execFileSync('node', [path.join(T, 'new.mjs'), DIR, '--title', data.config.title, '--left', 'Study map', '--right', 'Variant'], { stdio: 'ignore' });
fs.writeFileSync(path.join(DIR, 'compare.json'), JSON.stringify(data, null, '\t') + '\n');
execFileSync('node', [path.join(T, 'build.mjs'), DIR, '--strict'], { stdio: 'inherit' });
