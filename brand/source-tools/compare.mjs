// Writes review/compare.json (one item per option: the current look on the left, the option on the right) and builds
// the page with the compare-review template. Run after render.mjs: node tools/compare.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import { OPTIONS } from './gen.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const T = path.join(os.homedir(), '.omp/agent/managed-skills/compare-review/template');

const NOTES = {
	'recall-curve': [
		'Closest to the product story and to the README hero, so the logo and the hero would rhyme.',
		'At 16 px the three teeth still read as a rising and falling line; out of context it could pass for a chart icon.'
	],
	deck: [
		'The cleanest silhouette of the six at 16 px: a solid square and two nested L shapes.',
		'Reads as cards or panes more than as memory, and stacked squares are also a common "layers" or "copy" icon.'
	],
	brain: [
		'The most literal "memory" read; at 16 px the outline and stem survive, the folds turn to texture.',
		'Brains are a common study-app mark, so it is the least distinctive of the six.'
	],
	'dithered-c': [
		'The most monogram-like and the closest relative of the pixel wordmark; at 16 px it becomes three solid colour bands that still read as a C.',
		'Says the least about what CRAM does.'
	],
	hourglass: [
		'Instantly reads as time before a deadline, which is what cramming is; crisp at 16 px.',
		'In interfaces an hourglass also means "loading, please wait", which is not a feeling a study tool wants to own.'
	],
	'study-map': [
		'Says "units that lead to the exam", the map at the centre of CRAM, and the whole shape points forward.',
		'Pixel clean at 16 px but abstract: without context it may read as a flowchart or connector icon.'
	]
};

const data = {
	config: {
		title: 'CRAM logo',
		subtitle: 'Six directions for a mark, each next to today\'s wordmark. Take the ones worth pursuing and say what to change; marks on the images work too.',
		left: { label: 'Current', detail: 'pixel wordmark + 16 px favicon', keep: 'Keep current', absent: 'Not in the current look' },
		right: { label: 'Option', detail: '', take: 'Take option', absent: 'Not in this option' },
		groupBy: 'group',
		tags: ['group'],
		storageKey: 'compare-cram-logo',
		exportName: 'cram-logo-decisions'
	},
	items: OPTIONS.map((o, i) => ({
		id: o.slug,
		title: o.name,
		summary: `${o.line}\n\nEach sheet shows the 32 px grid master large, the mark with the Geist Pixel wordmark on dark and light grounds, the 64, 32 and 16 px renders at actual size and enlarged (16 and 32 use a separate hand-tuned 16 px drawing), and a browser tab with the favicon. Files: \`options/${o.slug}/\`.`,
		notes: NOTES[o.slug],
		group: 'Marks',
		kind: 'changed',
		labels: ['Keep current', `Take ${o.name}`],
		left: { image: '../sheets/current.png' },
		right: { image: `../sheets/${o.slug}.png`, label: o.name, detail: `option ${i + 1} of ${OPTIONS.length}` }
	}))
};

fs.writeFileSync(path.join(ROOT, 'review/compare.json'), JSON.stringify(data, null, '\t') + '\n');
execFileSync('node', [path.join(T, 'build.mjs'), path.join(ROOT, 'review'), '--strict'], { stdio: 'inherit' });
