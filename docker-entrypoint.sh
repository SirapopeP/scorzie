#!/bin/sh
set -eu

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL is required" >&2
  exit 1
fi

if [ "${NODE_ENV:-}" = "production" ]; then
  if [ -z "${SESSION_SECRET:-}" ] || [ "${#SESSION_SECRET}" -lt 16 ]; then
    echo "SESSION_SECRET must be set to a random string of at least 16 characters" >&2
    exit 1
  fi
fi

mkdir -p /app/data /app/data/models

if [ "$(id -u)" = "0" ]; then
  chown -R nextjs:nodejs /app/data
  exec su -s /bin/sh nextjs -c "/app/docker-entrypoint.sh"
fi

echo "Applying Prisma migrations..."
node /app/scripts/prepare-db.mjs

echo "Starting KidRewards..."
exec node server.js
