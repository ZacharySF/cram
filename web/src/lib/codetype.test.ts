// node --test: typing code in an answer box (codetype.ts) behaves like an editor: indents, pairs, skips, outdents
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codeKey, isCode } from './codetype.ts';

/** Runs a key on text where `|` is the caret (or `[…]` the selection) and returns the result the same way. */
function type(marked: string, key: string, shiftKey = false): string | null {
	let start: number, end: number, value: string;
	if (marked.includes('[')) {
		start = marked.indexOf('[');
		end = marked.indexOf(']') - 1;
		value = marked.replace('[', '').replace(']', '');
	} else {
		start = end = marked.indexOf('|');
		value = marked.replace('|', '');
	}
	const e = codeKey(value, start, end, { key, shiftKey });
	if (!e) return null;
	const next = value.slice(0, e.from) + e.insert + value.slice(e.to);
	return e.selStart === e.selEnd ? next.slice(0, e.selStart) + '|' + next.slice(e.selStart) : next.slice(0, e.selStart) + '[' + next.slice(e.selStart, e.selEnd) + ']' + next.slice(e.selEnd);
}

test('Enter keeps the line’s indent', () => {
	assert.equal(type('    x = 1;|', 'Enter'), '    x = 1;\n    |');
	assert.equal(type('x = 1;|', 'Enter'), 'x = 1;\n|');
});

test('Enter after an opening bracket indents one more; between a pair the closer drops to its own line', () => {
	assert.equal(type('if (x) {|', 'Enter'), 'if (x) {\n    |');
	assert.equal(type('if (x) {|}', 'Enter'), 'if (x) {\n    |\n}');
	assert.equal(type('    f(|)', 'Enter'), '    f(\n        |\n    )');
	assert.equal(type('def f(x):|', 'Enter'), 'def f(x):\n    |');
});

test('opening brackets close themselves, and wrap a selection', () => {
	assert.equal(type('f|', '('), 'f(|)');
	assert.equal(type('x = |', '{'), 'x = {|}');
	assert.equal(type('x = |;', '['), 'x = [|];');
	assert.equal(type('[a + b]', '('), '([a + b])');
	// before a word it is just the bracket
	assert.equal(type('|foo', '('), null);
});

test('typing a closer that is already next steps over it', () => {
	assert.equal(type('f(|)', ')'), 'f()|');
	assert.equal(type('{ x |}', '}'), '{ x }|');
	assert.equal(type('f(|', ')'), null);
});

test('quotes pair, step over their own closer, and leave apostrophes alone', () => {
	assert.equal(type('printf(|)', '"'), 'printf("|")');
	assert.equal(type('"child|"', '"'), '"child"|');
	assert.equal(type('don|', "'"), null);
	assert.equal(type('[hi]', "'"), "'[hi]'");
});

test('a closing brace on a blank line outdents first', () => {
	assert.equal(type('if (x) {\n    y();\n    |', '}'), 'if (x) {\n    y();\n}|');
});

test('Backspace removes an empty pair, and a whole indent in leading space', () => {
	assert.equal(type('f(|)', 'Backspace'), 'f|');
	assert.equal(type('""|', 'Backspace'), null);
	assert.equal(type('"|"', 'Backspace'), '|');
	assert.equal(type('        |x', 'Backspace'), '    |x');
	assert.equal(type('      |', 'Backspace'), '    |');
	assert.equal(type('  x|', 'Backspace'), null);
});

test('Tab indents, Shift Tab outdents, a line or every selected line', () => {
	assert.equal(type('x|', 'Tab'), 'x    |');
	assert.equal(type('[a\nb]', 'Tab'), '[    a\n    b]');
	assert.equal(type('    a|', 'Tab', true), 'a|');
	assert.equal(type('[    a\n  b]', 'Tab', true), '[a\nb]');
	assert.equal(type('a|', 'Tab', true), null);
});

test('other keys are left to the browser', () => {
	assert.equal(type('x|', 'a'), null);
	assert.equal(type('x|', 'ArrowLeft'), null);
});

test('a question is code when it holds a code block', () => {
	assert.equal(isCode('What is printed?\n\n```cpp\nint x;\n```'), true);
	assert.equal(isCode('What is printed?\n\n~~~\nint x;\n~~~'), true);
	assert.equal(isCode('Use `fork()` to make a process. What is the derivative of $x^2$?'), false);
	assert.equal(isCode('```figure\n{}\n```'), false);
	assert.equal(isCode('```mermaid\ngraph TD; A-->B\n```'), false);
});
