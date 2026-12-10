# Rework plan: Zachary's PRs #2–#5, from Michael's decisions

Source: `~/Downloads/cram-review-decisions.json` (saved 2026-12-09 06:01). 120 items: 75 take his, 9 keep
yours, 7 partial, 29 undecided (24 design-lab questions, `lab-no-pick-no-build`, `pr2-figures`, plus three
commented-only home items). Standing instruction (from `pr5-shared-with-you`): for everything kept, keep it
intuitive, fix every listed bug and security issue, improve what was noted, and make it fit what Michael likes.

## Starting point

`main` (f12c745) already contains all of Zachary's PRs. 75 of 120 items keep his work, so the rework goes
**forward from `main`** on a branch; nothing is reverted wholesale. Items marked "keep yours" are restored by
porting the 66103d4 code back in, not by reverting commits. His migrations 008 and 009 stay (they are additive
and keep their numbers); new migrations start at **010**. The live library (schema 7) upgrades through 008 →
009 → 010+ in one start.

## The look (applies to everything below)

Michael's verdict: **his layout, our look.**

- **Keep:** Hanken Grotesk for text, Geist Mono for labels and controls, Geist Pixel for the wordmark and big
  numbers (`pr2-figures` undecided → pixel digits stay, consistent with the font decision). Dusk/Ember/Tide,
  dither, hairlines, the dotted field.
- **Compromise on controls** (`pr2-controls`): our square controls with **slightly rounded corners** (≈4 px),
  a little dither on hover/selected; checkboxes and switches the same. No pills, no round chips, no Inter, no
  Fredoka.
