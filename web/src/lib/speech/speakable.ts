/**
 * What the Cat tutor says aloud for a message: its Markdown as plain sentences (no symbols, no code, no diagrams)
 * and its maths as words a speech voice reads naturally ("x squared", "a over b").
 */

const GREEK = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'varepsilon', 'zeta', 'eta', 'theta', 'vartheta', 'iota', 'kappa', 'lambda', 'mu', 'nu', 'xi', 'pi', 'rho', 'sigma', 'tau', 'upsilon', 'phi', 'varphi', 'chi', 'psi', 'omega'];

/** LaTeX commands read as words; a trailing space keeps them apart from what follows. */
const WORDS: Record<string, string> = {
	cdot: 'times',
	times: 'times',
	div: 'divided by',
	pm: 'plus or minus',
	le: 'is at most',
	leq: 'is at most',
	ge: 'is at least',
	geq: 'is at least',
	ne: 'is not',
	neq: 'is not',
	approx: 'is about',
	to: 'to',
	rightarrow: 'goes to',
	Rightarrow: 'implies',
	implies: 'implies',
	iff: 'if and only if',
	infty: 'infinity',
	partial: 'partial',
	nabla: 'del',
	sum: 'the sum',
	prod: 'the product',
	int: 'the integral',
	iint: 'the double integral',
	oint: 'the loop integral',
	lim: 'the limit',
	in: 'in',
	sin: 'sine',
	cos: 'cosine',
	tan: 'tangent',
	ln: 'log',
	log: 'log',
	exp: 'e to the',
	dots: 'and so on',
	ldots: 'and so on',
	cdots: 'and so on',
	circ: 'degrees',
	Delta: 'delta'
};

/** Commands that only shape the maths and say nothing. */
const SILENT: Record<string, true> = Object.fromEntries(
	['left', 'right', 'big', 'Big', 'bigg', 'Bigg', 'displaystyle', 'textstyle', 'quad', 'qquad', 'langle', 'rangle', 'mathbf', 'mathrm', 'mathit', 'boldsymbol', 'operatorname', 'limits', ',', ';', '!', ' '].map((c) => [c, true])
);

const POWERS: Record<string, string> = { '2': 'squared', '3': 'cubed', '-1': 'inverse', T: 'transpose' };
const power = (p: string) => ` ${Object.hasOwn(POWERS, p) ? POWERS[p] : `to the ${p}`} `;

/** One LaTeX expression as words. */
export function mathWords(tex: string): string {
	let s = ` ${tex} `.replace(/\\lim\s*_\s*\{([^{}]*)\}/g, ' the limit as $1 of ');
	// structures, innermost first so nesting reads in order
	for (let i = 0; i < 8; i++) {
		const before = s;
		s = s
			.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, ' $1 over $2 ')
			.replace(/\\sqrt\s*\[([^\]]*)\]\s*\{([^{}]*)\}/g, ' the $1th root of $2 ')
			.replace(/\\sqrt\s*\{([^{}]*)\}/g, ' the square root of $1 ')
			.replace(/\\vec\s*\{([^{}]*)\}/g, ' vector $1 ')
			.replace(/\\hat\s*\{([^{}]*)\}/g, ' $1 hat ')
			.replace(/\\bar\s*\{([^{}]*)\}/g, ' $1 bar ')
			.replace(/\\(?:text|textbf|mathrm|mathbf|mathit|operatorname|boldsymbol)\s*\{([^{}]*)\}/g, ' $1 ')
			.replace(/\^\s*\{\s*([^{}]*?)\s*\}/g, (_, p: string) => power(p))
			.replace(/_\s*\{([^{}]*)\}/g, ' sub $1 ');
		if (s === before) break;
	}
	s = s
		.replace(/\^\s*(-?\d+|\w)/g, (_, p: string) => power(p))
		.replace(/_\s*(\w)/g, ' sub $1 ')
		.replace(/\\([a-zA-Z]+|[,;! ])/g, (_, c: string) => {
			if (Object.hasOwn(SILENT, c)) return ' ';
			if (Object.hasOwn(WORDS, c)) return ` ${WORDS[c]} `;
			if (GREEK.includes(c.toLowerCase())) return ` ${c.toLowerCase().replace(/^var/, '')} `;
			return ` ${c} `;
		})
		.replace(/\s*<=\s*/g, ' is at most ')
		.replace(/\s*>=\s*/g, ' is at least ')
		.replace(/\s*=\s*/g, ' equals ')
		.replace(/\s*\+\s*/g, ' plus ')
		.replace(/(\S)\s*-\s*/g, '$1 minus ')
		.replace(/(^|\s)-\s*/g, '$1minus ')
		.replace(/\s*<\s*/g, ' is less than ')
		.replace(/\s*>\s*/g, ' is greater than ')
		.replace(/\s*\*\s*/g, ' times ')
		.replace(/\s*\/\s*/g, ' over ')
		.replace(/!/g, ' factorial ')
		.replace(/[{}&\\|]/g, ' ')
		.replace(/\s*,\s*/g, ', ');
	return s.replace(/\s+/g, ' ').trim();
}

