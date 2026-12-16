# CRAM share service

The Cloudflare Worker behind `https://cram.songseeker.cc`: it stores `.cram` course bundles in R2 behind unlisted
links, serves the share page people open, and gives the local `cram` server the API it publishes and checks updates
with. It is also the one online place for the optional accounts: sign-in, profiles with the courses people list,
friends, and the inbox of courses they send each other ([§ Accounts](#accounts)). The share API is specified in
[docs/sharing.md § Share service](../docs/sharing.md#share-service-share-cloudflare-worker--r2-cramsongseekercc).

It is **not deployed** with accounts yet. [`DEPLOY.md`](DEPLOY.md) is the checklist, and `pnpm run deploy` refuses
to deploy until it is done.

## Layout

| Path | What |
|---|---|
| `src/index.ts` | Routing, the `/v1/shares` API, tokens, the pages' routes |
| `src/bundle.ts` | Upload validation: a real ZIP with a version 1 or 2 `manifest.json` (only `manifest.json` and `course.json` are inflated) |
| `src/store.ts` | R2 layout, conditional writes, revision pruning |
| `src/pages.ts` | `/s/:id`, `/`, `/link`, `/f/:code`, `/privacy`, and the removed / not-found / signed-in / sign-in-failed pages (inline CSS and canvas dither, CSP with a per-response nonce) |
| `src/http.ts` | JSON errors, CORS, redirects, the rate limits (an IPv6 /64 counts as one address) |
| `src/accounts.ts` | Routing for the account API (`/v1/auth`, `/v1/me`, `/v1/users`, `/v1/friends`, `/v1/inbox`), deleting an account |
| `src/auth.ts` | Device sign-in with Google, sessions |
| `src/users.ts` | People: by id, Google `sub` and (only when findable) email; `PATCH /v1/me`, profile photos |
| `src/photo.ts` | Profile photos: PNG, JPEG or WebP by their bytes, stored without metadata |
| `src/profiles.ts` | Profile course listings and what each viewer may see of them |
| `src/similar.ts` | "Similar to your MATH 251 · 82% the same units" |
| `src/friends.ts` | Friend requests, invites, blocks and the inbox |
| `src/docs.ts` | JSON documents in R2 with conditional read-modify-write |
| `src/ids.ts` | Ids, tokens, codes, hashing |
| `public/` | Static assets served before the Worker: self-hosted fonts (OFL licences alongside), `og.png` (the README hero), and the CRAM mark copied from `brand/`: the header lockups (`cram-lockup.svg`, `cram-lockup-large.svg`), `favicon.svg`, `favicon.ico`, `apple-touch-icon.png` |
| `test/api.test.ts` | Share API and page tests in the Workers runtime (`@cloudflare/vitest-plugin`) |
| `test/accounts.test.ts` | Account API tests (device sign-in, sessions, photos, listings, requests, invites, blocks, inbox, deletion, rate limits), with Google stubbed |
| `scripts/deploy-check.mjs` | `pnpm run deploy:check`: secrets, lifecycle rules, type check, tests |
| `r2-lifecycle.json` | The bucket's expiry rules |
| `DEPLOY.md` | How to deploy, step by step |

## Bindings

| Binding | Kind | Config |
|---|---|---|
| `SHARES` | R2 bucket | `cram-shares` (`wrangler r2 bucket create cram-shares`) |
| `UPLOAD_LIMIT` | Workers Rate Limiting | 20 share creates/updates per address per minute |
| `ACCOUNT_LIMIT` | Workers Rate Limiting | 30 account writes per minute, counted per account and per address, each its own budget |
| `SIGNIN_LIMIT` | Workers Rate Limiting | 10 sign-in starts or codes typed on `/link` per address per minute |
| `POLL_LIMIT` | Workers Rate Limiting | 60 sign-in polls per address per minute (CRAM asks every 3 seconds) |
| `GOOGLE_CLIENT_ID` | Secret | OAuth client id of the Google Cloud "Web application" client, in the owner's own project |
| `GOOGLE_CLIENT_SECRET` | Secret | Its client secret; never leaves the Worker |

The four rate limits use namespace ids 7357 to 7360, which must be unused by any other Worker on the account.

R2 layout: `shares/<id>/meta.json` (`{ revision, updatedAt, tokenHash, manifest, bytes, exam, keys? }`) and
`shares/<id>/<revision>.cram`, or `shares/<id>/upload-<upload>.cram` for a revision uploaded in parts (`keys` maps
those revisions to their objects); `uploads/<upload>.json` while an upload in parts is under way. After `DELETE` only a tombstone `meta.json` (`{ removedAt, tokenHash }`) is left, so
the page can answer 410 "This share was removed" instead of 404. `exam` is copied from `course.json` for the page.

## Limits

- 1 GB per bundle (`MAX_BUNDLE_BYTES`); one request takes at most 50 MB (`MAX_PART_BYTES`; Cloudflare refuses bodies
  over 100 MB), checked before and while the body arrives (413). A bigger bundle goes up in parts (`src/uploads.ts`,
  docs/sharing.md): parts of exactly 50 MB but the last, validated by reading the zip's directory a range at a time.
- An upload in parts not completed within a day is forgotten, and its parts are aborted (r2-lifecycle.json).
- `manifest.json` and `course.json` at most 1 MB each; account JSON bodies at most 16 KB; photos at most 2 MB.
- The rate limits above answer 429 with `Retry-After: 60`.
- The last 5 revisions are kept; older ones answer 404 on `GET /v1/shares/:id/bundle?revision=n`.
- Ids: 10 Crockford base32 characters. Edit tokens: 32 random bytes, base64url; only their SHA-256 is stored and it's
  compared in constant time.
- Concurrent publishes of the same share: both R2 writes are conditional, so the loser gets 409 and retries.

## Accounts

Accounts are optional: CRAM works without one, offline, forever. Everything is JSON (errors as `{ message }`) and
needs `Authorization: Bearer <session token>` except the `/v1/auth` routes and `GET /v1/users/:id/photo`. A missing,
unknown, expired or revoked session answers 401. Writes count against `ACCOUNT_LIMIT` ("Too many changes at once.
Wait a minute and try again."). `https://cram.songseeker.cc/privacy` lists everything kept here, in plain words.

### Device sign-in

CRAM runs on the learner's computer (in the desktop app, or as a server reached from a phone over the tailnet), so it
can't take a Google redirect and can't keep a client secret. The Worker does the Google side, and the local CRAM
collects a session with a secret only it holds:

1. CRAM keeps a random verifier and sends its SHA-256 (`challenge`, base64url) to `POST /v1/auth/device`.
2. It shows the 8-letter code it gets back and the `/link` page. The learner types the code there, on any device, and
   signs in with Google.
3. CRAM polls `POST /v1/auth/device/token` with its verifier. Only that verifier collects the session, so a code seen
   over a shoulder or a `/link` sent by someone else signs no one in anywhere but the CRAM that asked.

Google's authorised redirect URI: `https://cram.songseeker.cc/v1/auth/google/callback`.

| Method & path | Does |
|---|---|
| `POST /v1/auth/device { challenge }` | → `201 { device, code, verifyUrl, expiresAt, interval }`. The sign-in waits 10 minutes. 503 when the Google secrets aren't set. |
| `GET /link` · `POST /link` (form `code`) | The page where the code is typed; a code that is waiting goes on to Google (scopes `openid email profile`, `prompt=select_account`), anything else gets the page again with the reason. |
| `GET /v1/auth/google/callback?code&state` | Google's return. Takes the round trip once, reads the person, needs a verified email, upserts them by Google `sub`, settles the waiting sign-in, and shows "Signed in" (or why not: cancelled, unverified email, expired). |
| `POST /v1/auth/device/token { device, verifier }` | `{ status: "waiting" }`, then once `{ status: "done", token, user: Me }`. A wrong verifier ends that sign-in (403); expired is 410; denied is 403 with the reason. |
| `POST /v1/auth/signout` | Revokes the bearer session → 204. |

Sessions slide: each day's use moves the 30-day idle limit along (one write a day at most), and a session ends 180
days after sign-in whatever happens. Each person keeps at most 10; an eleventh sign-in ends the oldest. On later
sign-ins email and Google's photo follow Google; the name, school, major and an uploaded photo are the person's own.

### People, courses, friends, inbox

| Method & path | Does |
|---|---|
| `GET /v1/me` | → `Me { id, name, email, picture, school, major, friends, findable }` (strings are `""` when unset, `friends` is a count) |
| `PATCH /v1/me { name?, school?, major?, findable? }` | Trimmed; name 1–80 characters, school and major up to 120; `findable` turns "Let people find me by email" on or off (off by default) → `Me` |
| `DELETE /v1/me` | Deletes the account and everything kept for it: sessions, profile listings, friendships, requests either way, invites, inbox, photo, and the Google and email lookups → 204. Shares stay up: they belong to whoever holds their edit token. |
| `PUT /v1/me/photo` · `DELETE /v1/me/photo` | A PNG, JPEG or WebP (by its bytes, up to 2 MB), stored without its metadata (EXIF, XMP, ICC, comments, text chunks) → `Me`; delete goes back to Google's photo |
| `GET /v1/users/:id/photo[?v=]` | The uploaded photo, public like any profile picture |
| `GET /v1/users/:id` | → `Profile { id, name, picture, school, major, friends, isFriend, isMe, courses }` (no email). `courses` only holds what the viewer may see: `public` to anyone signed in, `friends` to friends and the owner, `private` to the owner. On someone else's profile, courses like one of the viewer's come first with `similarTo` and `overlap` (0–1). Someone who blocked you, or whom you blocked, is 404. |
| `PUT /v1/me/courses/:shareId { code, title, units, visibility }` | Lists a live share on your profile; needs its edit token in `X-Share-Token` (401 without or wrong, 404 unknown share, 410 removed) → `ProfileCourse`. A share sits on one profile: listing it moves it off whoever listed it before. |
| `DELETE /v1/me/courses/:shareId` | Unlists → 204. Deleting the share (`DELETE /v1/shares/:id`) unlists it too. |
| `GET /v1/friends` | → `{ friends, incoming, outgoing, blocked, invites }`; an outgoing request shows only the `label` you typed |
| `POST /v1/friends/requests { email }` | Always the same answer, whether or not anyone has the address, lets themselves be found, blocked you or declined you in the last 30 days: the request is listed under what you typed. It reaches the person only when none of that stands in the way. Asking the same address again keeps the one request. 20 a day and 50 waiting at most (429). → the friends lists |
| `POST /v1/friends/requests/:id/accept` · `…/decline` | Decline also takes back a request you sent; a declined person's requests reach no one for 30 days. → the friends lists |
| `POST /v1/friends/invites` | → `201 { id, code, url, expiresAt }`: a code (and `/f/<code>` page) that makes whoever uses it your friend, once, within 7 days. At most 5 waiting. |
| `POST /v1/friends/invites/redeem { code }` · `DELETE /v1/friends/invites/:id` | Use one (404 when used, cancelled, expired or between blocked people) or cancel one of yours → the friends lists |
| `POST /v1/friends/blocks { userId }` · `DELETE /v1/friends/blocks/:userId` | Block: no more friendship, requests, courses or profile between you, and they aren't told. Unblock. → the friends lists |
| `DELETE /v1/friends/:userId` | On both sides → the friends lists |
| `POST /v1/inbox { to, shareId, note }` | Friends only (403), note up to 1000 characters and for that friend alone → 201 `{ id }`. `prebaked` is read from the stored bundle, not taken from the sender. |
| `GET /v1/inbox` | → `Sent[] { id, from: Person, shareId, code, title, note, at, prebaked }`, newest first, without shares taken down since, senders who are gone, or people you blocked. The last 100 are kept. |
| `DELETE /v1/inbox/:id` | → 204 |

Similarity: a course matches one of yours when the codes are equal ignoring case and spaces, or at least 40% of title
words are shared (Sørensen–Dice, filler words like "and", "of", "with" left out). `overlap` is the Dice score of the two
shares' module names when both manifests list modules, else of the title words.

### R2 layout under `accounts/`

| Key | Holds |
|---|---|
| `users/<id>.json` | `{ id, sub, name, email, picture, school, major, findable, createdAt, updatedAt }`; ids are share-style 10-character Crockford base32 |
| `google/<sub>.json` | `{ id }` |
| `emails/<sha256 of lowercased email>.json` | `{ id }`, only while the person is findable by email |
| `photos/<id>` | An uploaded profile photo, without metadata |
| `devices/<sha256>.json`, `devicecodes/<sha256>.json`, `logins/<sha256>.json` | Sign-ins waiting, their codes, Google round trips, each keyed by its secret's hash (never the secret). Taken with a conditional write, so each works once. |
| `sessions/<sha256>.json`, `usersessions/<userId>.json` | Sessions and each person's list of them |
| `courses/<userId>.json`, `listings/<shareId>.json` | A person's listings `{ courses: { [shareId]: { …ProfileCourse, modules } } }`; which profile a share is on |
| `friends/<userId>.json` | Friends, requests either way, blocks, recent declines, requests sent today and open invites, kept in step on both sides |
| `invites/<sha256 of the code>.json` | `{ from, id, expiresAt }` |
| `inbox/<userId>.json` | `{ items: [...] }`, oldest first |

Every read-modify-write is conditional on the object's etag and retried, so concurrent changes don't overwrite each
other. The Worker checks every expiry itself; the lifecycle rules in `r2-lifecycle.json` delete what is left behind
(waiting sign-ins and codes after a day, invites after 8 days, sessions after 181 days). See `DEPLOY.md` § 2.

## Develop and deploy

```sh
pnpm install
pnpm test               # vitest in workerd (Miniflare R2 + rate limiters, test Google secrets, Google stubbed)
pnpm check              # tsc
pnpm dev                # wrangler dev on :8787 with a local R2 (see DEPLOY.md "Trying it locally first")
pnpm run deploy:check   # secrets, lifecycle rules, type check, tests
pnpm run deploy         # the same check, then wrangler deploy
```

Use `pnpm run deploy`: plain `pnpm deploy` is a different, built-in pnpm command. [`DEPLOY.md`](DEPLOY.md) has the
Google Cloud client (in your own project, redirect URI `https://cram.songseeker.cc/v1/auth/google/callback`, scopes
`openid`, `email`, `profile`), the secrets, the lifecycle rules, the rate-limit namespaces and the privacy page.

`wrangler.jsonc` deploys to the `cram.songseeker.cc` custom domain only (`workers_dev` and preview URLs are off) and
lists both secrets under `secrets.required`. After changing bindings or secrets, run `pnpm types` to regenerate
`worker-configuration.d.ts`.
