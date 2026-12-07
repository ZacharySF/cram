# CRAM share service

The Cloudflare Worker behind `https://cram.songseeker.cc`: it stores `.cram` course bundles in R2 behind unlisted
links, serves the share page people open, and gives the local `cram` server the API it publishes and checks updates
with. The API is specified in [docs/sharing.md § Share service](../docs/sharing.md#share-service-share-cloudflare-worker--r2-cramsongseekercc).

## Layout

| Path | What |
|---|---|
| `src/index.ts` | Routing, the `/v1/shares` API, write limits, tokens |
| `src/bundle.ts` | Upload validation: a real ZIP with a version-1 `manifest.json` (only `manifest.json` and `course.json` are inflated) |
| `src/store.ts` | R2 layout, conditional writes, revision pruning |
| `src/pages.ts` | `/s/:id`, `/`, and the removed / not-found pages (inline CSS and canvas dither, CSP with a per-response nonce) |
| `public/` | Static assets served before the Worker: self-hosted fonts (OFL licences alongside), `og.png` (the README hero), `favicon.svg` |
| `test/api.test.ts` | API tests in the Workers runtime (`@cloudflare/vitest-plugin`) |

## Bindings

| Binding | Kind | Config |
|---|---|---|
| `SHARES` | R2 bucket | `cram-shares` (`wrangler r2 bucket create cram-shares`) |
| `WRITE_LIMIT` | Workers Rate Limiting | 20 requests / 60 s, keyed by `CF-Connecting-IP`, applied to `POST` and `PUT` |

R2 layout: `shares/<id>/meta.json` (`{ revision, updatedAt, tokenHash, manifest, bytes, exam }`) and
`shares/<id>/<revision>.cram`. After `DELETE` only a tombstone `meta.json` (`{ removedAt, tokenHash }`) is left, so
the page can answer 410 "This share was removed" instead of 404. `exam` is copied from `course.json` for the page.

## Limits

- 50 MB per bundle (413 past that, checked before and while the body arrives).
- `manifest.json` and `course.json` at most 1 MB each.
- 20 creates/updates per IP per minute (429 with `Retry-After: 60`).
- The last 5 revisions are kept; older ones answer 404 on `GET /v1/shares/:id/bundle?revision=n`.
- Ids: 10 Crockford base32 characters. Edit tokens: 32 random bytes, base64url; only their SHA-256 is stored and it's
  compared in constant time.
- Concurrent publishes of the same share: both R2 writes are conditional, so the loser gets 409 and retries.

## Develop and deploy

```sh
pnpm install
pnpm test            # vitest in workerd (Miniflare R2 + rate limiter)
pnpm check           # tsc
pnpm dev             # wrangler dev on :8787 with a local R2
pnpm exec wrangler deploy
```

`wrangler.jsonc` deploys to the `cram.songseeker.cc` custom domain only (`workers_dev` and preview URLs are off).
After changing bindings, run `pnpm types` to regenerate `worker-configuration.d.ts`.
