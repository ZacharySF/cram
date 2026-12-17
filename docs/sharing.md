# Sharing courses

A course can be shared as a **`.cram` file** (send it anywhere) or a **share link** on the share service
(`https://cram.songseeker.cc/s/<id>`). The person who opens it gets the map, cards and whatever else the sharer
included, and starts with fresh progress. When the sharer publishes an update, people who imported the link are told
by themselves (no button to press): an item in the bell's inbox and a line on the course's map with **Update**, which
applies it without losing their progress or their own edits. Settings shows the status ("Up to date · checked 2 hours
ago") with a Check now beside it.

What is never shared: card memory (FSRS state), review logs, quiz attempts and answers, mastery, `started_at`,
priors and struggling marks, agent session files, absolute file paths, the model setting.

## Bundle format (`.cram`, versions 1 and 2)

A ZIP (deflate) with:

| Entry | Content |
|---|---|
| `manifest.json` | `{ format: "cram-course", version: 1 \| 2, revision, title, subject, author, note, createdAt, counts: {units, cards, quizzes, sources, chats}, includes: {quizzes, sources, chats, examDate, probes}, modules: string[] }` (`probes` absent in files from before it) |
| `course.json` | `{ title, subject, examLabel, examAt: number \| null, settings: CourseSettings minus model }` (`examAt` null unless `includeExamDate`; `settings.dailyMinutes` is always the old default `[60,60,60,60,60,90,90]`, written only because older CRAM requires it, and ignored when read) |
| `units.json` | `[{ key, title, summary, objectives, estMinutes, weight, module, sourceRefs: [{ sourceKey, locator }] }]` |
| `prereqs.json` | `[{ from: key, to: key }]` (both ends in the shared set) |
| `cards.json` | `[{ key, unitKey, kind, front, back, explanation, hint, sourceLocator, suspended, provenance? }]`; `provenance` = `{ sourceKey, page?, quote }`, only when the card has one and its source is shared (left out otherwise, so older readers and older hashes are unchanged) |
| `quizzes.json` | optional: `[{ key, title, config: QuizConfig with unitKeys instead of unitIds, questions: [Question with unitKey] }]` |
| `sources.json` | `[{ key, name, kind, bytes, included }]`, files only (always present: page refs point at these) |
| `links.json` | version 2 only: `[{ key, name, kind: "link", bytes: 0, included: false, url }]`, the course's web links |
| `sources/<key>/<name>` | optional: the files, when `includeSources` |
| `chats/<key>.json` | optional: `{ key, title, role, unitKeys, parentKey, excerpt, messages: [{ author, text, tool, widget, at }] }` |
| `probes.json` | optional, "Works without AI": `[{ unitKey, tier, kind, prompt, choices, answer, tolerance, explanation, objective }]`, the course's Find what you know questions that still fit their units, with their answer keys (`answer` = the right choice's index, or the number). Written only when there are some; older CRAM ignores it. Readers reject a question whose unit isn't in the file or whose key can't be checked (multiple choice, true/false and number questions only) |

`key` = the entity's stable id on the sharer's machine: its `origin_key` if it was itself imported, else its local id.
Keys never change between revisions, which is what makes updates mergeable.

**Version 2** is written only when the course carries web links; everything else is still version 1, so older CRAM
opens it. An older CRAM given a version 2 file says "This course was made with a newer CRAM. Update CRAM to open it."
instead of calling it damaged. Readers accept 1 and 2 (a version 1 file from before links moved has them in
`sources.json`). Links go out only with the share sheet's sources choice (off by default; it covers files and
links), and the sheet lists them before publishing. On import every link is checked again with the one link check
(docs/architecture.md "Links"): anything that isn't a public `http(s)` address is left out and counted, and the rest
arrive not accepted, listed in the import preview with "Let the agents open these links".

Limits: 1 GB per bundle (`MAX_BUNDLE_BYTES` in `cram-core::share`, enough for a course with its textbooks), 2,000
units, 50,000 cards. Importers validate every JSON entry (serde), reject paths with `..` or absolute paths, and cap
decompressed size at 4 GB (`MAX_UNPACKED_BYTES`, the zip-bomb guard). Every message about size is worded from these
constants. `.cram` files are written to and read from disk (the data folder's `imports/`, emptied at start), never
held whole in memory: exports stream to the browser, imports stream from the upload or download to a file.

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
- **Ready-made questions** (`probes.json`): each goes into the course's Find what you know bank on the unit with its
  key, when that unit has no questions here yet and still is what the sharer wrote them for (`share::probes_for`), so
  a unit you edited, or one with questions of its own, keeps its own. They are stamped with the unit as it is, so
  editing it later makes them stale like any question.
- **Take it as it is / Edit it for me** (`ImportChoice.mode`, a new course only): as it is, no agent is started; Find
  what you know waits on the map when the file carries ready-made questions (checked here, no agent needed), and is
  Skipped when it doesn't, so the plan teaches every unit. Edit it for me starts Find what you know at once (from the
  ready-made questions, an agent writing the rest; with neither, the learner sorts the units) and the import card
  opens it in the dock. An update never touches priming.

