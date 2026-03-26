# Territory Wars — Setup Guide

## File Structure
```
territory-wars/
├── index.html           ← Landing page (open this first)
├── lobby.html           ← Waiting room (auto-loaded after room create/join)
├── firebase-rules.json  ← Paste into Firebase Console
├── css/
│   ├── reset.css
│   ├── variables.css    ← Edit colors/fonts here
│   ├── layout.css
│   ├── hero.css
│   ├── ui.css
│   ├── lobby.css
│   └── animations.css
└── js/
    ├── firebase.js      ← ⭐ PUT YOUR FIREBASE CONFIG HERE
    ├── player.js        ← Player profiles & stats
    ├── matchmaking.js   ← Public queue + private rooms
    ├── chat.js          ← Real-time chat
    ├── leaderboard.js   ← Global rankings
    ├── lobby.js         ← Lobby page controller
    ├── background.js    ← Animated canvas background
    ├── minigrid.js      ← Hero mini-game preview
    ├── ui.js            ← Landing page interactions
    └── stats.js         ← Number counter animation
```

---

## Firebase Setup (Free, 5 minutes)

### Step 1 — Create Firebase project
1. Go to https://firebase.google.com
2. Click **"Get Started"** → **"Add project"**
3. Name it `territory-wars` → Continue
4. **Disable** Google Analytics → **Create project**

### Step 2 — Enable Realtime Database
1. In the left sidebar, click **"Build" → "Realtime Database"**
2. Click **"Create Database"**
3. Choose your nearest region
4. Select **"Start in test mode"** → Enable

### Step 3 — Get your config keys
1. Click the **gear icon ⚙** → **"Project settings"**
2. Scroll to **"Your apps"** section
3. Click **"</>"** (Web app icon)
4. Register app with name `territory-wars`
5. Copy the `firebaseConfig` object

### Step 4 — Paste config into js/firebase.js
Replace the `FIREBASE_CONFIG` object at the top of `js/firebase.js`:
```js
const FIREBASE_CONFIG = {
  apiKey: "AIzaSy...",
  authDomain: "territory-wars-xxxx.firebaseapp.com",
  databaseURL: "https://territory-wars-xxxx-default-rtdb.firebaseio.com",
  projectId: "territory-wars-xxxx",
  storageBucket: "territory-wars-xxxx.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef"
};
```

### Step 5 — Apply security rules
1. In Firebase Console → **Realtime Database → Rules tab**
2. Replace the existing rules with the contents of `firebase-rules.json`
3. Click **Publish**

### Step 6 — Open the game
- Open `index.html` in your browser
- **Important:** Use a local server for ES modules to work:
  - VS Code: install **"Live Server"** extension → right-click `index.html` → Open with Live Server
  - Or run: `npx serve .` in the project folder

---

## Playing Online with Friends

### Private Room (invite friends)
1. Enter your name on the landing page
2. Click **"CREATE ROOM"**
3. Share the 4-letter room code or invite link
4. Friends open the link, enter the code, and join
5. Host clicks **"START BATTLE"** when everyone is in

### Public Matchmaking (play with strangers)
1. Enter your name on the landing page  
2. Click **"PUBLIC MATCH"** *(coming in next update)*
3. Auto-matched with other players searching globally

---

## Customization

### Change colors
Edit `css/variables.css` — all colors are CSS variables at the top.

### Change grid size
Edit `js/matchmaking.js` — find `const GRID = 8` and change to 10, 12, etc.

### Change turn timer
Edit `js/matchmaking.js` — find `turnDuration: 10` and change the seconds.

### Add more power-ups
Edit `js/matchmaking.js` — find the `POWERUPS` array and add new types.

---

## Free Tier Limits (Firebase Spark plan)
- 1 GB stored data
- 10 GB/month bandwidth  
- 100K simultaneous connections
- Plenty for hundreds of concurrent games

---

Built with Firebase Realtime Database + vanilla JS. No frameworks, no build tools.