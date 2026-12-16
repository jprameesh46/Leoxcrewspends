# SpendCrew — Daily Expense Calculator for 6–8 Friends

A clean, Evervault-styled daily expense calculator, Month-End Shop Tab (Khata) manager, UPI/Cash pocket tracker, Savings Goal Jar, and Squad Streaks app built with **React + Vite + Firebase Firestore** — starting completely clean with zero sample data.

## Features
- **Separate Personal Trackers (6–8+ Friends)**: Clean first-time profile setup, individual daily/monthly budgets, custom 1-tap shortcuts, and optional 4-digit privacy PINs.
- **Smart Multi-Item Quick Bar + Voice-to-Expense**: Type `"tea 20, samosa 15, auto 60"` or `"chai 15, puff 20 tab"` or tap **Voice** to log multiple categorized entries at once.
- **Month-End Shop Tabs (Khata)**: Log daily credit items at local shops without deducting from your wallet, verify itemized bills, and settle full or partial payments via `UPI` or `Cash` at month-end.
- **UPI / Cash Wallets + Savings Goal Jars**: Live remaining pocket balances, Safe Balance after pending tabs, and 1-tap sweep of unspent daily budget into goal jars.
- **Squad Streaks & Top Spots + Monthly Recap PNG**: Privacy-respecting 7-day discipline leaderboard, favorite spots analytics, Retina PNG monthly summary export, and installable PWA.

## 1. Set Up Live Firebase Sync (Free, ~2 Minutes)
1. Open [Firebase Console](https://console.firebase.google.com/) and create a free project.
2. Go to **Build → Firestore Database → Create database** (choose `asia-south1` Mumbai or nearest region).
3. Copy [`firestore.rules`](./firestore.rules) into the **Firestore Rules** tab and click **Publish**.
4. Go to **Project Settings → General → Your apps → Web (`</>`)**, register an app, and copy the `firebaseConfig` values.

## 2. Deploy Live (Pick Any Free Option)

### Option A: Vercel (Recommended — 1-Click from GitHub)
1. Push this repo to GitHub.
2. Import it at [vercel.com/new](https://vercel.com/new).
3. Add environment variables from [`.env.example`](./.env.example) (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, `VITE_DEFAULT_ROOM_CODE`).
4. Click **Deploy** — share the live `https://...vercel.app` link in your friends' WhatsApp group!

### Option B: Firebase Hosting
```bash
npm install -g firebase-tools
firebase login
npm run build
firebase deploy
```

### Option C: Zero-Env Quick Connect
Deploy without setting `.env` first — open the live URL, click **Local Only** in the top bar, paste your `firebaseConfig`, choose a Room Code, and click **Copy** to share the auto-connect Invite Link with your friends.
