# Deployment to Mini PC via SSH

Since you are running this app on a local Mini PC inside your home network, the best approach is to build the application and use a process manager like **PM2** to keep it running continuously.

## Prerequisites on the Mini PC
1. Node.js (v18+)
2. NPM or Yarn

## Step 1: Copy files to the Mini PC
You can use `scp` or `rsync` from your current machine to transfer the files to the Mini PC:
```bash
rsync -avz --exclude 'node_modules' --exclude '.git' . user@mini-pc-ip:~/kid-rewards
```

## Step 2: Install Dependencies & Build
SSH into your Mini PC and navigate to the directory:
```bash
ssh user@mini-pc-ip
cd ~/kid-rewards
npm install
```

Generate the Prisma client and initialize the database (this creates your local SQLite file):
```bash
npx prisma db push
npx prisma generate
```

Build the Next.js production bundle:
```bash
npm run build
```

## Using PM2 (Node.js direct run)
To run without Docker directly on the host using PM2:

1. Copy all project files to your mini PC (via `scp`, `rsync`, or Git clone).
2. SSH into your mini PC: `ssh user@<mini-pc-ip>`
3. Navigate to the project directory: `cd /path/to/kid-rewards`
4. Install dependencies: `npm install`
5. Create a production build: `npm run build`
6. Start with PM2: `pm2 start npm --name "kid-rewards" -- run start`
7. Save PM2 to auto-start on reboot: `pm2 save && pm2 startup`

## Using Docker Compose (Recommended)
This method is highly recommended as it keeps your environment clean and manages restarts automatically.

1. Ensure Docker and Docker Compose are installed on your Linux Mini PC.
2. Copy the project files over, or clone the repository.
3. SSH into the mini PC and go to the directory: `cd /path/to/kid-rewards`
4. Since this is the first run, the SQLite database needs to be initialized. We can do this by running `npx prisma db push` before bringing the container up permanently. However, an easier way is to just create the `data` folder and copy your existing `dev.db` into it!
   ```bash
   mkdir data
   # (Optional) If you want to keep your existing data:
   cp dev.db data/prod.db
   ```
5. Build and start the container in the background:
   ```bash
   docker compose up -d --build
   ```
6. (Optional) If you didn't copy your existing database, you must push the schema to the new empty database. You can run this command while the container is running:
   ```bash
   docker compose exec app npx prisma db push
   ```
   *(Note: because we use Next.js standalone, `npx prisma` might not be available inside the container natively. The safest way is simply copying `dev.db` into `./data/prod.db` as shown in step 4, or running `npx prisma db push` on the host machine pointed to `data/prod.db` before running docker compose).*

You can now access the app at `http://<mini-pc-ip>:3000`.

To view logs: `docker compose logs -f`
To stop the app: `docker compose down`

## Accessing the App
The app will now be running on port 3000. Any device on your home network can access it by navigating to:
`http://<mini-pc-ip>:3000`

(Example: `http://192.168.1.100:3000`)
