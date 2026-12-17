/**
 * Typed answers: a choice question answered by typing, matched to its choices without any agent. Both sides are
 * normalized (case, spacing, a closing stop, typographic minus and primes, superscripts, the LaTeX a choice is
 * written in) and compared, strongest first: the same text, then the same text on the right of an `=`, then the
 * same value (numbers, fractions, percentages, and small expressions in x, y, … checked at a few points), then the
 * same value on the right of an `=`. The first comparison that fits exactly one choice picks it; one that fits two
 * or more, or none fitting at all, is `unsure` and the existing grader decides (or, where there is none, the learner
 * picks from the candidates). See docs/architecture.md § "Comfort".
 */

export type TypedMatch = { kind: 'pick'; index: number } | { kind: 'unsure'; candidates: number[] };

type Form = { text: string; value: Value | null };
/** What a normalized answer says, whole and (with an `=`) its right side. */
type Forms = { whole: Form; rhs: Form | null; tf: 0 | 1 | null };

const SUPER: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };

/** Function and constant names an expression may use; any other run of three or more letters is words, not maths. */
const FUNCS = ['arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh', 'sqrt', 'sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'exp', 'log', 'ln', 'abs'] as const;
const CONSTS: Record<string, number> = { pi: Math.PI, e: Math.E };
const NAMES = [...FUNCS, 'theta', 'alpha', 'beta', 'pi'].sort((a, b) => b.length - a.length);

export function matchTyped(typed: string, choices: readonly string[]): TypedMatch {
	const t = forms(typed);
	if (!t.whole.text) return { kind: 'unsure', candidates: [] };
	const cs = choices.map(forms);
	if (cs.length === 2 && cs[0].tf === 0 && cs[1].tf === 1 && t.tf !== null) return { kind: 'pick', index: t.tf };
	const tiers: ((a: Forms, b: Forms) => boolean)[] = [
		(a, b) => a.whole.text === b.whole.text,
		(a, b) => each(a, b, (x, y) => x.text === y.text),
		(a, b) => sameValue(a.whole.value, b.whole.value),
		(a, b) => each(a, b, (x, y) => sameValue(x.value, y.value))
	];
	for (const same of tiers) {
		const hits = cs.flatMap((c, i) => (same(t, c) ? [i] : []));
		if (hits.length === 1) return { kind: 'pick', index: hits[0] };
		if (hits.length > 1) return { kind: 'unsure', candidates: hits };
	}
	return { kind: 'unsure', candidates: [] };
}

function each(a: Forms, b: Forms, same: (x: Form, y: Form) => boolean): boolean {
	const xs = a.rhs ? [a.whole, a.rhs] : [a.whole];
	const ys = b.rhs ? [b.whole, b.rhs] : [b.whole];
	return xs.some((x) => ys.some((y) => same(x, y)));
}

function forms(s: string): Forms {
	const spaced = clean(s);
	const text = spaced.replace(/\s+/g, '');
	const at = text.lastIndexOf('=');
	const rhsSpaced = at >= 0 ? spaced.slice(spaced.lastIndexOf('=') + 1) : '';
	const tf = /^(t|true|y|yes)$/.test(text) ? 0 : /^(f|false|n|no)$/.test(text) ? 1 : null;
	return {
		whole: { text, value: maths(spaced) },
		rhs: at > 0 && at < text.length - 1 ? { text: text.slice(at + 1), value: maths(rhsSpaced) } : null,
		tf
	};
}

/** Lowercase plain text with the LaTeX and typography taken out; spaces kept (words are told from maths by them). */
function clean(s: string): string {
	let x = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, (m) => `^(${[...m].map((c) => SUPER[c]).join('')})`);
	x = x
		.normalize('NFKC')
		.toLowerCase()
		.replace(/[−–—]/g, '-')
		.replace(/[’‘′`]/g, "'")
		.replace(/["“”]/g, '')
		.replace(/[×·⋅∗]/g, '*')
		.replace(/÷/g, '/')
		.replace(/⁄/g, '/')
		.replace(/√/g, 'sqrt')
		.replace(/π/g, 'pi')
		.replace(/\$/g, '')
		.replace(/\\[()[\]]/g, ' ');
	// one-character arguments may go without braces: \tfrac16 is \tfrac{1}{6}, \sqrt2 is \sqrt{2}
	x = x
		.replace(/\\([dt]?frac)\s*([^\s{\\])/g, '\\$1{$2}')
		.replace(/\\([dt]?frac\{[^{}]*\})\s*([^\s{\\])/g, '\\$1{$2}')
		.replace(/\\sqrt\s*([^\s{[\\])/g, '\\sqrt{$1}');
	for (let i = 0; i < 8; i++) {
		const before = x;
		x = x
			.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '(($1)/($2))')
			.replace(/\\sqrt\s*\[([^\]]*)\]\s*\{([^{}]*)\}/g, '(($2)^(1/($1)))')
			.replace(/\\sqrt\s*\{([^{}]*)\}/g, 'sqrt($1)')
			.replace(/\\(?:text|textbf|mathrm|mathit|mathbf|operatorname)\s*\{([^{}]*)\}/g, ' $1 ')
			.replace(/\^\s*\{([^{}]*)\}/g, '^($1)');
		if (x === before) break;
	}
	x = x
		.replace(/\\(?:left|right|displaystyle|quad|qquad)\b/g, ' ')
		.replace(/\\[,;:! ]/g, ' ')
		.replace(/\\(?:cdot|times)\b/g, '*')
		.replace(/\\div\b/g, '/')
		.replace(/\\([a-z]+)/g, ' $1 ')
		.replace(/[{}]/g, ' ')
		// thousands commas: 1,250 is 1250
		.replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
		.trim()
		.replace(/[.!?;:,]+$/, '')
		.trim();
	return x;
}

// ── values: a tiny expression evaluator, checked at a few points ──

type Value = { vars: string[]; at: (env: Record<string, number>) => number };

type Tok = { t: 'num'; v: number } | { t: 'name'; v: string } | { t: 'op'; v: string };

/** The answer as a value, or null when it isn't one (words, a list, anything the evaluator can't read). */
function maths(spaced: string): Value | null {
	if (!spaced || /[=<>,]/.test(spaced)) return null;
	// a run of three or more letters that isn't a function or constant name is words
	for (const run of spaced.match(/[a-z]+/g) ?? []) if (!lettersOk(run)) return null;
	const toks = tokens(spaced.replace(/\s+/g, '').replace(/%/g, '/100'));
	if (!toks) return null;
	const vars = new Set<string>();
	let i = 0;
	const peek = () => toks[i];
	const op = (v: string) => peek()?.t === 'op' && peek()!.v === v;
	type F = (env: Record<string, number>) => number;
	const expr = (): F | null => {
		let left = term();
		while (left && (op('+') || op('-'))) {
			const o = toks[i++].v;
			const right = term();
			if (!right) return null;
			const l = left;
			left = o === '+' ? (e) => l(e) + right(e) : (e) => l(e) - right(e);
		}
		return left;
	};
	const term = (): F | null => {
		let left = unary();
		// side by side is times: 2x, 3(x + 1), sin x cos x
		while (left && peek() && (op('*') || op('/') || op('(') || peek()!.t !== 'op')) {
			const o = op('*') || op('/') ? toks[i++].v : '*';
			const right = unary();
			if (!right) return null;
			const l = left;
			left = o === '/' ? (e) => l(e) / right(e) : (e) => l(e) * right(e);
		}
		return left;
	};
	const unary = (): F | null => {
		if (op('-') || op('+')) {
			const neg = toks[i++].v === '-';
			const u = unary();
			return u && neg ? (e) => -u(e) : u;
		}
		return power();
	};
	const power = (): F | null => {
		const base = atom();
		if (!base || !op('^')) return base;
		i++;
		const ex = unary();
		return ex ? (e) => base(e) ** ex(e) : null;
	};
	const atom = (): F | null => {
		const k = toks[i++];
		if (!k) return null;
		if (k.t === 'num') return () => k.v;
		if (k.t === 'op') {
			if (k.v !== '(') return null;
			const inner = expr();
			if (!inner || !op(')')) return null;
			i++;
			return inner;
		}
		if (Object.hasOwn(CONSTS, k.v)) return () => CONSTS[k.v];
		if ((FUNCS as readonly string[]).includes(k.v)) {
			// cos^2 x is (cos x)^2
			let ex: F | null = null;
			if (op('^')) {
				i++;
				ex = power();
				if (!ex) return null;
			}
			const arg = power();
			if (!arg) return null;
			const f = FN[k.v];
			return ex ? (e) => f(arg(e)) ** ex(e) : (e) => f(arg(e));
		}
		vars.add(k.v);
		return (e) => e[k.v];
	};
	const f = expr();
	if (!f || i !== toks.length) return null;
	return { vars: [...vars].sort(), at: f };
}

const FN: Record<string, (x: number) => number> = {
	sin: Math.sin,
	cos: Math.cos,
	tan: Math.tan,
	sec: (x) => 1 / Math.cos(x),
	csc: (x) => 1 / Math.sin(x),
	cot: (x) => 1 / Math.tan(x),
	arcsin: Math.asin,
	arccos: Math.acos,
	arctan: Math.atan,
	sinh: Math.sinh,
	cosh: Math.cosh,
	tanh: Math.tanh,
	sqrt: Math.sqrt,
	exp: Math.exp,
	log: Math.log,
	ln: Math.log,
	abs: Math.abs
};

/** A run of letters is maths when, past the names it holds, no more than two single letters stand together. */
function lettersOk(run: string): boolean {
	let loose = 0;
	for (let i = 0; i < run.length; ) {
		const name = NAMES.find((n) => run.startsWith(n, i));
		if (name) {
			loose = 0;
			i += name.length;
		} else {
			if (++loose > 2) return false;
			i++;
		}
	}
	return true;
}

function tokens(s: string): Tok[] | null {
	const out: Tok[] = [];
	for (let i = 0; i < s.length; ) {
		const c = s[i];
		const num = /^(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?/.exec(s.slice(i));
		if (num) {
			out.push({ t: 'num', v: Number(num[0]) });
			i += num[0].length;
		} else if (/[a-z]/.test(c)) {
			const name = NAMES.find((n) => s.startsWith(n, i)) ?? c;
			i += name.length;
			// y' is a name of its own
			let v = name;
			while (s[i] === "'") v += s[i++];
			out.push({ t: 'name', v });
		} else if ('+-*/^()'.includes(c)) {
			out.push({ t: 'op', v: c });
			i++;
		} else return null;
	}
	return out;
}

/** The same value at every point both are defined (at least two), the variables of either taking the same values. */
function sameValue(a: Value | null, b: Value | null): boolean {
	if (!a || !b) return false;
	const vars = [...new Set([...a.vars, ...b.vars])];
	let checked = 0;
	for (let p = 0; p < 4; p++) {
		const env: Record<string, number> = {};
		vars.forEach((v, k) => (env[v] = 0.37 + 0.61 * k + 1.13 * p + 0.071 * p * k));
		const x = a.at(env);
		const y = b.at(env);
		const fx = Number.isFinite(x);
		const fy = Number.isFinite(y);
		if (fx !== fy) return false;
		if (!fx) continue;
		if (Math.abs(x - y) > 1e-9 * Math.max(1, Math.abs(x), Math.abs(y))) return false;
		checked++;
	}
	return checked >= 2;
}

/**
 * A typed answer to a pick-every-one question: the parts (split at `;` or new lines, else at commas and "and") each
 * matched to a different choice, as sorted indices; null when any part can't be matched for sure.
 */
export function matchTypedAll(typed: string, choices: readonly string[]): number[] | null {
	let parts = typed.split(/\s*[;\n]\s*/).filter((p) => p.trim());
	if (parts.length < 2) parts = typed.split(/\s*,\s*|\s+and\s+/).filter((p) => p.trim());
	if (!parts.length) return null;
	const picks = new Set<number>();
	for (const p of parts) {
		const m = matchTyped(p, choices);
		if (m.kind !== 'pick' || picks.has(m.index)) return null;
		picks.add(m.index);
	}
	return [...picks].sort((a, b) => a - b);
}
