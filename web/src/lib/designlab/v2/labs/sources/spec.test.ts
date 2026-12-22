// node --test: the Sources section is well formed, and each question changes one part of the page and nothing else
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sectionProblems } from '../../check.ts';
import { BASE, sourcesSection, type Spec } from './spec.ts';

const s = sourcesSection((() => {}) as never);

test('the lab finds nothing wrong with it', () => {
	assert.deepEqual(sectionProblems(s, 'sources'), []);
});

test('five to seven questions of three to five options, one recommended each, every one a whole page', () => {
	assert.ok(s.questions.length >= 5 && s.questions.length <= 7, `${s.questions.length} questions`);
	for (const q of s.questions) {
		assert.ok(q.options.length >= 3 && q.options.length <= 5, `${q.id}: ${q.options.length} options`);
		assert.equal(q.options.filter((o) => o.recommended).length, 1, `${q.id}: one recommended`);
		assert.deepEqual(q.canvas, { width: 1400, height: 900 }, `${q.id}: canvas`);
	}
});

test('each question changes only its own part of the page, and no two options draw the same page', () => {
	for (const q of s.questions) {
		const part = q.id as keyof Spec;
		assert.ok(part in BASE, `${q.id}: is named for the part it changes`);
		const seen = new Set<string>();
		for (const o of q.options) {
			const spec = o.props as Spec;
			for (const k of Object.keys(BASE) as (keyof Spec)[]) if (k !== part) assert.equal(spec[k], BASE[k], `${q.id} · ${o.id} changes ${k} too`);
			const key = JSON.stringify(spec);
			assert.ok(!seen.has(key), `${q.id} · ${o.id} draws the same page as another option`);
			seen.add(key);
		}
	}
});
