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

## Step 3: Start the App with PM2
Install PM2 globally if you haven't already:
```bash
sudo npm install -g pm2
```

Start the Next.js server:
```bash
pm2 start npm --name "kid-rewards" -- run start
```

Ensure PM2 restarts the app on reboot:
```bash
pm2 startup
pm2 save
```

## Accessing the App
The app will now be running on port 3000. Any device on your home network can access it by navigating to:
`http://<mini-pc-ip>:3000`

(Example: `http://192.168.1.100:3000`)
