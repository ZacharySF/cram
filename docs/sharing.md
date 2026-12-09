# Sharing courses

A course can be shared as a **`.cram` file** (send it anywhere) or a **share link** on the share service
(`https://cram.songseeker.cc/s/<id>`). The person who opens it gets the map, cards and whatever else the sharer
included, and starts with fresh progress. When the sharer publishes an update, people who imported the link see
"An update is ready" and can apply it without losing their progress or their own edits.

What is never shared: card memory (FSRS state), review logs, quiz attempts and answers, mastery, `started_at`,
plan overrides, agent session files, absolute file paths, the model setting.

## Bundle format (`.cram`, version 1)

A ZIP (deflate) with:

| Entry | Content |
|---|---|
| `manifest.json` | `{ format: "cram-course", version: 1, revision, title, subject, author, note, createdAt, counts: {units, cards, quizzes, sources, chats}, includes: {quizzes, sources, chats, examDate}, modules: string[] }` |
| `course.json` | `{ title, subject, examLabel, examAt: number \| null, settings: CourseSettings minus model }` (`examAt` null unless `includeExamDate`) |
| `units.json` | `[{ key, title, summary, objectives, estMinutes, weight, module, sourceRefs: [{ sourceKey, locator }] }]` |
| `prereqs.json` | `[{ from: key, to: key }]` (both ends in the shared set) |
| `cards.json` | `[{ key, unitKey, kind, front, back, explanation, hint, sourceLocator, suspended }]` |
| `quizzes.json` | optional: `[{ key, title, config: QuizConfig with unitKeys instead of unitIds, questions: [Question with unitKey] }]` |
| `sources.json` | `[{ key, name, kind, bytes, included }]` (always present: page refs point at these) |
| `sources/<key>/<name>` | optional: the files, when `includeSources` |
| `chats/<key>.json` | optional: `{ key, title, role, unitKeys, parentKey, excerpt, messages: [{ author, text, tool, widget, at }] }` |

`key` = the entity's stable id on the sharer's machine: its `origin_key` if it was itself imported, else its local id.
Keys never change between revisions, which is what makes updates mergeable.

Limits: 50 MB per bundle, 2,000 units, 50,000 cards. Importers validate every JSON entry (serde), reject paths with
`..` or absolute paths, and cap decompressed size at 200 MB (zip-bomb guard).

## Importing and updating (cram-core `share` module, pure)

Every imported unit, card, quiz, source and chat stores `origin_key` and `origin_hash` (hash of the imported
content). Applying a newer revision of the same share:

- **Units**: new key → add. Same key, content changed upstream → update, unless the local content hash differs from
  `origin_hash` (you edited it) → keep yours, count `kept_local_edits`. Gone upstream → delete if it has no progress
  (not started, no reviewed card, no checkpoint), else keep and list in `units_kept`.
- **Prerequisites**: between imported units, the set becomes upstream's (edges that would close a loop with your
  own edges are skipped). Edges touching your own units are untouched.
- **Cards**: same rules as units; updating text keeps memory. Gone upstream: delete if never reviewed, else suspend.
- **Quizzes / sources / chats**: new ones are added; existing ones are left alone.
- The course's title/subject/exam/settings are not changed by updates (they're yours after import), except an exam
  date is filled in if you had none.

The core exposes `share::plan_merge(current, incoming) -> (MergePlan, MergeReport)`; the server applies the plan in
one transaction. A first import is a merge into an empty course.

## Share service (`share/`, Cloudflare Worker + R2, `cram.songseeker.cc`)

| Method & path | Does |
|---|---|
| `POST /v1/shares` | Body: bundle bytes (`application/zip`). Validates the manifest. → `201 { id, revision: 1, editToken, url }` |
| `PUT /v1/shares/:id` | `Authorization: Bearer <editToken>`, body: bundle → `{ id, revision, url }` (revision + 1) |
| `DELETE /v1/shares/:id` | `Authorization: Bearer <editToken>` → 204; the page then says the share was removed |
| `GET /v1/shares/:id` | → `{ id, revision, updatedAt, bytes, manifest }` |
| `GET /v1/shares/:id/bundle[?revision=n]` | → the `.cram` file (`Content-Disposition: attachment`) |
| `GET /s/:id` | HTML share page: title, author, note, modules and counts, **Open in CRAM** (→ `http://127.0.0.1:7357/import?share=<page url>`), **Download .cram**, and how to get CRAM |
| `GET /` | A short page about CRAM linking the GitHub repo |

- Ids: 10 chars of Crockford base32 (unguessable enough for unlisted links). Edit tokens: 32 random bytes,
  base64url; only the SHA-256 is stored.
- R2 layout: `shares/<id>/meta.json` (`{ revision, updatedAt, tokenHash, manifest, bytes }`), `shares/<id>/<revision>.cram`;
  the last 5 revisions are kept.
- Abuse limits: 50 MB body, Workers Rate Limiting binding: 20 creates/updates per IP per minute.
- CORS: `GET` open; writes are server-to-server from the local `cram` (no browser CORS needed).

## Local API additions (`/api`)

