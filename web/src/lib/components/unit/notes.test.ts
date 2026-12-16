// node --test: a unit's notes (notes.ts): the block grammar the writer writes in (the server reads the same,
// crates/cram-core/src/notes.rs), citations into the reader, and how far a worked example is revealed
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { citations, coverage, linkCitations, parseNotes, partAnchor, shownSteps, type Notes } from './notes.ts';

const NOTES = `A short lead.

## The idea {goals 1}

Differentiate both sides and treat $y$ as a function of $x$ [p. 209](source:S1?page=241 "the method of implicit differentiation").

\`\`\`figure
{"x": [-6, 6], "items": [{"type": "circle", "center": [0, 0], "r": 5}]}
\`\`\`

## Tangent line at a point {goals 2, 3}

:::example Find the tangent to $x^2 + y^2 = 25$ at $(3, 4)$.
1. $2x + 2yy' = 0$ — differentiate both sides
2. $y' = -x/y$
   $$y' = -\\tfrac{3}{4}$$
3. $y - 4 = -\\tfrac34(x - 3)$ — point-slope form
:::

:::order The method
1. Differentiate both sides
2. Collect the $y'$ terms
3. Factor and divide
:::

:::explain Why does every $y$-term pick up a $y'$?
- $y$ is a function of $x$
- the chain rule
:::

## Pass by value {goal 3}

:::predict cpp
\`\`\`cpp
void bump(int n) { n++; }
int main() { int a = 4; bump(a); std::cout << a; }
\`\`\`
:::output
4
:::why
\`bump\` got a copy of \`a\`.
:::
`;

function parsed(body: string): Notes {
	const r = parseNotes(body);
	if (!r.ok) throw new Error(r.error);
	return r.notes;
}

function error(body: string): string {
	const r = parseNotes(body);
	assert.equal(r.ok, false, 'should not parse');
	return r.ok ? '' : r.error;
}

test('notes parse into parts and blocks, as the server reads them', () => {
	const n = parsed(NOTES);
	assert.equal(n.lead, 'A short lead.');
	assert.deepEqual(
		n.parts.map((p) => [p.title, p.goals]),
		[
			['The idea', [1]],
			['Tangent line at a point', [2, 3]],
			['Pass by value', [3]]
		]
	);
	const idea = n.parts[0].blocks;
	assert.equal(idea[0].kind, 'text');
	assert.ok(idea[0].kind === 'text' && idea[0].text.startsWith('Differentiate both sides'));
	assert.ok(idea[1].kind === 'figure' && idea[1].src.includes('circle'));
	const ex = n.parts[1].blocks[0];
	assert.ok(ex.kind === 'example');
	assert.equal(ex.problem, 'Find the tangent to $x^2 + y^2 = 25$ at $(3, 4)$.');
	assert.deepEqual(ex.steps[0], { work: "$2x + 2yy' = 0$", why: 'differentiate both sides' });
	assert.deepEqual(ex.steps[1], { work: "$y' = -x/y$\n$$y' = -\\tfrac{3}{4}$$", why: '' });
	assert.equal(ex.steps.length, 3);
	const order = n.parts[1].blocks[1];
	assert.ok(order.kind === 'order' && order.title === 'The method' && order.steps.length === 3);
	const explain = n.parts[1].blocks[2];
	assert.ok(explain.kind === 'explain');
	assert.equal(explain.prompt, "Why does every $y$-term pick up a $y'$?");
	assert.deepEqual(explain.points, ['$y$ is a function of $x$', 'the chain rule']);
	const predict = n.parts[2].blocks[0];
	assert.ok(predict.kind === 'predict');
	assert.equal(predict.lang, 'cpp');
	assert.ok(predict.code.startsWith('void bump(int n)') && predict.code.endsWith('std::cout << a; }'));
	assert.deepEqual([predict.output, predict.why], ['4', '`bump` got a copy of `a`.']);
});

test('a fence hides block markers and headings', () => {
	const n = parsed('## A\n\n```text\n:::\n## not a part\n```\n');
	assert.equal(n.parts.length, 1);
	const b = n.parts[0].blocks[0];
	assert.ok(b.kind === 'text' && b.text.includes('## not a part'));
});

test('broken notes say what to fix', () => {
	assert.match(error('Just prose.'), /no parts/);
	assert.match(error('## A {goals one}\nx'), /\{goals 1, 2\}/);
	assert.match(error('## A {goals 0}\nx'), /\{goals 1, 2\}/);
	assert.match(error('## A\n:::example Find it\nJust prose.\n:::'), /numbered steps/);
	assert.match(error('## A\n:::example Find it\n1. Step.\n'), /never closed/);
	assert.match(error('## A\n:::example\n1. Step.\n:::'), /problem/);
	assert.match(error('## A\n:::order M\n1. Only one\n:::'), /two steps/);
	assert.match(error('## A\n:::explain Why?\nNo points.\n:::'), /key points/);
	assert.match(error('## A\n:::predict\n```cpp\nint x;\n```\n:::'), /:::output/);
	assert.match(error('## A\n:::predict\n:::output\n4\n:::'), /code/);
	assert.match(error('## A\n:::example A\n1. x\n:::order B\n'), /inside another/);
	assert.match(error('## A\n:::\n'), /closes no block/);
	assert.match(error('## A\n:::note\nhi\n:::'), /isn't a block/);
	assert.match(error(':::order M\n1. a\n2. b\n:::\n## A\nx'), /before the first part/);
	assert.match(error('## A\n\nx\n\n:::example\n'), /^Line 5/);
});

test('citations carry their page and quote, and open the reader at that page', () => {
	const md = 'One [p. 209](source:S1?page=241 "the method (of) [it]"), two [p. 210](source:S1?page=242), the key [sheet](source:KEY) and [web](https://x.y).';
	assert.deepEqual(citations(md), [
		{ label: 'p. 209', sourceId: 'S1', page: 241, quote: 'the method (of) [it]' },
		{ label: 'p. 210', sourceId: 'S1', page: 242, quote: '' },
		{ label: 'sheet', sourceId: 'KEY', page: null, quote: '' }
	]);
	assert.equal(
		linkCitations(md, 'c 1'),
		'One [p. 209](/c/c%201/sources/S1?page=241 "the method (of) [it]"), two [p. 210](/c/c%201/sources/S1?page=242), the key [sheet](/c/c%201/sources/KEY) and [web](https://x.y).'
	);
});

test('a worked example shows every step, or in Interactive notes one more each time', () => {
	assert.equal(shownSteps('detailed', undefined, 4), 4);
	assert.equal(shownSteps('summary', 1, 4), 4);
	assert.equal(shownSteps('interactive', undefined, 4), 1);
	assert.equal(shownSteps('interactive', 3, 4), 3);
	assert.equal(shownSteps('interactive', 9, 4), 4);
	assert.equal(shownSteps('interactive', 0, 4), 1);
});

test('parts get anchors of their own, and coverage counts the goals with a part', () => {
	assert.equal(partAnchor(0, 'The idea'), 'notes-1-the-idea');
	assert.equal(partAnchor(2, 'dy/dx: Tangent lines!'), 'notes-3-dy-dx-tangent-lines');
	assert.deepEqual(coverage({ goals: ['a', 'b', 'c'], covered: [1, 3] } as never), { covered: 2, total: 3, line: 'Covers 2/3 goals' });
	assert.deepEqual(coverage({ goals: ['a'], covered: [1] } as never), { covered: 1, total: 1, line: 'Covers 1/1 goal' });
});