The core exposes `share::plan_merge(current, incoming) -> (MergePlan, MergeReport)`; the server applies the plan in
one transaction. A first import is a merge into an empty course.

## Share service (`share/`, Cloudflare Worker + R2, `cram.songseeker.cc`)

| Method & path | Does |
|---|---|
| `POST /v1/shares` | Body: bundle bytes (`application/zip`). Validates the manifest (version 1 or 2). → `201 { id, revision: 1, editToken, url }` |
| `PUT /v1/shares/:id` | `Authorization: Bearer <editToken>`, body: bundle → `{ id, revision, url }` (revision + 1) |
| `POST /v1/uploads` | A bundle over 50 MB, in parts: JSON `{ bytes }`, or `{ bytes, share }` with `Authorization: Bearer <editToken>` for a new revision → `201 { upload, token, partBytes, parts }` |
| `PUT /v1/uploads/:upload/:n` | `Authorization: Bearer <token>`, body: part `n` (exactly `partBytes`, the last one the rest) → `{ part, etag }` |
| `POST /v1/uploads/:upload/complete` | `Authorization: Bearer <token>`, JSON `{ parts: [{ part, etag }, …] }` → as `POST /v1/shares` (new share) or `PUT /v1/shares/:id` (revision) |
| `DELETE /v1/uploads/:upload` | `Authorization: Bearer <token>` → 204; the parts are dropped |
| `DELETE /v1/shares/:id` | `Authorization: Bearer <editToken>` → 204; the page then says the share was removed, and it comes off any profile |
| `GET /v1/shares/:id` | → `{ id, revision, updatedAt, bytes, manifest }` |
| `GET /v1/shares/:id/bundle[?revision=n]` | → the `.cram` file (`Content-Disposition: attachment`) |
| `GET /s/:id` | HTML share page: title, author, note, modules and counts, **Open in CRAM** (→ `http://127.0.0.1:7357/import?share=<page url>`), **Download .cram**, a QR code of the page for a phone (the app's encoder, `web/src/lib/qr.ts`), and how to get CRAM |
| `GET /link` · `POST /link` | Where the learner types the sign-in code CRAM shows, then on to Google (see Accounts) |
| `GET /f/:code` | A friend invite page: the code to type on CRAM's Friends page, and a link that opens it in a CRAM on this computer |
| `GET /privacy` | Everything the service keeps, in plain words |
| `GET /` | A short page about CRAM linking the GitHub repo |

- Ids: 10 chars of Crockford base32 (unguessable enough for unlisted links). Edit tokens: 32 random bytes,
  base64url; only the SHA-256 is stored.
- R2 layout: `shares/<id>/meta.json` (`{ revision, updatedAt, tokenHash, manifest, bytes, keys? }`),
  `shares/<id>/<revision>.cram`, or `shares/<id>/upload-<upload>.cram` for a revision uploaded in parts (listed in
  `keys`; R2 can't rename); the last 5 revisions are kept.
- Uploads in parts: Cloudflare refuses request bodies over 100 MB, so a bundle over 50 MB (`MAX_PART_BYTES`) goes up as
  an R2 multipart upload through the Worker. CRAM sends the parts one after another and reports `ShareProgress`
  events (bytes up of the total) to the share sheet; any failure aborts the upload. The service reads the finished
  bundle's zip directory a range at a time to validate it, so nothing large sits in its memory. Upload records
  (`uploads/<upload>.json`) last a day. Every answer on `/v1/uploads` carries `X-Cram-Uploads: 1`: a 404 without it is
  a service from before uploads in parts, and CRAM then says it doesn't take courses over 50 MB yet (smaller ones
  still publish in one request).
- Abuse limits: 50 MB per request, 1 GB per bundle; 20 creates, updates or upload starts per address per minute (an
  IPv6 /64 counts as one address; the parts of an upload don't count).
- CORS: `GET` open; writes are server-to-server from the local `cram` (no browser CORS needed).

Accounts, rate limits and deploying are in [`share/README.md`](../share/README.md) and
[`share/DEPLOY.md`](../share/DEPLOY.md).

## Local API additions (`/api`)

| Method & path | Body → Response |
|---|---|
| POST `/courses/:id/export` | `ShareOptions` → the `.cram` file (`Content-Disposition: attachment; filename="<title>.cram"`) |
| POST `/courses/:id/publish` | `ShareOptions` → `PublishResult` (creates the share the first time, else a new revision; `ShareProgress` events while it uploads) |
| DELETE `/courses/:id/publish` | → 204 (deletes the share on the service and clears `course.share`) |
| GET `/courses/:id/update` | `?force=true` optional → `UpdateCheck` (asks the service for the origin share's latest revision and dry-runs the merge). Without `force` the last check, kept in `courses.update_check_json` (migration 029), answers for 3 hours (10 minutes after a failed one), adjusted to the revision applied since; `checkedAt` says when it asked |
| POST `/courses/:id/update` | → `MergeReport` (downloads, merges, bumps `origin.revision`; emits GraphChanged/CardsChanged) |
| POST `/import/preview` | multipart `file` (a `.cram`) **or** JSON `ImportFromUrl` → `ImportPreview` |
| POST `/import/:token` | optional `ImportChoice { acceptLinks, mode }` → `Course` (new course, or the updated existing one when `existing_course_id` was set; links are accepted only with `acceptLinks`; `mode` `asIs` (default) or `tailor`, above) |
| GET `/courses/:id/probes` | → `ProbeBank { unitIds, writing }`: the units with Find what you know questions that would go into a share |
| POST `/courses/:id/probes` | → `ProbeBank`: has an agent write questions for every unit without any (503 without omp); `writing` until they land |

**The share sheet** keeps to a few lines: the link in one row (Copy, open the share page, and a QR code of it in a
popover, `web/src/lib/qr.ts`: byte mode, level M, versions 1–10), one "Includes …" line that opens the options (what
to share, quizzes, chats, exam date, sources and links, **Works without AI**, name and note), and the footer: the
state ("Changed since revision 2 · 6 days ago" or "Up to date · revision 2"), Download .cram, Get a link / Publish
update, and Stop sharing… on the left with its confirmation. Works without AI is on by default when quizzes go too;
it says how many units have questions and offers to have the missing ones written (an AI step on the sharer's side).

`course.share.stale` is computed: content (units, prereqs, cards, and quizzes/sources/chats/ready-made questions when
included; questions count only when there are some, so older shares hash as before) hashed now vs. at the last
publish. `CRAM_SHARE_URL` overrides the service base URL (default `https://cram.songseeker.cc`).

## Accounts

Accounts are optional. Every feature but friends and sending courses works without one, offline, forever, and
signing out ("Go offline" in Settings › Account) works any time and keeps everything on this computer. A library with
courses opens straight to Home; the sign-in page offers itself once, on a first launch with no courses, with "Use
without an account" beside Google, and never nags after that.

Identity, profiles, friends and the inbox live on the share service ([`share/README.md`](../share/README.md)
§ Accounts); `https://cram.songseeker.cc/privacy` lists everything it keeps. The local server (`cram-server`
`account` module) keeps the session token in `cram.db` (an owner-only, 0600 file; table `account`, migration 009) and
attaches it to every account call; the UI never sees it. A 401 from the service signs this computer out. `GET
/account` answers at once from what is stored and looks the account up again in the background (at most once a
minute), sending `AccountChanged` when it changed, so Home never waits on the network.

### Signing in on any device

A **device sign-in**, so it works the same in the desktop app, in a browser on this computer and on a phone over the
tailnet:

1. `POST /auth/start`: CRAM makes a secret verifier (32 random bytes), keeps it in memory, and asks the service for a
   sign-in with its SHA-256. It shows the 8-letter code it gets ("KQTM-BXPD") and the page
   `cram.songseeker.cc/link`.
2. The learner opens that page on any device, types the code and signs in with Google there.
3. Meanwhile CRAM asks every few seconds with the verifier; once Google said yes, the service hands this CRAM, and
   only the holder of that verifier, a session. A code seen over a shoulder signs no one in anywhere else.

A sign-in waits 10 minutes at most, one at a time; starting another forgets the first. Signing in again replaces the
session this computer had. Sessions end after 30 days unused or 180 days after sign-in.

### Privacy

- **Findable by email is off by default** ("Let people find me by email", `Me.findable`). Friends add each other with
  an **invite**: an 8-letter code, or a link to `cram.songseeker.cc/f/<code>`, that works once and lasts a week.
- **Asking by email answers the same** whether or not anyone has the address, lets themselves be found, blocked you
  or declined you lately. Your request shows only what you typed until they accept, and they see who asked only if it
  reached them. Limits: 20 requests a day and 50 waiting; after a decline, that person's requests reach no one for 30
  days.
- **Block** someone: no friendship, requests, courses or profile between you any more, and they aren't told.
- **Photos** lose their metadata (location, camera, comments) on this computer and again on the service.
- **The profile made on this computer** stays here. On the first sign-in with one, CRAM asks once whether to put its
  name, school, major and photo online; nothing goes up until the answer is yes.
- **Delete online account** (on `/profile`) removes the account, its sessions, profile listings, friendships,
  requests, invites and inbox from the service. This computer signs out and keeps every course and its own profile.
  Shares stay up: they belong to whoever holds their edit token.

### The profile on this computer

Without an online account the learner can make a profile kept on this computer (`account.local_json`, migration 011:
`LocalProfile { name, school, major, picture }`). Home, the sidebar and `/profile` show it (with every course here and
who can see it); `/friends` and `/u/:id` say they need the online account. Signing in or out leaves it.

Its photo (migration 012: `photo_ext`, `photo_rev`) is a file in the data directory, `profile/photo.<png|jpg|webp>`,
one at a time. The page crops it to 512×512 WebP (JPEG where the browser can't write WebP) before uploading; the server
checks the first bytes (PNG, JPEG or WebP, whatever the content type says) and the size (5 MB) and strips the
metadata. `picture` is `/api/profile/local/photo?v=<rev>`, a new URL per upload or removal (served `immutable`), or
empty: the face is then the online photo when signed in, else the name's initials.

### Profile listings

`Course.visibility` (`private` default, `friends`, `public`) is set by `NewCourse`/`CoursePatch`. A published,
non-private course is listed on the profile (`PUT /v1/me/courses/:shareId` with the edit token in `X-Share-Token`;
code = the subject before " — ", units = the unit count). Listing changes go through a background queue
(`listing_queue`, migration 016) retried with backoff up to an hour, so editing, publishing and deleting never wait on
the service; every sign-in reconciles it (courses made private or deleted while signed out come off).

Taking a course **off** the profile fails closed: going Only me, unpublishing or deleting a listed course unlists it
first while signed in, and if the service can't be reached nothing changes and the app says why. Signed out, the
unlisting is queued for the next sign-in. "Remove from profile" on `/profile` does the same.

### Local routes (`/api`)

| Method & path | Body → Response |
|---|---|
| GET `/account` | → `Account { signedIn, me?, skipped, local?, profileOffer, pendingListings }` |
| DELETE `/account` | → 204 (Delete online account, as above) |
| POST `/account/skip` | → 204 ("Use without an account"; signing in later clears it) |
| POST `/account/profile-offer` | `ProfileOffer { upload }` → `Account` (the one question after the first sign-in) |
| PATCH `/account/me` | `MePatch { name?, school?, major?, findable? }` → `Me` |
| GET `/profile/local` | → `LocalProfile` or `null` |
| PUT `/profile/local` | `LocalProfile` → `LocalProfile` (trimmed; 400 for an empty name; `picture` ignored) |
| PUT `/profile/local/photo` | raw PNG/JPEG/WebP body → `LocalProfile`: replaces the photo. 400 for anything else, 413 over 5 MB; 400 "Make your profile first" when signed out without a profile, signed in without one it is made from `Me` |
| GET `/profile/local/photo[?v=rev]` | → the photo with its content type (`?v` cached for good, bare `no-cache`); 404 when none |
| DELETE `/profile/local/photo` | → `LocalProfile` or `null` (back to the online photo or initials; nothing to remove is fine) |
| DELETE `/profile/courses/:shareId` | → 204 ("Remove from profile": a course here goes to Only me, failing closed; one from another computer is unlisted directly) |
| POST `/auth/start` | → `AuthStart { code, url, expiresAt }`; 503 "Google sign-in isn't set up yet. Make a profile on this computer for now." when the service has no accounts |
| GET `/auth/status` | → `SignInStatus { state: idle \| waiting \| done \| expired \| failed, start?, message }` |
| DELETE `/auth/start` | → 204 (stops waiting) |
| POST `/auth/signout` | → 204 ("Go offline": revokes on the service when reachable, forgets here) |
| GET `/users/:id` | → `Profile` |
| GET `/friends` | → `Friends { friends, incoming, outgoing, blocked, invites }` |
| POST `/friends/requests` `AddFriend { email }` · POST `/friends/requests/:id/accept` · `/decline` · DELETE `/friends/:userId` | → `Friends` |
| POST `/friends/invites` | → `Invite { id, code, url, expiresAt }` (at most 5 waiting) |
| POST `/friends/invites/redeem` `RedeemInvite { code }` · DELETE `/friends/invites/:id` | → `Friends` |
| POST `/friends/blocks` `BlockPerson { userId }` · DELETE `/friends/blocks/:userId` | → `Friends` |
| GET `/inbox` | → `InboxItem[]` |
| POST `/inbox/:id/open` | → `ImportPreview` of the sent share (confirm with `POST /import/:token`) |
| DELETE `/inbox/:id` | → 204 |
| POST `/courses/:id/send` | `SendCourse { to: userId[], note, publish? }` → `SentCourse { sent, course }`: never publishes silently. With `publish` (the share sheet's choices, shown to the learner first) it publishes or brings the link up to date; without it a course never published is refused and a published one goes as last published. The note is for those friends only, never the share's public note. One inbox item per friend |