| Method & path | Body → Response |
|---|---|
| POST `/courses/:id/export` | `ShareOptions` → the `.cram` file (`Content-Disposition: attachment; filename="<title>.cram"`) |
| POST `/courses/:id/publish` | `ShareOptions` → `PublishResult` (creates the share the first time, else a new revision) |
| DELETE `/courses/:id/publish` | → 204 (deletes the share on the service and clears `course.share`) |
| GET `/courses/:id/update` | → `UpdateCheck` (asks the service for the origin share's latest revision and dry-runs the merge) |
| POST `/courses/:id/update` | → `MergeReport` (downloads, merges, bumps `origin.revision`; emits GraphChanged/CardsChanged) |
| POST `/import/preview` | multipart `file` (a `.cram`) **or** JSON `ImportFromUrl` → `ImportPreview` |
| POST `/import/:token` | → `Course` (new course, or the updated existing one when `existing_course_id` was set) |

`course.share.stale` is computed: content (units, prereqs, cards, and quizzes/sources/chats when included) hashed
now vs. at the last publish. `CRAM_SHARE_URL` overrides the service base URL (default `https://cram.songseeker.cc`).

## Accounts on this computer (`cram-server` `account` module)

Identity, profiles, friends and the inbox live on the share service (`share/README.md` § Accounts). The local server
keeps the session token (table `account`, migration 009: `token`, the last `Me` seen, `skipped`) and attaches it to
every account call; the UI never sees it. A 401 from the service signs this computer out. Offline, `GET /account`
answers the last `Me` seen.

Without an online account the learner can make a profile kept on this computer (`account.local_json`, migration 011:
`LocalProfile { name, school, major, picture }`). Home, the sidebar and `/profile` show it (with every course here and
who can see it); `/friends` and `/u/:id` say they need the online account. Signing in or out of Google leaves it; the
first sign-in after making it fills the online profile's empty name, school and major from it (`PATCH /v1/me` with only
those fields; a failure only logs).

Its photo (migration 012: `photo_ext`, `photo_rev`) is a file in the data directory, `profile/photo.<png|jpg|webp>`,
one at a time. The page crops it to 512×512 WebP (JPEG where the browser can't write WebP) before uploading; the server
still checks the first bytes (PNG, JPEG or WebP, whatever the content type says) and the size (5 MB). `picture` is
`/api/profile/local/photo?v=<rev>`, a new URL per upload or removal (served `immutable`), or empty: the face is then
Google's photo when signed in, else the name's initials. A photo uploaded here wins over Google's on this computer; it
isn't sent to the online profile (the share service has no photo upload yet).

| Method & path | Body → Response |
|---|---|
| GET `/account` | → `Account { signedIn, me?, skipped, local? }` |
| GET `/profile/local` | → `LocalProfile` or `null` |
| PUT `/profile/local` | `LocalProfile` → `LocalProfile` (trimmed; 400 for an empty name; `picture` ignored) |
| PUT `/profile/local/photo` | raw PNG/JPEG/WebP body → `LocalProfile`: replaces the photo. 400 for anything else, 413 over 5 MB; 400 "Make your profile first" when signed out without a profile, signed in without one it is made from `Me` |
| GET `/profile/local/photo[?v=rev]` | → the photo with its content type (`?v` cached for good, bare `no-cache`); 404 when none |
| DELETE `/profile/local/photo` | → `LocalProfile` or `null` (back to Google's photo or initials; nothing to remove is fine) |
| POST `/auth/start` | → `AuthStart { url }`: the service's Google start, `return` = `http://<Host the browser used>/api/auth/callback` (127.0.0.1 or localhost only), `state` random and kept here 15 min. Asks the service first (`GET /v1/auth/google/start` without a return address, which a service set up for Google turns down with 400): 404 (accounts not deployed) or 501/503 (no Google secrets) → 503 "Google sign-in isn't set up yet. Make a profile on this computer for now." |
| GET `/auth/callback?code&state[&error]` | Checks the state once, trades the code (`POST /v1/auth/exchange`), stores the token, then redirects to `/`, or to `/?signinError=<sentence>` |
| POST `/auth/signout` | → 204 (revokes on the service when reachable, forgets here) |
| POST `/account/skip` | → 204 ("Use without an account"; signing in later clears it) |
| PATCH `/account/me` | `MePatch` → `Me` |
| GET `/users/:id` | → `Profile` |
| GET `/friends` · POST `/friends/requests` `{ email }` · POST `/friends/requests/:id/accept` · `/decline` · DELETE `/friends/:userId` | → `Friends` |
| GET `/inbox` | → `InboxItem[]` |
| POST `/inbox/:id/open` | → `ImportPreview` of the sent share (confirm with `POST /import/:token`) |
| DELETE `/inbox/:id` | → 204 |
| POST `/courses/:id/send` | `SendCourse { to: userId[], note }` → `SentCourse { sent, course }`: publishes first when the course has no share (whole course, quizzes, no files or chats, author = your name) or its share is stale (same options), then one inbox item per friend |

`Course.visibility` (`private` default, `friends`, `public`) is set by `NewCourse`/`CoursePatch`. A published,
non-private course is listed on the profile (`PUT /v1/me/courses/:shareId` with the edit token in `X-Share-Token`;
code = the subject before " — ", units = the unit count) on publish, on a visibility/title/subject change, and for
every such course after signing in; setting it private, unpublishing or deleting the course unlists it. Listing
failures are logged and never fail the change that triggered them.
