# Palace of God Bible Church — Website + Admin (Database-backed)

Everything that used to live in the browser's localStorage (books, gallery
photos, orders, live-stream status) — plus sermons and events — is now stored
in a real PostgreSQL database on a Node.js/Express server. The server also
serves the website itself, so it's one app to deploy.

## What changed from the static version
- **Database**: PostgreSQL, via `db/schema.sql`. Tables: `books`, `gallery_images`,
  `orders`, `order_items`, `stream_state`, `sermons`, `events`.
- **File uploads**: book covers, gallery photos, and full book files (PDF/EPUB/MOBI)
  are stored on disk under `uploads/`, with paths saved in the database. Covers and
  gallery photos are publicly servable; full book files are **never** exposed
  directly — they're only reachable through a one-time, expiring, token-based
  download link (`/api/download/:token`) generated per order.
- **Gallery preview**: selecting or dropping photos in the admin panel now shows
  them in a "Preview — not uploaded yet" grid first. Nothing is saved to the
  database/server until you click **Upload These Photos**.
- **Gallery → public page**: uploaded photos are read from the database by
  `gallery.html`, so anything an admin uploads shows up there automatically.
- **Full book delivery by email**: the book form now has a separate "Full Book
  File" upload (distinct from the free preview text). When a customer completes
  checkout, the server emails them a secure download link for each book they
  bought (links expire after 7 days).
- **Admin auth**: login now checks credentials from your server's `.env` file
  and issues a short-lived signed token, instead of a hardcoded password in
  the frontend JS.

## Upgrading an existing deployment (adding staff roles)
If your database is already running from an earlier version of this project,
you just need the new `admin_users` table. Re-run `db/schema.sql` against your
database (via `psql` or your provider's SQL editor) — it's safe to run again,
since every statement uses `CREATE TABLE IF NOT EXISTS`. Then restart the
server once so it seeds your `ADMIN_EMAIL`/`ADMIN_PASSWORD` into that table as
the first `super_admin` account (only happens if the table is empty).

## 1. Get a free PostgreSQL database
Any of these work well and have a free tier:
- [Neon](https://neon.tech) — serverless Postgres, very easy, recommended
- [Supabase](https://supabase.com)
- [Railway](https://railway.app)

Create a project/database, then copy its connection string (looks like
`postgres://user:password@host/dbname`).

## 2. Get a free email-sending account (Resend)
1. Sign up at [resend.com](https://resend.com) (free tier: 3,000 emails/month, 100/day).
2. Grab your **API key** from the dashboard.
3. To start immediately without verifying your own domain, you can send from
   `onboarding@resend.dev` (Resend's shared test sender) — good enough for
   testing. For production, add and verify your own domain in Resend for a
   proper "from" address like `books@palaceofgodbiblechurch.org`.

## 3. Configure the app
```bash
cp .env.example .env
```
Fill in:
- `DATABASE_URL` — from step 1
- `JWT_SECRET` — any long random string
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` — your real admin login
- `RESEND_API_KEY` — from step 2
- `FROM_EMAIL` — e.g. `Palace of God Bible Church <onboarding@resend.dev>`
- `PUBLIC_BASE_URL` — the URL people will reach your site at (used inside
  download-link emails). Use `http://localhost:3000` while testing locally.

## 4. Install and run
```bash
npm install
node db/seed.js   # loads schema + default books/sermons/events (also runs automatically on first server start, but this is a good sanity check)
```
Before that, apply the schema once:
```bash
psql "$DATABASE_URL" -f db/schema.sql
```
(Or paste the contents of `db/schema.sql` into your database provider's SQL editor — Neon, Supabase, and Railway all have one.)

Then start the server:
```bash
npm start
```
Visit `http://localhost:3000`. The admin panel is at `/admin.html`.

## 5. Deploying
Any Node host works (Render, Railway, Fly.io, a VPS, etc.) since this is a
single Express app that serves both the API and the static frontend:
1. Push this project to a git repo.
2. Create a new Web Service pointing at it, with `npm install` as the build
   command and `npm start` as the start command.
3. Add the same environment variables from your `.env` file to the host's
   environment settings.
4. Set `PUBLIC_BASE_URL` to your real deployed URL so email download links work.
5. Run `db/schema.sql` against your production database once (same as step 3 above).

**Note on file storage**: uploaded covers, gallery photos, and book files are
saved to the `uploads/` folder on disk. Most hosting platforms (Render, Railway,
Fly.io, etc.) use ephemeral or non-persistent disks by default — files can be
wiped on redeploy. For production, either enable a **persistent volume** on
your host (most support this) or point uploads at object storage (e.g. AWS S3,
Cloudflare R2, Backblaze B2) instead — ask if you'd like that swapped in.

## 6. Staff roles
There are three admin roles:
- **super_admin** — full access to every section, including creating/removing staff accounts.
- **media** — Live Stream, Sermons, and Gallery only.
- **publication** — Purchases and Books only.

The very first login (`ADMIN_EMAIL`/`ADMIN_PASSWORD` from your `.env`) is seeded as
a `super_admin` the first time the server starts against an empty database. To
add media-team or publication-team logins, sign in as the super admin and use
the **Staff Accounts** tab to create them — no code or SQL required. Changing
`ADMIN_PASSWORD` in `.env` after the initial seed has no effect; change
passwords by deleting and recreating the account from the Staff Accounts tab.

## 7. Using the admin panel
- **Gallery tab**: drag/select photos → they appear in a preview grid → click
  **Upload These Photos** to save them to the database (or **Cancel** to discard).
- **Books tab → Add/Edit Book**: fill in details, optionally upload a cover
  image, and upload the **Full Book File** (PDF/EPUB/MOBI, up to 60MB) — this
  is the file customers receive by email after buying the book. The "Preview
  Content" field is the separate free excerpt shown on the "Read Free" page.
- **Purchases/Overview**: pulled live from the `orders`/`order_items` tables.

## Notes
- The checkout/payment form is still a simulated "Pay Now" (no real card
  processor is wired in) — orders are marked `completed` immediately, matching
  the original site's behavior. If you want real payments, Paystack or
  Flutterwave are the standard choices for Nigeria and I can wire either in.
- Sermons and events are now DB-backed and seeded from the same content that
  was previously hardcoded in `data.js`, but there's no admin UI to edit them
  yet (only books, gallery, orders, and live stream have admin screens today).
  Say the word if you'd like sermon/event management added to the admin panel too.
