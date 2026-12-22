// Painted frames are hundreds of thousands of values. When two differ, assert's deepEqual family builds a diff of every
// one: two black hole frames compared that way took 7-11 GB and ran this machine out of memory. Fail `pnpm check` on a
// deepEqual-family assertion given a typed array; compare frames with firstDifference (src/lib/dx/frames.ts).
import { globSync } from 'node:fs';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('..', import.meta.url));
const config = ts.getParsedCommandLineOfConfigFile(`${root}tsconfig.json`, {}, {
	...ts.sys,
	onUnRecoverableConfigFileDiagnostic: (d) => {
		throw new Error(ts.flattenDiagnosticMessageText(d.messageText, '\n'));
	}
});
const files = globSync('src/**/*.test.ts', { cwd: root }).map((f) => `${root}${f}`);
const program = ts.createProgram(files, config.options);
const checker = program.getTypeChecker();
const DEEP = new Set(['deepEqual', 'deepStrictEqual', 'notDeepEqual', 'notDeepStrictEqual', 'partialDeepStrictEqual']);
const TYPED = /^(Big)?(Ui|I)nt(8|16|32|64)(Clamped)?Array$|^Float(16|32|64)Array$/;
const typed = (t) => (t.isUnion() ? t.types.some(typed) : TYPED.test(t.getSymbol()?.name ?? ''));

const hits = [];
for (const file of files) {
	const sf = program.getSourceFile(file);
	const visit = (node) => {
		if (ts.isCallExpression(node)) {
			const f = node.expression;
			const name = ts.isPropertyAccessExpression(f) ? f.name.text : ts.isIdentifier(f) ? f.text : '';
			if (DEEP.has(name) && node.arguments.slice(0, 2).some((a) => typed(checker.getTypeAtLocation(a))))
				hits.push(`${relative(root, file)}:${sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1}`);
		}
		ts.forEachChild(node, visit);
	};
	visit(sf);
}
if (hits.length) {
	console.error(
		`check-frame-asserts: ${hits.length} deepEqual-family assertion(s) on a typed array. When two frames differ, assert builds a diff of every value, which took 7-11 GB and ran the machine out of memory. Use assert.equal(firstDifference(a, b), -1) from src/lib/dx/frames.ts, which stops at the first difference:\n  ${hits.join('\n  ')}`
	);
	process.exit(1);
}
