// node --test: the figure expression grammar (expr.ts), the same cases as crates/cram-core/src/figure/tests.rs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExprError, parse } from './expr.ts';

const ev = (src: string, vars: string[] = [], vals: number[] = []) => parse(src, vars)(vals);
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);
const fails = (src: string, vars: string[] = []) => {
	try {
		parse(src, vars);
	} catch (e) {
		assert.ok(e instanceof ExprError);
		return e;
	}
	throw new Error(`${src} parsed`);
};

test('precedence, powers and implicit products', () => {
	close(ev('1 + 2*3'), 7);
	close(ev('2^3^2'), 512);
	close(ev('-x^2', ['x'], [3]), -9);
	close(ev('2x', ['x'], [3]), 6);
	close(ev('2x^2', ['x'], [3]), 18);
	close(ev('x(x+1)', ['x'], [3]), 12);
	close(ev('(x-1)(x+1)', ['x'], [3]), 8);
	close(ev('2 sin(pi/2)'), 2);
	close(ev('x^-1', ['x'], [4]), 0.25);
	close(ev('2**3'), 8);
	close(ev('−x · 2', ['x'], [1.5]), -3);
	close(ev('πx', ['x'], [1]), Math.PI);
	close(ev('.5x', ['x'], [4]), 2);
	close(ev('e^x', ['x'], [0]), 1);
	close(ev('a x + h', ['x', 'a', 'h'], [2, 3, 1]), 7);
});

test('functions and constants', () => {
	close(ev('ln(e)'), 1);
	close(ev('log(1000)'), 3);
	close(ev('sqrt(16) + abs(-2)'), 6);
	close(ev('min(3, 1, 2) + max(4, 5)'), 6);
	close(ev('sign(0) + sign(-3)'), -1);
	close(ev('floor(2.7) + ceil(2.1)'), 5);
	assert.ok(Number.isNaN(ev('sqrt(-1)')));
	assert.equal(ev('1/x', ['x'], [0]), Infinity);
});

test('errors name the column and suggest the fix', () => {
	assert.equal(fails('sinx', ['x']).message, 'unknown name `sinx` at column 1; did you mean sin(x)?');
	const ax = fails('2 + ax', ['x', 'a']);
	assert.equal(ax.col, 5);
	assert.equal(ax.hint, 'did you mean a*x?');
	assert.equal(fails('x2', ['x']).hint, 'did you mean x^2?');
	assert.equal(fails('2xx', ['x']).hint, 'did you mean x*x?');
	assert.equal(fails('Sin(x)', ['x']).hint, 'did you mean sin?');
	assert.equal(fails('y', ['x', 'h']).hint, 'this expression can use x, h');
	assert.equal(fails('sin x', ['x']).message, '`sin` needs its argument in parentheses at column 1; write sin(…)');
	assert.equal(fails('(x+1', ['x']).message, 'missing `)` for this `(` at column 1');
	assert.equal(fails('x+1)', ['x']).col, 4);
	assert.equal(fails('|x|', ['x']).hint, 'write abs(…) for an absolute value');
	assert.equal(fails('x +', ['x']).msg, 'the expression ends too soon');
	assert.equal(fails('').msg, 'empty expression');
	assert.equal(fails('sin(1, 2)').msg, '`sin` takes 1 argument, not 2');
	assert.equal(fails('arcsin(x)', ['x']).hint, 'did you mean asin(…)?');
	assert.equal(fails('k').hint, 'this expression is a number: it can use pi, e and functions, but no variables');
});
