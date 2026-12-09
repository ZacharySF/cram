# CRAM share service

The Cloudflare Worker behind `https://cram.songseeker.cc`: it stores `.cram` course bundles in R2 behind unlisted
links, serves the share page people open, and gives the local `cram` server the API it publishes and checks updates
with. It is also the one online place for accounts: Google sign-in, profiles with the courses people list, friends and
the inbox of courses they send each other ([§ Accounts](#accounts)). The share API is specified in
[docs/sharing.md § Share service](../docs/sharing.md#share-service-share-cloudflare-worker--r2-cramsongseekercc).

## Layout

| Path | What |
|---|---|
| `src/index.ts` | Routing, the `/v1/shares` API, tokens |
| `src/bundle.ts` | Upload validation: a real ZIP with a version-1 `manifest.json` (only `manifest.json` and `course.json` are inflated) |
| `src/store.ts` | R2 layout, conditional writes, revision pruning |
| `src/pages.ts` | `/s/:id`, `/`, and the removed / not-found / sign-in-failed pages (inline CSS and canvas dither, CSP with a per-response nonce) |
| `src/http.ts` | JSON errors, CORS, redirects, the write limit |
| `src/accounts.ts` | Routing for the account API (`/v1/auth`, `/v1/me`, `/v1/users`, `/v1/friends`, `/v1/inbox`) |
| `src/auth.ts` | Google sign-in: start, callback, one-time codes, sessions |
| `src/users.ts` | People: by id, Google `sub` and email; `PATCH /v1/me` |
| `src/profiles.ts` | Profile course listings and what each viewer may see of them |
| `src/similar.ts` | "Similar to your MATH 251 · 82% the same units" |
| `src/friends.ts` | Friend requests and the inbox |
| `src/docs.ts` | JSON documents in R2 with conditional read-modify-write |
| `public/` | Static assets served before the Worker: self-hosted fonts (OFL licences alongside), `og.png` (the README hero), `favicon.svg` |
| `test/api.test.ts` | Share API tests in the Workers runtime (`@cloudflare/vitest-plugin`) |
| `test/accounts.test.ts` | Account API tests, with Google's token and userinfo endpoints stubbed |

## Bindings

| Binding | Kind | Config |
|---|---|---|
| `SHARES` | R2 bucket | `cram-shares` (`wrangler r2 bucket create cram-shares`) |
| `WRITE_LIMIT` | Workers Rate Limiting | 20 requests / 60 s, keyed by `CF-Connecting-IP`, applied to share uploads and every account write |
| `GOOGLE_CLIENT_ID` | Secret | OAuth client id of the Google Cloud "Web application" client (`wrangler secret put GOOGLE_CLIENT_ID`) |
| `GOOGLE_CLIENT_SECRET` | Secret | Its client secret (`wrangler secret put GOOGLE_CLIENT_SECRET`); never leaves the Worker |

R2 layout: `shares/<id>/meta.json` (`{ revision, updatedAt, tokenHash, manifest, bytes, exam }`) and
`shares/<id>/<revision>.cram`. After `DELETE` only a tombstone `meta.json` (`{ removedAt, tokenHash }`) is left, so
the page can answer 410 "This share was removed" instead of 404. `exam` is copied from `course.json` for the page.

## Limits

- 50 MB per bundle (413 past that, checked before and while the body arrives).
- `manifest.json` and `course.json` at most 1 MB each.
- 20 creates/updates per IP per minute (429 with `Retry-After: 60`), shared with account writes.
- The last 5 revisions are kept; older ones answer 404 on `GET /v1/shares/:id/bundle?revision=n`.
- Ids: 10 Crockford base32 characters. Edit tokens: 32 random bytes, base64url; only their SHA-256 is stored and it's
  compared in constant time.
- Concurrent publishes of the same share: both R2 writes are conditional, so the loser gets 409 and retries.

## Accounts

Everything is JSON (errors as `{ message }`) and needs `Authorization: Bearer <session token>` except the four
`/v1/auth` routes. A missing, unknown or revoked session answers 401. Writes (`POST`, `PUT`, `PATCH`, `DELETE`, plus
`auth/google/start`) count against `WRITE_LIMIT` (429 "Too many changes from this address").

### Google sign-in

The desktop app can't keep a client secret, so the Worker does the OAuth code flow and hands the local `cram` a
session token. Google's authorised redirect URI: `https://cram.songseeker.cc/v1/auth/google/callback`.

| Method & path | Does |
|---|---|
| `GET /v1/auth/google/start?return=<url>&state=<s>` | `return` must be `http://127.0.0.1:<port>/api/auth/callback` or the same on `localhost` (400 otherwise); `state` 8–256 of `A-Z a-z 0-9 . _ ~ -`. Stores the login (10 min) and 302s to Google with scopes `openid email profile` and its own random state. 503 when the secrets aren't set. |
| `GET /v1/auth/google/callback?code&state` | Google's return. Takes the login once, trades the code at Google's token endpoint, reads userinfo, upserts the person by Google `sub`, and 302s to `return?state=<s>&code=<one-time code>`. On failure it 302s to `return?state=<s>&error=<e>` with `e` = Google's error (`access_denied` when they cancel), `unverified_email`, `missing_code` or `google_failed`. An unknown, reused or expired state gets a 400 page. |
| `POST /v1/auth/exchange { code }` | → `{ token, user: Me }`. The code works once, within 60 s (400 otherwise). |
| `POST /v1/auth/signout` | Revokes the bearer session → 204. |

On later sign-ins email and photo follow Google; the name, school and major are the person's own.

### People, courses, friends, inbox

| Method & path | Does |
|---|---|
| `GET /v1/me` | → `Me { id, name, email, picture, school, major, friends }` (strings are `""` when unset, `friends` is a count) |
| `PATCH /v1/me { name?, school?, major? }` | Trimmed; name 1–80 characters, school and major up to 120 → `Me` |
| `GET /v1/users/:id` | → `Profile { id, name, picture, school, major, friends, isFriend, isMe, courses }` (no email). `courses` only holds what the viewer may see: `public` to anyone signed in, `friends` to friends and the owner, `private` to the owner. On someone else's profile, courses like one of the viewer's come first with `similarTo` (the viewer's course code, or title when it has none) and `overlap` (0–1). |
| `PUT /v1/me/courses/:shareId { code, title, units, visibility }` | Lists a live share on your profile; needs its edit token in `X-Share-Token` (401 without or wrong, 404 unknown share, 410 removed) → `ProfileCourse { shareId, code, title, units, visibility, updatedAt }`. A share sits on one profile: listing it moves it off whoever listed it before. |
| `DELETE /v1/me/courses/:shareId` | Unlists → 204. Deleting the share (`DELETE /v1/shares/:id`) unlists it too. |
| `GET /v1/friends` | → `{ friends: Person[], incoming: Request[], outgoing: Request[] }`, `Person { id, name, picture, school }`, `Request { id, person, at }` |
| `POST /v1/friends/requests { email }` | Case-insensitive. 404 "No one with that email uses CRAM yet", 400 for your own, 409 if already friends; asking again keeps the one request; asking someone who already asked you accepts theirs. → the friends lists |
| `POST /v1/friends/requests/:id/accept` · `…/decline` | Decline also takes back a request you sent. 404 when the request is gone. → the friends lists |
| `DELETE /v1/friends/:userId` | On both sides → the friends lists |
| `POST /v1/inbox { to, shareId, note }` | Friends only (403), note up to 1000 characters → 201 `{ id }` |
| `GET /v1/inbox` | → `Sent[] { id, from: Person, shareId, code, title, note, at, prebaked }`, newest first, without shares taken down since. `code`/`title` come from the share's profile listing, else the manifest's `subject`/`title`; `prebaked` is the manifest's `includes.probes`. The last 100 are kept. |
| `DELETE /v1/inbox/:id` | → 204 |

Similarity: a course matches one of yours when the codes are equal ignoring case and spaces, or at least 40% of title
words are shared (Sørensen–Dice, filler words like "and", "of", "with" left out). `overlap` is the Dice score of the two
shares' module names when both manifests list modules, else of the title words.

### R2 layout under `accounts/`

| Key | Holds |
|---|---|
| `users/<id>.json` | `{ id, sub, name, email, picture, school, major, createdAt, updatedAt }`; ids are share-style 10-character Crockford base32 |
| `google/<sub>.json`, `emails/<sha256 of lowercased email>.json` | `{ id }` lookups |
| `logins/<sha256>.json`, `codes/<sha256>.json`, `sessions/<sha256>.json` | Sign-ins in flight, one-time codes, sessions, each keyed by its token's hash (the token is never stored). Logins and codes are taken with a conditional write, so each works once. |
| `courses/<userId>.json`, `listings/<shareId>.json` | A person's listings `{ courses: { [shareId]: { …ProfileCourse, modules } } }`; which profile a share is on |
| `friends/<userId>.json` | `{ friends: { id: since }, incoming: { requestId: { from, at } }, outgoing: { requestId: { to, at } } }`, kept in step on both sides |
| `inbox/<userId>.json` | `{ items: [...] }`, oldest first |

Every read-modify-write is conditional on the object's etag and retried, so concurrent changes don't overwrite each
other. Abandoned sign-ins leave small `logins/` and `codes/` objects behind; expire them with lifecycle rules:

```sh
pnpm exec wrangler r2 bucket lifecycle add cram-shares expire-logins accounts/logins/ --expire-days 1
pnpm exec wrangler r2 bucket lifecycle add cram-shares expire-codes accounts/codes/ --expire-days 1
```

## Develop and deploy

```sh
pnpm install
pnpm test            # vitest in workerd (Miniflare R2 + rate limiter, test Google secrets, Google stubbed)
pnpm check           # tsc
pnpm dev             # wrangler dev on :8787 with a local R2 (put GOOGLE_CLIENT_ID/SECRET in .dev.vars for sign-in)
pnpm exec wrangler secret put GOOGLE_CLIENT_ID
pnpm exec wrangler secret put GOOGLE_CLIENT_SECRET
pnpm exec wrangler deploy
```

Google Cloud console: an OAuth 2.0 client of type "Web application" with the authorised redirect URI
`https://cram.songseeker.cc/v1/auth/google/callback` (add `http://localhost:8787/v1/auth/google/callback` for
`pnpm dev`), and the consent screen's scopes `openid`, `email`, `profile`.

`wrangler.jsonc` deploys to the `cram.songseeker.cc` custom domain only (`workers_dev` and preview URLs are off) and
lists both secrets under `secrets.required`. After changing bindings or secrets, run `pnpm types` to regenerate
`worker-configuration.d.ts`.