- **Selected and hover states use dither** everywhere (Michael's mark on the rail: "selected is bad, NEED
  dither").
- **Cards on Home:** our panes, slightly transparent, no big "N cards due" (also forbidden by PRODUCT.md).
  The update chip from his version, restyled ours.
- **New logo** (`pr2-wordmark`, `pr2-import-page`): a real mark, not just type. Design 4–6 options in the
  pixel/dither world, put them in a compare-review page for Michael to pick, then use it on Home, the
  sidebar, the import page, the share page, the favicon and the desktop app icon.
- Every screen Zachary added (sidebar, wizard, tutor tabs, priming slides, review, palette, settings, sign-in,
  profile, friends, inbox) gets re-skinned to this.

## Workstreams

### A. Shell: sidebar + dock (pr3/pr4 take his; dock keep yours)
1. **Sidebar** from his PR #4: wordmark/logo, search, share, profile, course switcher as a block under the
   logo (our style), Begin, sections, collapse (`[`), folds to icons under 1140 px, phone bottom bar.
   No count next to Review. Rail selected state = dither fill; hover = faint dither.
2. **Begin** in the sidebar: thin orange outline that grows on hover, dither rising on hover, pressed = full.
3. **Agent dock back** on the right (`pr2-agent-dock-removed` keep yours; `pr2-tutor-page` keep in dock).
   - Resizable by dragging; presets: closed / side / **half and half** / **full screen** (drag to the edge or a
     button), remembered per course.
   - Looks like his Tutor page: **tabs** for open chats (kept, Michael was emphatic), his chat look (your
     message as a bubble, round send arrow, "Ask the tutor…"), his chat-tree picker reworked to fit the dock.
   - `/` opens and focuses the dock (no Tutor page any more); `[` folds the sidebar.
   - When a card or unit is selected, the dock is the right column next to it at whatever width it has.
4. **Selection bar** (New chat from this, Quote, Make a card) in our style. "New chat from this"
   (`pr2-tutor-split`, partial): opens the branch in a new dock tab with the quoted passage and the cursor in
   the box, so you type your question first (fixes P3-13, no empty agent turn).
5. **Map during a build:** builder progress is visible on the map again (keep yours) with the builder chat in
   the dock.

### B. New course (pr2-nc-* take his)
1. His six steps, restyled. Step 1 "Tell omp about this course" (voice or typing).
2. **Hearing** (`pr2-hear-parser`, partial): replace the 974-line rule parser with an **omp call** (a small
   worker with one host tool `submit_heard {course, subject, examAt, examLabel, minutesPerDay, worries[], …}`,
   same as quiz/priming writers). The chips UI stays (tick, untick, fix). Falls back to "type it in the next
   steps" when agents are off. Delete `heard.rs` and `/hear`'s rules; keep `/hear` as the endpoint.
3. Material step with links and videos (fixed per E).
4. **Per-weekday minutes** (partial: "most intuitive"): one number with a quiet "Different by weekday" that
   expands to seven fields (our old pattern), inside his step 5.
5. **Defaults** (`pr2-default-videos-cards`): videos **Off** with a one-tap "Find a few videos" (they cost
   agent time and do web searches; Michael can turn them on per course), Fill the blank **on**, 60 min a day.
6. **Building screen** (his quiet view): add a message box ("tell the builder anything") and **Stop**; stays
   autonomous. "We'll let you know" notice kept.

### C. Find what you know (priming)
1. **Where it lives** (`pr4-prime-fullscreen`, `pr2-prime-sort-result`, `pr4-prime-map-mode-removed`):
   restore the map mode: the session runs in the **dock** while the map colors itself on the left; dragging
   the dock to full screen gives his full-screen layout. Self-sort and result follow the same rule.
2. **Confidence** (`pr2-priming-rule-confidence`, partial): ask **before** the answer is revealed, on the
   question slide, using his 1–10 slider (our styling). The feedback slide then shows right/wrong and the
   explanation. Reason: confidence after seeing the result is distorted and erases sure-but-wrong answers,
   which are the most valuable signal. 1–10 maps to Guess (1–4) / Unsure (5–7) / Sure (8–10) for the rules.
3. **Flag** (`pr2-prime-flag`, `pr2-priming-flag-api`): renamed and re-meant: "I'm struggling with this".
   Flagged units get priority in the plan, the tutor starts there, and the question is not treated as bad.
   Server column renamed in migration 010 (`flagged` → `struggling`, data kept).
4. Restyle both slides (`pr2-prime-question`, `pr2-prime-feedback`) in our look, more intuitive.
5. Update docs/priming.md to the final design (it currently describes his version with wrong migration numbers).

### D. Review, palette, settings
1. Review card grows to fill the page; full-width rating row (his), our look.
2. Palette: bigger query line, Top hit, Ctrl 1–9 (his), our look.
3. Settings: his short page with "More settings", look picker up top, scheduler/sharing components; restore the
   explanations that matter where hints were cut; make sure every setting works.

### E. Links and videos as sources (bugs + security)
1. **Format compatibility (P2-4):** links in `.cram` bundles bump the bundle version to 2 when present; old
   apps get a clear "made with a newer CRAM" message instead of "damaged". Readers accept 1 and 2.
2. **Validation (security #1, P2-5):** one validator for links everywhere (add, import, agent `add_link`):
   http(s) only, public host only (no file paths, `file:`, localhost, loopback, private ranges, link-local,
   `.local`), max length. Imported links are listed in the import preview; agents are not told to read a link
   until it's been accepted.
3. **Sharing (security #6):** link addresses are covered by the share sheet's sources opt-in (off by default)
   and listed before publishing.
4. **Agent edits can't drop page refs (P3-10):** `add_link` appends; `update_unit` merges source refs unless
   explicitly replacing.
5. Sources page link row (globe + host) in our style.

### F. Accounts, friends, sharing (pr5 take his, make it safe)
**Principle:** fully optional, never nags, works offline forever, and Michael can switch back to offline any time.

1. **First run:** Home shows courses immediately. Sign-in is offered **once** as a calm card on first launch
   (his "sign-in is the first page" as an optional welcome step, with "Use without an account" equal weight),
   then never again unless chosen. No sign-in icon nagging after skipping; Settings › Account has "Sign in" /
   "Go offline (sign out and stop syncing)" at any time.
2. **Works on phone over the tailnet and in the desktop app:** replace the loopback-only redirect with a
   **device sign-in**: CRAM shows a short code and a link to `cram.songseeker.cc/link`; you sign in with Google
   there on any device; the local server, which holds a secret verifier (PKCE-style), polls and receives the
   session. Fixes the desktop lock-up (P2-6), the iPhone case, and the stolen-code issue (security #7).
3. **Privacy fixes (security #2):** friend requests answer the same whether or not the email exists; nothing
   about the person is shown until they accept; per-account caps, cooldown after decline, **block**, and a
   "Let people find me by email" switch, **off by default**: friends add each other with a short invite link or
   code instead. Rate limits per
   user and per IPv6 /64.
4. **Visibility fails closed (security #3):** changing to Only me or deleting a course unlists first; if that
   fails, nothing changes and the app says why; queued retries; reconcile on sign-in (remove listings for
   private/deleted courses); "Remove from profile" on /profile.
5. **Sessions and deletion (security #4):** sliding 30-day / absolute 180-day sessions, revoked on re-sign-in;
   **Delete my account** removes user, links, sessions, listings, friendships, inbox; R2 lifecycle rules for
   pending logins/codes; local token file 0600.
6. **Local server hardening (security #5, also in Michael's code):** accept only `Host` 127.0.0.1/localhost or
   the configured `--listen` address; require same-origin `Origin`/`Sec-Fetch-Site` on writes;
   `frame-ancestors 'none'`; cap pending sign-ins.
7. **Send to friend:** never auto-publishes silently; shows what will be shared (same opt-ins as the share
   sheet), uses the friend note privately (not as the public share note). Inbox "prebaked" flag is set by the
   server, not the sender.
8. **No network wait for local edits (P3-12):** listing updates go to a background queue; editing, publishing
   and deleting never block on the account service; Home never waits on `/v1/me`.
9. **Screens** (profile, someone's profile with similar courses first, friends, Shared with you, choosing who
   can see it while creating a course, the "Nice to meet you" step, Home header face/Sign in): restyled in our
   look, made intuitive; accurate privacy wording (the sign-in page lists everything that leaves the machine).
10. **Worker** (`pr5-worker-*`): our wrangler config, separate rate-limit namespaces for uploads and account
    writes, all fixes above, tests for each. **Not deployed.** A `share/DEPLOY.md` checklist: Michael creates the
    Google OAuth client in **his own** Google Cloud project, sets secrets with `wrangler secret put`, adds R2
    lifecycle rules, a privacy note page, then `pnpm deploy`. A `pnpm deploy:check` script refuses to deploy if
    secrets, lifecycle rules or tests are missing.
11. **Docs:** share/README accounts section, docs/sharing.md accounts section brought up to date.

### G. Clean-up from the review (P3-11, P3-14, P3-15)
Dead CSS/fonts, the `components/dock/` naming made true again, duplicate "Sharing" heading in settings, demo
data without real names or emails, docs/architecture.md and README updated (accounts are optional, links,
dock, priming), PRODUCT.md updated with the decisions (optional accounts, the new logo, rounded-square controls).

### J. Decisions from the #6-onward review (`~/Downloads/cram-review-6-on-decisions.json`, 2026-12-10)
PRs #6–#22 are on main; #23–#25 (open) are merged into `rework` (a5b0866, incl. two later #25 commits: custom
theme colour + chat colour, start flow). Migrations 010–014 stay; ours start at **015**.

- **Confidence before the reveal everywhere** (priming, chat questions, quizzes incl. end-feedback modes), with
  **Michael's slider look** (the dithered rail), 1–10 resolution. Supersedes his after-the-answer flow.
- **Answering a choice question**: click (or 1–9) selects, the slider sets how sure, Enter / Check reveals; a
  mis-click is changeable until revealed. "Not sure" / "I don't know" stay as answers (count as not known, no
  confidence asked). The optional note the tutor reads stays. Chat questions graded on the card right away,
  bugs fixed.
- **Question types**: multiple choice by default for learning (fast, college-like); a course setting
  "Question types: Multiple choice / Mixed" and the quiz sheet's type picker restored so typed, numeric, cloze,
  explain and problem questions are available. Tutor and prompts follow the setting. Never delete a question:
  the #23 rewrite keeps the original on failure, only rewrites when the setting changes, and no "rewriting"
  status can strand an older build.
- **Tutoring from the latest quiz + sure-but-wrong cards**: keep, built well (cards include their choices,
  marked as tutor-made, fix the "already a card" claim on old quizzes, never post in the learner's name).
- **Thinking slider**: keep, renamed **Effort** (no clash with "Your thinking"); levels mapped correctly against
  omp's default (`high`), so each step really does more; in our look.
- **Map**: vertical, kept; module glows kept, slightly dithered and theme-aware; pins are converted (not wiped)
  when the direction changes; the direction check script stays.
- **Unit panel**: pages (About / Your level / Study), decluttered; prerequisites come back as a compact
  "Needs first / Unlocks" row on About with add/remove (keyboard + phone), and a locked unit says why; recall and
  mastery always visible.
- **What to do now**: ONE entry point. Begin = Continue (picks up the last unfinished thing, else the next
  planned step); "What's next" becomes Begin's chooser (roadmap of units whose prerequisites are met, Auto
  unlocking respected); no due counts next to it.
- **Folded sidebar**: keep it floating when folded, redesigned completely in our look (part of A).
- **Quick cram**: keep, built well (links validated, lands in the dock, no half-made courses left behind).
- **Local profile + photo**: keep, made intuitive; never uploaded without asking on first sign-in; photo
  metadata stripped server-side.
- **build.rs**: keep the "never serve a stale UI" goal; no rebuild loop when `web/build` is missing.
- **Design lab**: his to change; the app's look is Michael's.
- **Custom theme colour (#25, after review)**: kept only as an accent choice inside the Dusk/Ember/Tide world,
  rendered through our dither; shown in the final review.

### I. Graphs and diagrams in chat (queued: after the #6-onward dedupe review is decided)
Agents currently fall back to ASCII drawings (seen in a real tutor chat). Build a real drawing engine for every
chat (tutor, guide, branches, builder) and anywhere else agents write: function plots (with KaTeX labels), vectors
and geometry, number lines, tangent lines, areas under curves, diagrams and flows, rendered in CRAM's look,
interactive where it helps (sliders, hover values), sharp at any size and readable on the phone. Agents call it
through a typed host tool/markdown block instead of free-form ASCII; the prompt forbids ASCII art. Planned in
detail once the review is decided.

### H. Process (do first)
1. Protect `main`: pull request + Michael's approving review required, no self-merge, no force pushes.
2. All of this lands as reviewable PRs from a `rework/*` branch, each with before/after screenshots.
3. The design lab stays untouched (`lab-q1`: "that is for the reluctantly added zachary").

## Order

1. H (branch protection) and F6 (local hardening): small, protect what's live now.
2. Logo options page (for Michael to pick while the rest is built).
3. A (shell + dock) and the look pass: everything else sits inside it.
4. E (links) and C (priming), in parallel with B (new course, hearing via omp).
5. D (review/palette/settings).
6. F (accounts) in two parts: local app (F1, F2 client side, F4, F7–F9) then Worker (F2 server, F3, F5, F10).
7. G clean-up, docs.
8. Verification, then Michael reviews the result with a compare-review page (66103d4 vs reworked, and
   f12c745 vs reworked) before anything merges.

## Verification

- Every workstream: tests for the fixed bugs and each security fix (validators, fail-closed unlisting, Host/
  Origin checks, friend lookup sameness, session expiry, account deletion, device sign-in).
- The live library on a snapshot: upgrades 7 → 10+, MATH 151 intact (units, cards, priming, chats, plan,
  review queue identical to today's build).
- No-account run: Home first, no nags, every feature works offline.
- Phone (390 px) and desktop app checks; the iPhone over tailnet for sign-in.
- Screenshots of every reworked screen, reviewed against Michael's marks.

## Decisions taken for Michael (say if any are wrong)

| Item | Decision |
|---|---|
| Confidence in priming | Asked before the reveal, with his 1–10 slider |
| Flag | Means "I'm struggling", raises the unit's priority |
| Videos default | Off, one tap to turn on |
| Per-weekday minutes | One number, "Different by weekday" expands |
| Hearing | omp worker instead of the rule parser |
| Findable by email | Off by default; friends via invite link/code |
| Big numbers | Pixel digits (ours) |
| Design lab | Untouched |
