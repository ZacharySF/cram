// `pnpm run deploy:check` (and the first step of `pnpm run deploy`): refuses to go on unless the live account has
// the Google secrets, the bucket has every lifecycle rule in r2-lifecycle.json, and the type check and tests pass.
// See DEPLOY.md.

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const BUCKET = 'cram-shares';
const SECRETS = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'];

const run = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8', cwd: new URL('..', import.meta.url).pathname });
const problems = [];

// 1. Secrets, as the deployed Worker sees them.
const secrets = run('pnpm', ['exec', 'wrangler', 'secret', 'list', '--format', 'json']);
if (secrets.status !== 0) {
	problems.push(`Couldn't list the Worker's secrets (is wrangler logged in? \`pnpm exec wrangler login\`):\n${secrets.stderr.trim() || secrets.stdout.trim()}`);
} else {
	let names = [];
	try {
		names = JSON.parse(secrets.stdout.slice(secrets.stdout.indexOf('['))).map((s) => s.name);
	} catch {
		problems.push(`Couldn't read \`wrangler secret list\`:\n${secrets.stdout.trim()}`);
	}
	for (const name of SECRETS.filter((s) => !names.includes(s))) problems.push(`Secret ${name} is missing: \`pnpm exec wrangler secret put ${name}\`.`);
}

// 2. Lifecycle rules: each rule in r2-lifecycle.json must be on the bucket, by prefix and action (as wrangler words it).
const wanted = JSON.parse(readFileSync(new URL('../r2-lifecycle.json', import.meta.url), 'utf8')).rules.map((r) => ({
	prefix: r.conditions.prefix,
	action: r.abortMultipartUploadsTransition ? 'Abort incomplete multipart uploads' : 'Expire objects',
}));
const rules = run('pnpm', ['exec', 'wrangler', 'r2', 'bucket', 'lifecycle', 'list', BUCKET]);
if (rules.status !== 0) {
	problems.push(`Couldn't list the lifecycle rules of ${BUCKET}:\n${rules.stderr.trim() || rules.stdout.trim()}`);
} else {
	const lines = rules.stdout.split('\n');
	const missing = wanted.filter(({ prefix, action }) => !lines.some((l) => l.includes(prefix) && l.includes(action)));
	if (missing.length) {
		const rules = missing.map(({ prefix, action }) => `${action.toLowerCase()} under ${prefix}`).join(', ');
		problems.push(`${BUCKET} is missing the lifecycle rules to ${rules}: \`pnpm exec wrangler r2 bucket lifecycle set ${BUCKET} --file r2-lifecycle.json\`.`);
	}
}

// 3. The type check and the tests.
for (const script of ['check', 'test']) {
	const r = run('pnpm', ['run', script]);
	if (r.status !== 0) problems.push(`\`pnpm run ${script}\` failed:\n${(r.stdout + r.stderr).trim().split('\n').slice(-30).join('\n')}`);
}

if (problems.length) {
	console.error(`Not deploying. Fix these first (share/DEPLOY.md):\n\n${problems.map((p) => `- ${p}`).join('\n\n')}`);
	process.exit(1);
}
console.log('Deploy check passed: secrets set, lifecycle rules in place, type check and tests green.');
