// node --test: Typed answers (typed.ts): a typed answer matched to a question's choices, deterministically, or left
// to the grader when it cannot be decided
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchTyped, matchTypedAll } from './typed.ts';

const pick = (typed: string, choices: string[]) => {
	const m = matchTyped(typed, choices);
	return m.kind === 'pick' ? m.index : null;
};

test('the exact text picks its choice', () => {
	assert.equal(pick('gamma', ['alpha', 'beta', 'gamma', 'delta']), 2);
	assert.equal(pick('Implicit differentiation', ['The chain rule', 'Implicit differentiation', 'Product rule']), 1);
});

test('case, spacing and a closing full stop do not matter', () => {
	assert.equal(pick('  the   CHAIN rule ', ['The product rule.', 'The chain rule.', 'The quotient rule.']), 1);
	assert.equal(pick('Gamma.', ['alpha', 'beta', 'gamma', 'delta']), 2);
});

test('numbers match by value, with thousands commas, decimals and powers of ten', () => {
	assert.equal(pick('0.5', ['0.25', '.5', '1', '2']), 1);
	assert.equal(pick('1,250', ['125', '1250', '12500', '1.25']), 1);
	assert.equal(pick('2.5e3', ['250', '2500', '25000', '25']), 1);
	assert.equal(pick('-4', ['4', '−4', '0', '8']), 1, 'a typographic minus is a minus');
	assert.equal(pick('50%', ['0.05', '0.5', '5', '50']), 1);
});

test('fractions match their decimals and LaTeX fractions', () => {
	assert.equal(pick('3/4', ['$\\frac{1}{2}$', '$\\frac{3}{4}$', '$\\frac{4}{3}$', '$1$']), 1);
	assert.equal(pick('0.75', ['1/2', '3/4', '1', '2']), 1);
	assert.equal(pick('1/3', ['0.33', '\\dfrac{1}{3}', '3', '\\tfrac{2}{3}']), 1, 'exact value, not a rounding');
});

test('LaTeX-ish forms match what is typed plainly', () => {
	assert.equal(pick('1/6', ['$0$', 'The limit does not exist, because substitution gives $\\tfrac00$', '$\\tfrac13$', '$\\tfrac16$']), 3, 'a fraction written without braces');
	assert.equal(pick('1/x', ['$\\frac1{x^2}$', '$\\frac1x$', '$x$', '$\\sqrt2$']), 1);
	assert.equal(pick('sqrt(2)', ['$\\frac1{x^2}$', '$\\frac1x$', '$x$', '$\\sqrt2$']), 3);
	assert.equal(pick('x^2+1', ['$x^{2} - 1$', '$x^{2} + 1$', '$2x + 1$', '$x + 1$']), 1);
	assert.equal(pick('x²+1', ['$x^{2} - 1$', '$x^{2} + 1$', '$2x + 1$', '$x + 1$']), 1);
	assert.equal(pick('2x', ['$x^2$', '$2 \\cdot x$', '$x + 2$', '$2$']), 1);
	assert.equal(pick('sqrt(2)/2', ['$\\sqrt{2}$', '$\\frac{\\sqrt{2}}{2}$', '$\\frac{1}{2}$', '$2$']), 1);
	assert.equal(pick('√3', ['$\\sqrt{2}$', '$\\sqrt{3}$', '$3$', '$9$']), 1);
	assert.equal(pick('-x/y', ["$y' = \\frac{x}{y}$", "$y' = -\\frac{x}{y}$", "$y' = -\\frac{y}{x}$", "$y' = x$"]), 1, 'the right side of an equation');
	assert.equal(pick("y' = -x/y", ['$\\frac{x}{y}$', '$-\\frac{x}{y}$', '$-\\frac{y}{x}$', '$x$']), 1);
	assert.equal(pick('2xe^(x^2)', ['$e^{x^2}$', '$2x e^{x^2}$', '$x^2 e^{x}$', '$2e^{2x}$']), 1);
	assert.equal(pick('sin(x)cos(x)', ['$\\sin x$', '$\\cos^2 x$', '$\\cos x \\sin x$', '$\\tan x$']), 2, 'the same expression in another order');
	assert.equal(pick('pi/2', ['$\\pi$', '$\\frac{\\pi}{2}$', '$2\\pi$', '$0$']), 1);
});

test('true or false takes the word or its first letter', () => {
	assert.equal(pick('t', ['True', 'False']), 0);
	assert.equal(pick('FALSE', ['True', 'False']), 1);
	assert.equal(pick('no', ['True', 'False']), 1);
});

test('an answer that fits more than one choice, or none, is left to the grader', () => {
	const two = matchTyped('2', ['$x = 2$', '$y = 2$', '$3$', '$4$']);
	assert.deepEqual(two, { kind: 'unsure', candidates: [0, 1] });
	assert.deepEqual(matchTyped('it grows without bound', ['It levels off', 'It goes to zero', 'It diverges', 'It oscillates']), { kind: 'unsure', candidates: [] });
	assert.deepEqual(matchTyped('5', ['1', '2', '3', '4']), { kind: 'unsure', candidates: [] }, 'not a choice: the grader says why');
	assert.deepEqual(matchTyped('   ', ['a', 'b']), { kind: 'unsure', candidates: [] });
});

test('words are never read as a product of letters', () => {
	// "the rule" would be t·h·e·r·u·l·e = "rule the" if letters multiplied
	assert.deepEqual(matchTyped('rule the', ['the rule', 'a law', 'no rule', 'the law']), { kind: 'unsure', candidates: [] });
	assert.deepEqual(matchTyped('cat', ['act', 'tac', 'dog', 'cow']), { kind: 'unsure', candidates: [] });
});

test('two choices that are the same value are ambiguous, not the first one', () => {
	assert.deepEqual(matchTyped('0.5', ['1/2', '0.50', '2', '3']), { kind: 'unsure', candidates: [0, 1] });
});

test('pick-every-one: each typed part is a different choice, or the grader decides', () => {
	const choices = ['$x^2$', '$2x$', '$x + 2$', '$\\sqrt{x}$'];
	assert.deepEqual(matchTypedAll('x + 2; x^2', choices), [0, 2]);
	assert.deepEqual(matchTypedAll('2x and sqrt(x)', choices), [1, 3]);
	assert.deepEqual(matchTypedAll('2x, 2x', choices), null, 'the same choice twice');
	assert.deepEqual(matchTypedAll('2x, the other one', choices), null);
	assert.deepEqual(matchTypedAll('', choices), null);
});
