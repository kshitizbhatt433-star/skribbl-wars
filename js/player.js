// ── Player profile & stats ──
import {
  DB, set, get, update, serverTimestamp,
  getOrCreateUID, registerPresence
} from './firebase.js';

const PLAYER_COLORS = [
  '#e63946','#2ec4b6','#f4a261','#57cc99',
  '#a78bfa','#fb7185','#fbbf24','#60a5fa'
];

// Default profile structure
function defaultProfile(uid, name) {
  return {
    uid,
    name,
    color: PLAYER_COLORS[Math.floor(Math.random() * PLAYER_COLORS.length)],
    avatar: name.slice(0, 2).toUpperCase(),
    stats: {
      gamesPlayed: 0,
      wins:        0,
      losses:      0,
      tilesTotal:  0,
      bombsUsed:   0,
      shieldsUsed: 0,
    },
    joinedAt: serverTimestamp(),
  };
}

// Load or create player profile
async function loadPlayer(name) {
  const uid = getOrCreateUID();

  // Try loading from leaderboard node
  const snap = await get(DB.playerEntry(uid));
  let profile;

  if (snap.exists()) {
    profile = snap.val();
    // Update name if changed
    if (profile.name !== name) {
      await update(DB.playerEntry(uid), { name });
      profile.name = name;
    }
  } else {
    profile = defaultProfile(uid, name);
    await set(DB.playerEntry(uid), profile);
  }

  // Register online presence
  await registerPresence(uid, name);

  // Cache locally
  sessionStorage.setItem('tw_profile', JSON.stringify({ ...profile, uid }));
  return { ...profile, uid };
}

// Get current player from session
function getCurrentPlayer() {
  const raw = sessionStorage.getItem('tw_profile');
  if (!raw) return null;
  return JSON.parse(raw);
}

// Update stats after a game ends
async function recordGameResult(uid, { won, tilesOwned, bombsUsed, shieldsUsed }) {
  const snap = await get(DB.playerEntry(uid));
  if (!snap.exists()) return;

  const prev = snap.val().stats || {};
  const updated = {
    'stats/gamesPlayed': (prev.gamesPlayed || 0) + 1,
    'stats/wins':        (prev.wins        || 0) + (won ? 1 : 0),
    'stats/losses':      (prev.losses      || 0) + (won ? 0 : 1),
    'stats/tilesTotal':  (prev.tilesTotal  || 0) + tilesOwned,
    'stats/bombsUsed':   (prev.bombsUsed   || 0) + bombsUsed,
    'stats/shieldsUsed': (prev.shieldsUsed || 0) + shieldsUsed,
    lastPlayed: serverTimestamp(),
  };

  await update(DB.playerEntry(uid), updated);
}

// Compute win rate
function winRate(stats) {
  if (!stats || stats.gamesPlayed === 0) return 0;
  return Math.round((stats.wins / stats.gamesPlayed) * 100);
}

export { loadPlayer, getCurrentPlayer, recordGameResult, winRate, PLAYER_COLORS };