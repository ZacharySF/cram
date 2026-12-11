import { defineConfig } from 'vite';
import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-static';

// SvelteKit 3: Kit options live on the plugin. A static SPA: `ssr = false` in +layout.ts, every URL falls back to
// index.html, and the `cram` binary embeds `build/`.
export default defineConfig({
	plugins: [sveltekit({ adapter: adapter({ pages: 'build', assets: 'build', fallback: 'index.html' }) })],
	server: {
		port: 5173,
		strictPort: true,
		proxy: {
			// JSON routes and the SSE stream (`/api/events`) both go to the local server (`CRAM_API` for another one)
			'/api': { target: process.env.CRAM_API ?? 'http://127.0.0.1:7357', changeOrigin: false }
		}
	},
	optimizeDeps: { entries: ['src/**/*.svelte', 'src/**/*.ts'] }
});
