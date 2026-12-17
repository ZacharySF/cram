// node --test: display helpers (format.ts)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chapterTitle } from './format.ts';

test('a chapter shows without the textbook sections it came from', () => {
	assert.equal(chapterTitle('3. Derivatives (§2.7-3.6)'), '3. Derivatives');
	assert.equal(chapterTitle('2. Limits & continuity (§2.2–2.6)'), '2. Limits & continuity');
	assert.equal(chapterTitle('4. Applications of derivatives (§4.1, 4.3)'), '4. Applications of derivatives');
	assert.equal(chapterTitle('1. Vectors (§12.2-12.3)  '), '1. Vectors');
	assert.equal(chapterTitle('OS: Memory & Storage'), 'OS: Memory & Storage', 'nothing to drop');
	assert.equal(chapterTitle('Integrals (Riemann sums)'), 'Integrals (Riemann sums)', 'other brackets stay');
	assert.equal(chapterTitle('(§2.1)'), '(§2.1)', 'never left empty');
});
