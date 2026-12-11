/**
 * The figure expression grammar, the same one the server checks with (crates/cram-core/src/figure.rs; keep the two
 * in step): numbers, + - * / ^ (right-associative, `**` too), unary minus, parentheses, implicit products (`2x`,
 * `x(x+1)`, `(x-1)(x+1)`), the functions below, pi and e, and the variables a figure allows (`x` or `t`, the slider
 * names). Parsed by hand and compiled to closures: no `eval`, no `Function`.
 */

export const FUNCTIONS = [
	'sin',
	'cos',
	'tan',
	'asin',
	'acos',
	'atan',
	'sinh',
	'cosh',
	'tanh',
	'exp',
	'ln',
	'log',
	'sqrt',
	'abs',
	'floor',
	'ceil',
	'sign',
	'min',
	'max'
] as const;
export const CONSTANTS = ['pi', 'e'] as const;

const MAX_EXPR = 300;

const UNARY: Record<string, (x: number) => number> = {
	sin: Math.sin,
	cos: Math.cos,
	tan: Math.tan,
	asin: Math.asin,
	acos: Math.acos,
	atan: Math.atan,
	sinh: Math.sinh,
	cosh: Math.cosh,
	tanh: Math.tanh,
	exp: Math.exp,
	ln: Math.log,
	log: Math.log10,
	sqrt: Math.sqrt,
	abs: Math.abs,
	floor: Math.floor,
	ceil: Math.ceil,
	sign: Math.sign
};

/** Where and why an expression does not parse; `col` is 1-based, in characters. */
export class ExprError extends Error {
	readonly col: number;
	readonly msg: string;
	readonly hint: string | null;
	constructor(col: number, msg: string, hint: string | null = null) {
		super(`${msg} at column ${col}${hint ? `; ${hint}` : ''}`);
		this.col = col;
		this.msg = msg;
		this.hint = hint;
	}
}

/** A compiled expression: takes the variables' values in the order they were given to `parse`. */
export type Compiled = (vals: ArrayLike<number>) => number;

type Tok =
	| { k: 'num'; v: number; col: number }
	| { k: 'id'; v: string; col: number }
	| { k: 'op'; v: string; col: number }
	| { k: '(' | ')' | ',' | 'end'; col: number };

function tokens(src: string): Tok[] {
	const chars = [...src];
	const out: Tok[] = [];
	const digit = (c: string | undefined) => c !== undefined && c >= '0' && c <= '9';
	const alpha = (c: string | undefined) => c !== undefined && /^[A-Za-z_]$/.test(c);
	let i = 0;
	while (i < chars.length) {
		const c = chars[i];
		const col = i + 1;
		if (/\s/.test(c)) {
			i++;
		} else if (digit(c) || (c === '.' && digit(chars[i + 1]))) {
			const start = i;
			while (digit(chars[i])) i++;
			if (chars[i] === '.') {
				i++;
				while (digit(chars[i])) i++;
			}
			const text = chars.slice(start, i).join('');
			const v = Number(text);
			if (!Number.isFinite(v)) throw new ExprError(col, `bad number \`${text}\``);
			out.push({ k: 'num', v, col });
		} else if (alpha(c)) {
			const start = i;
			while (alpha(chars[i]) || digit(chars[i])) i++;
			out.push({ k: 'id', v: chars.slice(start, i).join(''), col });
		} else if (c === 'π') {
			out.push({ k: 'id', v: 'pi', col });
			i++;
		} else {
			if (c === '*' && chars[i + 1] === '*') {
				out.push({ k: 'op', v: '^', col });
				i += 2;
				continue;
			}
			if ('+-*/^'.includes(c)) out.push({ k: 'op', v: c, col });
			else if (c === '−') out.push({ k: 'op', v: '-', col });
			else if (c === '·' || c === '×') out.push({ k: 'op', v: '*', col });
			else if (c === '(' || c === ')' || c === ',') out.push({ k: c, col });
			else {
				const hint =
					c === '|'
						? 'write abs(…) for an absolute value'
						: '[]{}'.includes(c)
							? 'use ( and ) for grouping'
							: '=<>'.includes(c)
								? 'give just the expression, without `y =`'
								: null;
				throw new ExprError(col, `unexpected \`${c}\``, hint);
			}
			i++;
		}
	}
	out.push({ k: 'end', col: chars.length + 1 });
	return out;
}

const isFunction = (s: string) => (FUNCTIONS as readonly string[]).includes(s);
const digits = (s: string) => /^[0-9]+$/.test(s);

/** How an unknown name was probably meant: `sinx` → `sin(x)`, `ax` → `a*x`, `x2` → `x^2`, `Sin` → `sin`. */
function suggest(name: string, vars: readonly string[]): string | null {
	const known = (s: string) => isFunction(s) || (CONSTANTS as readonly string[]).includes(s) || vars.includes(s);
	const lower = name.toLowerCase();
	if (lower !== name && known(lower)) return `did you mean ${lower}?`;
	const alias: Record<string, string> = { arcsin: 'asin', arccos: 'acos', arctan: 'atan', log10: 'log', loge: 'ln', root: 'sqrt', sqr: 'sqrt', abs_: 'abs' };
	if (alias[lower]) return `did you mean ${alias[lower]}(…)?`;
	const recip: Record<string, string> = { sec: 'cos', csc: 'sin', cot: 'tan' };
	if (recip[lower]) return `write 1/${recip[lower]}(…)`;
	if (lower === 'inf' || lower === 'infinity') return 'give a number; a window or interval end can be left out instead';
	const chars = [...name];
	const n = chars.length;
	const best: (string[] | null)[] = new Array(n + 1).fill(null);
	best[0] = [];
	for (let i = 0; i < n; i++) {
		const prev = best[i];
		if (!prev) continue;
		for (let j = i + 1; j <= n; j++) {
			const part = chars.slice(i, j).join('');
			if (!(known(part) || digits(part))) continue;
			const next = [...prev, part];
			const b = best[j];
			if (!b || b.length > next.length) best[j] = next;
		}
	}
	const parts = best[n];
	if (!parts || parts.length < 2) return null;
	return `did you mean ${joinParts(parts)}?`;
}

