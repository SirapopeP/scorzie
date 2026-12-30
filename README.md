# KidRewards

Family points, rewards, and missions app built with Next.js, Prisma 7, and SQLite.

## Local development

1. Copy the example environment file and set a session secret:

```bash
cp .env.example .env
```

2. Install dependencies and start the app:

```bash
npm install
npm run dev
```

On first launch with an empty database, create the first parent account (name + PIN). After that, every family member can earn points, complete missions, and redeem coupons. Redeeming spends points immediately and puts the coupon in that person's wallet. The owner can tap Use later; time coupons add minutes to today's play-time pool at that moment. Parents also keep admin tools for family members, PINs, and the coupon catalog. Mission submissions are approved by the person who created the mission, and nobody can approve their own work.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | SQLite URL, e.g. `file:./dev.db` or `file:/app/data/prod.db` |
| `SESSION_SECRET` | Production | Random string of at least 16 characters used to sign the session cookie |
| `COOKIE_SECURE` | No | Override the Secure cookie flag (`true` / `false`) |
| `VAPID_PUBLIC_KEY` | No | Public VAPID key for Web Push. Exposed to signed-in browsers via `/api/push/config` |
| `VAPID_PRIVATE_KEY` | No | Private VAPID key. Keep this on the server only |
| `VAPID_SUBJECT` | No | Contact URI for VAPID, e.g. `mailto:you@example.com` |

Development uses a built-in `SESSION_SECRET` fallback when the variable is unset.

Web Push stays off until all three `VAPID_*` variables are set. Generate a key pair with `npx web-push generate-vapid-keys`. The public key is served only to logged-in users; do not put the private key in a `NEXT_PUBLIC_` variable.

## PWA icons and splash screens

```bash
npm run icons
npm run splash
```

`npm run splash` regenerates the iPhone and iPad `apple-touch-startup-image` files in `public/splash`. After changing those images, remove the Home Screen icon and add KidRewards again so iOS picks up the new launch screen.

## Docker / Railway

The production image stores SQLite on the `/app/data` volume, runs Prisma migrations automatically on startup, and seeds default mission and reward categories if they are missing.

```bash
docker compose up -d --build
```

For Railway or another Docker host:

1. Mount a persistent volume at `/app/data`
2. Set `DATABASE_URL=file:/app/data/prod.db`
3. Set `SESSION_SECRET` to a long random value
4. Expose port `3000`

An empty volume is initialized on first boot. You do not need to copy a `.db` file into the container.
