/**
 * Typing code in an answer box the way an editor does: Enter keeps the indent (one more after an opening bracket or a
 * `:`, the closer dropping to its own line), brackets and quotes close themselves and wrap a selection, a closer that
 * is already there is stepped over, `}` on a blank line outdents, Backspace takes an empty pair or a whole indent,
 * and Tab / Shift Tab indent and outdent. Answer boxes turn it on when the question holds a code block (`isCode`).
 * Ctrl, Cmd and Alt chords are never touched, so Ctrl Enter still checks.
 */

const INDENT = '    ';
const OPEN: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
const CLOSE: Record<string, true> = { ')': true, ']': true, '}': true };
const QUOTES: Record<string, true> = { '"': true, "'": true, '`': true };

/** What a key does: replace `from`–`to` with `insert`, then select `selStart`–`selEnd` (positions after the edit). */
export type CodeEdit = { from: number; to: number; insert: string; selStart: number; selEnd: number };

export type CodeKeyEvent = { key: string; shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; isComposing?: boolean };

const lineStart = (v: string, i: number) => v.lastIndexOf('\n', i - 1) + 1;
/** Where a pair may close itself: before nothing, space, a closer, or punctuation that ends an expression. */
const openAhead = (c: string | undefined) => c === undefined || /[\s)\]};,]/.test(c);

/** The edit for a key in a textarea holding `v` with the selection `s`–`e`, or null to let the browser have it. */
export function codeKey(v: string, s: number, e: number, k: CodeKeyEvent): CodeEdit | null {
	if (k.ctrlKey || k.metaKey || k.altKey || k.isComposing) return null;
	const sel = v.slice(s, e);
	const before = v[s - 1];
	const after = v[e];
	const at = (insert: string, caret: number, from = s, to = e): CodeEdit => ({ from, to, insert, selStart: from + caret, selEnd: from + caret });

	if (k.key === 'Enter') {
		const ls = lineStart(v, s);
		const indent = /^[ \t]*/.exec(v.slice(ls, s))![0];
		const trimmed = v.slice(ls, s).trimEnd();
		const last = trimmed[trimmed.length - 1];
		const opens = last !== undefined && (last in OPEN || last === ':');
		if (opens && before !== undefined && before in OPEN && after === OPEN[before]) {
			const inner = '\n' + indent + INDENT;
			return at(inner + '\n' + indent, inner.length);
		}
		const text = '\n' + indent + (opens ? INDENT : '');
		return at(text, text.length);
	}

	if (k.key === 'Tab') {
		const ls = lineStart(v, s);
		if (!sel.includes('\n') && !k.shiftKey) return at(INDENT, INDENT.length);
		// every line the selection touches
		const le = sel.endsWith('\n') ? e - 1 : e;
		const block = v.slice(ls, le);
		const lines = block.split('\n');
		const changed = k.shiftKey ? lines.map((l) => l.replace(/^(\t| {1,4})/, '')) : lines.map((l) => INDENT + l);
		const insert = changed.join('\n');
		if (insert === block) return null;
		if (!sel) {
			// a caret: it moves with its line's text
			const moved = Math.max(ls, s + (changed[0].length - lines[0].length));
			return { from: ls, to: le, insert, selStart: moved, selEnd: moved };
		}
		return { from: ls, to: le, insert, selStart: ls, selEnd: ls + insert.length };
	}

	if (k.key === 'Backspace') {
		if (sel) return null;
		if (before !== undefined && ((before in OPEN && after === OPEN[before]) || (before in QUOTES && after === before))) return at('', 0, s - 1, s + 1);
		const ls = lineStart(v, s);
		const head = v.slice(ls, s);
		if (head.length > 0 && /^ +$/.test(head)) {
			const drop = head.length % INDENT.length || INDENT.length;
			return at('', 0, s - drop, s);
		}
		return null;
	}

	if (k.key in OPEN) {
		if (sel) return { from: s, to: e, insert: k.key + sel + OPEN[k.key], selStart: s + 1, selEnd: s + 1 + sel.length };
		if (!openAhead(after)) return null;
		return at(k.key + OPEN[k.key], 1);
	}

	if (k.key in CLOSE) {
		if (sel) return null;
		if (after === k.key) return { from: s, to: s, insert: '', selStart: s + 1, selEnd: s + 1 };
		if (k.key === '}') {
			const ls = lineStart(v, s);
			const head = v.slice(ls, s);
			if (head.length >= 1 && /^[ \t]+$/.test(head)) {
				const keep = head.replace(/(\t| {1,4})$/, '');
				return at(keep + '}', keep.length + 1, ls, s);
			}
		}
		return null;
	}

	if (k.key in QUOTES) {
		if (sel) return { from: s, to: e, insert: k.key + sel + k.key, selStart: s + 1, selEnd: s + 1 + sel.length };
		if (after === k.key) return { from: s, to: s, insert: '', selStart: s + 1, selEnd: s + 1 };
		// an apostrophe in a word, or a quote that would open before text, is just the quote
		if ((before !== undefined && /\w/.test(before)) || !openAhead(after)) return null;
		return at(k.key + k.key, 1);
	}

	return null;
}

/** A question is code when it holds a fenced code block (not a figure or a diagram, which are fenced too). */
export function isCode(md: string): boolean {
	let open: { c: string; n: number } | null = null;
	for (const line of md.split('\n')) {
		const m = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
		if (!m) continue;
		const f = { c: m[1][0], n: m[1].length, info: m[2].trim() };
		if (open) {
			if (f.c === open.c && f.n >= open.n && !f.info) open = null;
			continue;
		}
		const lang = f.info.split(/\s+/)[0].toLowerCase();
		if (lang !== 'figure' && lang !== 'mermaid') return true;
		open = f;
	}
	return false;
}

/** An answer typed as code, fenced so Markdown shows it highlighted with its indent kept (a fence longer than any in it). */
export function asCode(text: string): string {
	const fence = '`'.repeat(Math.max(2, ...(text.match(/`{3,}/g) ?? []).map((f) => f.length)) + 1);
	return `${fence}\n${text}\n${fence}`;
}

/**
 * Svelte action: `use:codeTyping={on}`. While on, the textarea types like an editor, in the mono face, with no spell
 * check. Edits go through `insertText` so undo works and `bind:value` hears them.
 */
export function codeTyping(node: HTMLTextAreaElement, on: boolean) {
	const apply = (on: boolean) => {
		node.classList.toggle('dx-code', on);
		node.spellcheck = !on;
		node.autocapitalize = on ? 'off' : '';
		node.setAttribute('autocorrect', on ? 'off' : 'on');
	};
	let active = on;
	apply(active);
	const keydown = (ev: KeyboardEvent) => {
		if (!active || ev.defaultPrevented) return;
		const edit = codeKey(node.value, node.selectionStart, node.selectionEnd, ev);
		if (!edit) return;
		ev.preventDefault();
		if (edit.insert !== '' || edit.from !== edit.to) {
			node.setSelectionRange(edit.from, edit.to);
			const done = document.execCommand(edit.insert ? 'insertText' : 'delete', false, edit.insert);
			if (!done) {
				node.setRangeText(edit.insert, edit.from, edit.to, 'end');
				node.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: edit.insert }));
			}
		}
		node.setSelectionRange(edit.selStart, edit.selEnd);
	};
	node.addEventListener('keydown', keydown);
	return {
		update(on: boolean) {
			active = on;
			apply(on);
		},
		destroy() {
			node.removeEventListener('keydown', keydown);
		}
	};
}
