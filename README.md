# Lostbox

A virtual lost-property box for schools and housing colonies. People post what they lost or found, browse the board, and talk privately to get things back. Nobody's phone number or email is ever shown.

## Features

- **Post lost or found items** with name, category, address, exact spot, date, a short description and an optional photo. The address (school or colony, area, city) and the exact spot ("Library, 2nd floor") are required; a map pin is optional, either tapped on an OpenStreetMap map or taken from "Use my location".
- **Browse the board** with search (understands synonyms like flask → bottle, specs → glasses, and searches addresses too), a Lost / Found switch and category filters.
- **Auto-suggested matches.** Lost and found posts are scored on shared words, category, colour, address, exact spot, map-pin distance and timing. Pins more than 20 km apart never match. Suggestions appear live while you write a post, on every item page, and as a "Possible match" sticker on the board.
- **Accounts.** Sign up with email and password, or with Google. New email accounts confirm their address through a link before they can log in, and anyone who forgets their password can reset it by email. Anyone can browse the board; posting, messaging and marking items returned need an account. Emails are never shown, and Google names are shortened to a first name and initial.
- **Private contact.** "This is mine" / "I found this" opens a conversation only the two people can read.
- **Mark as returned.** Only the person who posted can do it; the item leaves the active board and moves to "See returned items".
- Light and dark mode, mobile layout with a bottom tab bar, reduced-motion support.

## Run it

Requires Node.js 22.13 or newer (uses the built-in `node:sqlite`).

```bash
npm install
cp .env.example .env.local   # then set BETTER_AUTH_SECRET (openssl rand -base64 32)
npm run dev
```

Open http://localhost:3000. On first start the database is created in `./data` and filled with a few demo posts. Set `LOSTBOX_SEED=false` to start empty. A database from the earlier anonymous version can't be linked to accounts, so it is moved aside as `data/lostbox-before-accounts-<time>.db` and a fresh one is created.

| Variable | Default | Purpose |
| --- | --- | --- |
| `BETTER_AUTH_SECRET` | none | Signs session cookies. Required in production |
| `BETTER_AUTH_URL` | localhost and LAN addresses in development | Public URL of the site; required in production |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | none | Turn on "Continue with Google" |
| `RESEND_API_KEY` | none | Sends confirmation and password reset emails. Required in production |
| `EMAIL_FROM` | none | Sender for those emails, e.g. `Lostbox <hello@your-school.org>`. Required with `RESEND_API_KEY` |
| `LOSTBOX_DATA_DIR` | `./data` | Where the SQLite database and uploaded photos live |
| `LOSTBOX_SEED` | `true` | Add demo posts to an empty database |
| `NEXT_PUBLIC_MAP_CENTER` | `28.6139,77.209` | Where the pin map opens, as `lat,lng` (default: New Delhi) |

### Turning on Google sign-in

1. In [Google Cloud Console](https://console.cloud.google.com/), open **APIs & Services → OAuth consent screen** and set it up (app name, support email).
2. Go to **Credentials → Create credentials → OAuth client ID** and choose **Web application**.
3. Add `http://localhost:3000` under **Authorized JavaScript origins** and `http://localhost:3000/api/auth/callback/google` under **Authorized redirect URIs**. Add the same two entries for your real domain when you deploy.
4. Put the client ID and secret in `.env.local` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, then restart `npm run dev`.

Until then the Google button shows as off in development and is hidden in production; email sign-up works either way.

### Sending email

Confirmation and password reset emails go out through [Resend](https://resend.com/).

- **In development** you don't need anything: without `RESEND_API_KEY`, each email (with its link) is printed in the terminal running `npm run dev`, and the app says so on screen.
- **To send real email**, create a Resend account, add and verify your domain (Resend shows the DNS records to add), create an API key, and set `RESEND_API_KEY` and `EMAIL_FROM` in `.env.local`. Until the domain is verified, Resend only delivers to your own address.
- **In production** email must be set up: without it, sending fails with a clear error and email sign-ups are refused (Google sign-in still works).

Lostbox stores data on local disk, so host it on a server with a persistent disk (not a serverless platform).

## Scripts

- `npm run dev`: start the dev server
- `npm run build` / `npm start`: production build and server
- `npm run lint`: ESLint
- `npm run typecheck`: TypeScript
- `npm test`: unit tests (Vitest) for matching, validation, redirects, names, emails and photo checks

## Privacy and security

- Public posts reject text that looks like a phone number or email address.
- Accounts and sessions are handled by [Better Auth](https://www.better-auth.com/): passwords are hashed with scrypt, sessions live in httpOnly cookies, requests from other sites are rejected, and sign-in attempts are rate-limited in production. Names that contain a phone number or email are refused.
- Email accounts can't log in, post or message until their address is confirmed; confirmation links last 24 hours.
- Password reset links last 1 hour, work once, and log the account out everywhere else. Asking for a reset gives the same answer whether or not an account exists, so it can't be used to check who has signed up.
- After logging in, people are only ever sent back to a page on this site.
- Map tiles load from OpenStreetMap, which receives only the site's origin as the referrer. "Use my location" asks the browser for permission and only fills in the pin.
- Conversations return 404 to anyone who isn't one of the two participants.
- Photos are resized in the browser (which also strips EXIF data such as GPS location), checked by their file signature on the server, stored under random names, and served with `nosniff` and a sandboxing CSP.
- Server Actions get Next.js's built-in origin checks; posting and messaging are rate-limited per person.
