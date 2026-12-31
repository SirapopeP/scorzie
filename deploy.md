# Deployment

KidRewards is designed to run as a single Node/Docker service with a persistent SQLite volume.

## Environment variables

- `DATABASE_URL` — SQLite path. Docker/Railway should use `file:/app/data/prod.db`.
- `SESSION_SECRET` — required in production. Use a random string of at least 16 characters.
- `COOKIE_SECURE` — optional. Set `false` only when serving production over plain HTTP.
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` — optional. Required only if you want PWA Web Push notifications. Generate keys with `npx web-push generate-vapid-keys`. `VAPID_SUBJECT` should be a `mailto:` or `https:` URI.

## Docker Compose

```bash
cp .env.example .env
# edit SESSION_SECRET
docker compose up -d --build
```

The container will:

1. Create `/app/data` if needed
2. Apply Prisma migrations to the SQLite file
3. Seed default mission and reward categories without overwriting existing rows
4. Start the Next.js standalone server

The compose file mounts `./data` to `/app/data` so the database and uploaded claw-machine models survive container rebuilds. Uploaded `.glb` / `.fbx` files are stored in `/app/data/models`.

## Railway

1. Create a new service from this repository.
2. Add a volume mounted at `/app/data`.
3. Set:
   - `DATABASE_URL=file:/app/data/prod.db`
   - `SESSION_SECRET=<long random secret>`
   - Optional, for notifications: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT`
4. Deploy. The first visit shows the one-time parent setup screen.

## Mini PC / PM2

```bash
npm install
npx prisma migrate deploy
npm run build
pm2 start npm --name kid-rewards -- start
```

Make sure `DATABASE_URL` and `SESSION_SECRET` are available to the process.
