# Deploying the share service

The Worker at `cram.songseeker.cc` holds shared courses and, from this version on, the optional accounts. It is not
deployed until every step below is done. `pnpm run deploy` runs `pnpm run deploy:check` first and refuses to deploy
while any of it is missing. (Use `pnpm run deploy`: plain `pnpm deploy` is a different, built-in pnpm command.)

## 1. Google sign-in, in your own Google Cloud project

The OAuth client must live in **your own** Google Cloud project (the one you, Michael, own and pay for), never in a
project someone else controls: whoever owns the client can see and change who signs in.

1. [console.cloud.google.com](https://console.cloud.google.com/) → pick or create your project (e.g. "CRAM").
2. **APIs & Services › OAuth consent screen**: External, app name "CRAM", your email as support and developer
   contact, scopes `openid`, `email`, `profile` only. Add the privacy page `https://cram.songseeker.cc/privacy`.
   Publish it (Testing mode limits sign-in to listed test users).
3. **APIs & Services › Credentials › Create credentials › OAuth client ID**: type **Web application**.
   - Authorised redirect URI: `https://cram.songseeker.cc/v1/auth/google/callback` (exactly this, nothing else).
   - No JavaScript origins are needed.
4. Copy the client ID and secret into the Worker (they are never committed):

   ```sh
   cd share
   pnpm exec wrangler secret put GOOGLE_CLIENT_ID
   pnpm exec wrangler secret put GOOGLE_CLIENT_SECRET
   ```

## 2. R2 lifecycle rules

Waiting sign-ins, their codes, Google round trips, invites and sessions expire in the Worker's own checks; these
rules delete what is left behind (abandoned sign-ins, unused invites, sessions nobody used for six months, the parts
of uploads nobody completed):

```sh
pnpm exec wrangler r2 bucket lifecycle set cram-shares --file r2-lifecycle.json
pnpm exec wrangler r2 bucket lifecycle list cram-shares
```

| Rule | Prefix | Deleted after |
|---|---|---|
| pending-sign-ins | `accounts/devices/` | 1 day (a sign-in waits at most 10 minutes) |
| sign-in-codes | `accounts/devicecodes/` | 1 day |
| google-round-trips | `accounts/logins/` | 1 day |
| friend-invites | `accounts/invites/` | 8 days (an invite lasts 7) |
| uploads-in-parts | `uploads/` | 1 day (an upload in parts is forgotten after a day) |
| unfinished-uploads | `shares/` | parts of an upload never completed, aborted after 1 day |
| sessions | `accounts/sessions/` | 181 days (a session ends after 30 days unused or 180 days) |

## 3. Rate limits

`wrangler.jsonc` declares four separate budgets (uploads, account writes, sign-ins, sign-in polling), each counted per
address with an IPv6 /64 as one address; account writes are also counted per account. The namespace ids (7357 to
7360) must be unused by any other Worker on the Cloudflare account.

## 4. Privacy page

`https://cram.songseeker.cc/privacy` lists everything the service keeps. Read it once after deploying and check it
still matches what CRAM sends (docs/sharing.md § Accounts).

## 5. Check, then deploy

```sh
pnpm install
pnpm run deploy:check   # secrets, lifecycle rules, type check, tests
pnpm run deploy         # the same check, then wrangler deploy
```

After deploying: open `https://cram.songseeker.cc/link`, sign in from CRAM (Settings › Account › Sign in) with the code
it shows, and check `https://cram.songseeker.cc/privacy`.

## Trying it locally first

`pnpm dev` runs the Worker on `http://127.0.0.1:8787` with a local R2. To run the whole sign-in without Google, put a
stand-in in `.dev.vars` (honoured only on localhost):

```
GOOGLE_CLIENT_ID=dev
GOOGLE_CLIENT_SECRET=dev
GOOGLE_OAUTH_BASE=http://127.0.0.1:8788
```

and point CRAM at it with `CRAM_SHARE_URL=http://127.0.0.1:8787`.
