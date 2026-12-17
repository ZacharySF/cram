// node --test: the interactive notes blocks (blocks.ts): predict-the-output's comparison, steps in order's shuffle
// and taps
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sameOutput, shuffled, tap, type OrderState } from './blocks.ts';

test('a prediction matches when only spacing, line endings and blank edges differ', () => {
	assert.ok(sameOutput('4', '4'));
	assert.ok(sameOutput('  4 \n', '4'));
	assert.ok(sameOutput('a  =\t5\r\nb = 6\n\n', 'a = 5\nb = 6'));
	assert.ok(sameOutput('\n\nHello, world!', 'Hello, world!\n'));
});

test('a prediction misses on different text, case, or line breaks', () => {
	assert.ok(!sameOutput('5', '4'));
	assert.ok(!sameOutput('hello', 'Hello'));
	assert.ok(!sameOutput('4 5', '4\n5'));
	assert.ok(!sameOutput('4\n\n5', '4\n5'));
	assert.ok(!sameOutput('45', '4 5'));
	assert.ok(!sameOutput('', '4'));
	assert.ok(!sameOutput('   ', '0'));
});

const isPermutation = (order: number[], n: number) => [...order].sort((a, b) => a - b).every((v, i) => v === i) && order.length === n;

test('steps are shuffled the same way every time, and never left in their right order', () => {
	const words = ['Differentiate', 'Collect', 'Factor', 'Divide', 'Check', 'Substitute', 'Simplify', 'Plug in', 'Solve', 'Write'];
	let differs = false;
	let first: number[] | null = null;
	for (let n = 2; n <= words.length; n++) {
		for (let k = 0; k < 40; k++) {
			const steps = Array.from({ length: n }, (_, i) => `${words[(i + k) % words.length]} ${k}-${i}`);
			const order = shuffled(steps);
			assert.ok(isPermutation(order, n), `${steps}: ${order}`);
			assert.ok(order.some((v, i) => v !== i), `${steps} came back in order`);
			assert.deepEqual(shuffled([...steps]), order, 'the same steps, the same order');
			if (n === 4) {
				first ??= order;
				if (order.join() !== first.join()) differs = true;
			}
		}
	}
	assert.ok(differs, 'different steps get different orders');
	assert.deepEqual(shuffled(['only']), [0]);
});

test('tapping steps: the next right one is placed, a wrong one is marked and places nothing', () => {
	let s: OrderState = { placed: [], wrong: null };
	s = tap(s, 2);
	assert.deepEqual(s, { placed: [], wrong: 2 });
	s = tap(s, 0);
	assert.deepEqual(s, { placed: [0], wrong: null });
	s = tap(s, 0);
	assert.deepEqual(s, { placed: [0], wrong: null }, 'a placed step does nothing');
	s = tap(s, 1);
	s = tap(s, 2);
	assert.deepEqual(s, { placed: [0, 1, 2], wrong: null });
});
