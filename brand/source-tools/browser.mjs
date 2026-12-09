// Headless Chromium from the Nix Playwright bundle, driven by playwright-core.
import fs from 'node:fs';
import { chromium } from 'playwright-core';

function chromePath() {
	if (process.env.PLAYWRIGHT_CHROMIUM) return process.env.PLAYWRIGHT_CHROMIUM;
	for (const d of fs.readdirSync('/nix/store')) {
		if (!d.endsWith('-playwright-browsers')) continue;
		for (const c of fs.readdirSync(`/nix/store/${d}`)) {
			const p = `/nix/store/${d}/${c}/chrome-linux64/chrome`;
			if (c.startsWith('chromium-') && fs.existsSync(p)) return p;
		}
	}
	throw new Error('No Chromium found; set PLAYWRIGHT_CHROMIUM');
}

export const launch = () => chromium.launch({ executablePath: chromePath() });
