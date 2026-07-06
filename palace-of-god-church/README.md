# Palace of God Bible Church — Website + Admin (Database-backed)

Everything that used to live in the browser's localStorage (books, gallery
photos, orders, live-stream status) — plus sermons and events — is now stored
in a real PostgreSQL database on a Node.js/Express server. The server also
serves the website itself, so it's one app to deploy.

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

## Notes
- The checkout/payment form is still a simulated "Pay Now" (no real card
  processor is wired in) — orders are marked `completed` immediately, matching
  The original site's behavior. If you want real payments, Paystack or
  Flutterwave is the standard choices for Nigeria.