/** A message's Markdown and maths as one plain string to speak. */
export function speakable(md: string): string {
	let s = md
		// code and diagrams are for reading, not for hearing
		.replace(/```[\s\S]*?(```|$)/g, ' ')
		.replace(/\$\$([\s\S]+?)\$\$/g, (_, t: string) => ` ${mathWords(t)}. `)
		.replace(/\\\[([\s\S]+?)\\\]/g, (_, t: string) => ` ${mathWords(t)}. `)
		.replace(/\\\(([\s\S]+?)\\\)/g, (_, t: string) => ` ${mathWords(t)} `)
		.replace(/(^|[^\\$])\$([^\s$](?:[^$\n]*?[^\s\\$])?)\$(?!\d)/g, (_, pre: string, t: string) => `${pre}${mathWords(t)}`)
		// pictures say nothing; links say their words
		.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/<[^>]+>/g, ' ')
		.replace(/`([^`]*)`/g, '$1')
		// headings, quotes, list marks and rules at the start of a line
		.replace(/^\s{0,3}(#{1,6}|>+|[-*+]|\d+[.)])\s+/gm, '')
		.replace(/^\s*([-*_]\s*){3,}$/gm, ' ')
		// emphasis and strike marks, table pipes
		.replace(/(\*\*|__|\*|~~)(?=\S)([\s\S]*?\S)\1/g, '$2')
		.replace(/(^|\s)_(\S[^_]*?)_(?=\s|[.,;:!?]|$)/g, '$1$2')
		.replace(/\|/g, ' ')
		.replace(/^\s*:?-{3,}:?\s*$/gm, ' ');
	// a line that ends without a stop still pauses
	s = s
		.split('\n')
		.map((l) => l.trim())
		.filter(Boolean)
		.map((l) => (/[.!?:;,]$/.test(l) ? l : `${l}.`))
		.join(' ');
	return s
		.replace(/\s+([.,;:!?])/g, '$1')
		.replace(/([.!?])\.+/g, '$1')
		.replace(/\s+/g, ' ')
		.trim();
}

/**
 * The words as sentences for Piper, so speech starts after the first one is made rather than the whole message.
 * Short ones ride with the next (each is a Piper run), long ones are cut at commas, and the first is kept short
 * (cut at a comma or space by 120 characters) so the cat starts talking quickly.
 */
export function sentences(words: string): string[] {
	const out: string[] = [];
	let carry = '';
	for (const s of words.split(/(?<=[.!?:;])\s+/)) {
		const t = (carry ? `${carry} ${s}` : s).trim();
		if (!t) continue;
		if (t.length < 40) {
			carry = t;
			continue;
		}
		carry = '';
		if (t.length <= 300) out.push(t);
		else {
			let cut = '';
			for (const piece of t.split(/(?<=,)\s+/)) {
				if (cut && cut.length + piece.length > 300) {
					out.push(cut);
					cut = piece;
				} else cut = cut ? `${cut} ${piece}` : piece;
			}
			if (cut) out.push(cut);
		}
	}
	if (carry) out.push(carry);
	const first = out[0];
	if (first && first.length > 120) {
		const at = Math.max(first.lastIndexOf(', ', 120), first.lastIndexOf(' ', 100));
		if (at > 20) out.splice(0, 1, first.slice(0, at + 1).trim(), first.slice(at + 1).trim());
	}
	return out;
}

