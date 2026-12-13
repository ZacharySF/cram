// node --test: code blocks in markdown (markdown.ts) are syntax highlighted, and stay escaped
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { render } from './markdown.ts';

const fork = 'pid_t pid = fork();\nif (pid == 0) {\n    printf("child\\n");\n} else {\n    wait(NULL);\n}';

test('a labelled block is highlighted in its language', () => {
	const html = render('```cpp\n' + fork + '\n```');
	assert.match(html, /<pre><code class="hljs language-cpp">/);
	assert.match(html, /<span class="hljs-keyword">if<\/span>/);
	assert.match(html, /<span class="hljs-string">&quot;child\\n&quot;<\/span>/);
});

test('an unlabelled block is highlighted in the language it looks like', () => {
	const html = render('```\n' + fork + '\n```');
	assert.match(html, /<code class="hljs language-(c|cpp)">/);
	assert.match(html, /<span class="hljs-keyword">if<\/span>/);
});

test('a block in an unknown language is still highlighted by guessing', () => {
	const html = render('```notalanguage\ndef f(x):\n    return x + 1\n```');
	assert.match(html, /<span class="hljs-keyword">def<\/span>/);
});

test('a plain text block stays plain', () => {
	const html = render('```text\nif you can, return early\n```');
	assert.equal(html.trim(), '<pre><code class="hljs language-text">if you can, return early</code></pre>');
});

test('markup inside code is shown as text, never injected', () => {
	const html = render('```html\n<script>alert(1)</script>\n```');
	assert.doesNotMatch(html, /<script>/);
	assert.match(html, /&lt;/);
	const guessed = render('```\n<img src=x onerror=alert(1)>\n```');
	assert.doesNotMatch(guessed, /<img/);
});

test('mermaid blocks are left for the diagram renderer', () => {
	const html = render('```mermaid\ngraph TD; A-->B\n```');
	assert.match(html, /^<div class="mermaid" data-src="graph TD; A--&gt;B"><pre><code>graph TD; A--&gt;B<\/code><\/pre><\/div>/);
});