function joinParts(parts: string[]): string {
	if (parts.length === 2 && !digits(parts[0]) && digits(parts[1]) && !isFunction(parts[0])) return `${parts[0]}^${parts[1]}`;
	let out = '';
	for (let k = 0; k < parts.length; k++) {
		const p = parts[k];
		if (isFunction(p) && k + 1 < parts.length) return `${out}${p}(${joinParts(parts.slice(k + 1))})`;
		if (k > 0 && !(digits(parts[k - 1]) && !digits(p))) out += '*';
		out += p;
	}
	return out;
}

/** Parses `src` over `vars` and compiles it. Throws `ExprError`. */
export function parse(src: string, vars: readonly string[] = []): Compiled {
	if ([...src].length > MAX_EXPR) throw new ExprError(1, `longer than ${MAX_EXPR} characters`);
	const toks = tokens(src);
	if (toks.length === 1) throw new ExprError(1, 'empty expression');
	let pos = 0;
	const peek = () => toks[pos];
	const bump = () => {
		const t = toks[pos];
		if (pos + 1 < toks.length) pos++;
		return t;
	};
	const isOp = (t: Tok, v: string) => t.k === 'op' && t.v === v;

	function sum(): Compiled {
		let left = term();
		for (;;) {
			const t = peek();
			if (isOp(t, '+') || isOp(t, '-')) {
				bump();
				const a = left;
				const b = term();
				left = isOp(t, '+') ? (v) => a(v) + b(v) : (v) => a(v) - b(v);
			} else return left;
		}
	}

	function term(): Compiled {
		let left = unary();
		for (;;) {
			const t = peek();
			const a = left;
			if (isOp(t, '*')) {
				bump();
				const b = unary();
				left = (v) => a(v) * b(v);
			} else if (isOp(t, '/')) {
				bump();
				const b = unary();
				left = (v) => a(v) / b(v);
			} else if (t.k === 'num' || t.k === 'id' || t.k === '(') {
				// implicit product: 2x, x(x+1), (x-1)(x+1), 2 sin(x)
				const b = power();
				left = (v) => a(v) * b(v);
			} else return left;
		}
	}

	function unary(): Compiled {
		const t = peek();
		if (isOp(t, '-')) {
			bump();
			const a = unary();
			return (v) => -a(v);
		}
		if (isOp(t, '+')) {
			bump();
			return unary();
		}
		return power();
	}

	function power(): Compiled {
		const base = primary();
		if (isOp(peek(), '^')) {
			bump();
			const exp = unary();
			return (v) => Math.pow(base(v), exp(v));
		}
		return base;
	}

	function primary(): Compiled {
		const t = bump();
		switch (t.k) {
			case 'num': {
				const n = t.v;
				return () => n;
			}
			case '(': {
				const inner = sum();
				if (peek().k !== ')') throw new ExprError(t.col, 'missing `)` for this `(`');
				bump();
				return inner;
			}
			case 'id':
				return name(t.v, t.col);
			case 'end':
				throw new ExprError(t.col, 'the expression ends too soon');
			case 'op':
				throw new ExprError(t.col, `unexpected \`${t.v}\``);
			default:
				throw new ExprError(t.col, `unexpected \`${t.k}\``);
		}
	}

	function name(id: string, col: number): Compiled {
		if (isFunction(id)) {
			if (peek().k !== '(') throw new ExprError(col, `\`${id}\` needs its argument in parentheses`, `write ${id}(…)`);
			const open = bump().col;
			const args = [sum()];
			while (peek().k === ',') {
				bump();
				args.push(sum());
			}
			if (peek().k !== ')') throw new ExprError(open, `missing \`)\` for \`${id}(\``);
			bump();
			if (id === 'min' || id === 'max') {
				const pick = id === 'min' ? Math.min : Math.max;
				return (v) => {
					let r = id === 'min' ? Infinity : -Infinity;
					for (const a of args) r = pick(r, a(v));
					return r;
				};
			}
			if (args.length !== 1) throw new ExprError(col, `\`${id}\` takes 1 argument, not ${args.length}`);
			const f = UNARY[id];
			const a = args[0];
			return (v) => f(a(v));
		}
		if (id === 'pi') return () => Math.PI;
		if (id === 'e') return () => Math.E;
		const i = vars.indexOf(id);
		if (i >= 0) return (v) => v[i];
		const hint =
			suggest(id, vars) ??
			(vars.length ? `this expression can use ${vars.join(', ')}` : 'this expression is a number: it can use pi, e and functions, but no variables');
		throw new ExprError(col, `unknown name \`${id}\``, hint);
	}

	const out = sum();
	const t = peek();
	if (t.k === 'end') return out;
	if (t.k === ')') throw new ExprError(t.col, 'unexpected `)` with no `(` before it');
	throw new ExprError(t.col, 'unexpected text after the expression');
}
