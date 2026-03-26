// Territory Wars — Firebase (plain script, no ES modules needed)
// Loaded via <script> tag in HTML, exposes window.TW global

(async function () {

  const FIREBASE_CONFIG = {
    apiKey:            "AIzaSyBrqcqFrX7nq9WRKz4afYK92em357Jz6Sk",
    authDomain:        "territory-wars-30e04.firebaseapp.com",
    databaseURL:       "https://territory-wars-30e04-default-rtdb.firebaseio.com",
    projectId:         "territory-wars-30e04",
    storageBucket:     "territory-wars-30e04.firebasestorage.app",
    messagingSenderId: "15234308310",
    appId:             "1:15234308310:web:57f0e2ae970c64d9b49177"
  };

  // Load Firebase compat SDK from CDN
  await loadScript('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js');
  await loadScript('https://www.gstatic.com/firebasejs/9.23.0/firebase-database-compat.js');

  firebase.initializeApp(FIREBASE_CONFIG);
  const db = firebase.database();

  // ── UID ──
  function getOrCreateUID() {
    let uid = localStorage.getItem('tw_uid');
    if (!uid) {
      uid = 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      localStorage.setItem('tw_uid', uid);
    }
    return uid;
  }

  function generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    return Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  }

  // ── Player ──
  async function loadPlayer(name) {
    const uid = getOrCreateUID();
    const COLORS = ['#e63946','#2ec4b6','#f4a261','#57cc99','#a78bfa','#fb7185','#fbbf24','#60a5fa'];

    const snap = await db.ref(`leaderboard/${uid}`).get();
    let profile;

    if (snap.exists()) {
      profile = snap.val();
      if (profile.name !== name) {
        await db.ref(`leaderboard/${uid}/name`).set(name);
        profile.name = name;
      }
    } else {
      profile = {
        uid, name,
        color:  COLORS[Math.floor(Math.random() * COLORS.length)],
        avatar: name.slice(0, 2).toUpperCase(),
        stats:  { gamesPlayed: 0, wins: 0, losses: 0, tilesTotal: 0 }
      };
      await db.ref(`leaderboard/${uid}`).set(profile);
    }

    db.ref(`presence/${uid}`).set({ name, online: true });
    localStorage.setItem('tw_profile', JSON.stringify(profile));
    return profile;
  }

  function getCurrentPlayer() {
    const raw = localStorage.getItem('tw_profile');
    return raw ? JSON.parse(raw) : null;
  }

  // ── Room ──
  async function createRoom(code, player) {
    // Check if room already exists (avoid overwriting)
    const existing = await db.ref(`rooms/${code}/meta`).get();
    if (existing.exists()) return; // room already created, dont overwrite

    await db.ref(`rooms/${code}`).set({
      meta: {
        code, type: 'private', status: 'lobby',
        hostUid: player.uid, maxPlayers: 8,
        createdAt: firebase.database.ServerValue.TIMESTAMP
      },
      players: {
        [player.uid]: {
          uid: player.uid, name: player.name,
          color: player.color, avatar: player.avatar,
          isHost: true, isReady: false, online: true
        }
      },
      chat: null, game: null
    });
  }

  async function joinRoom(code, player) {
    const snap = await db.ref(`rooms/${code}`).get();
    if (!snap.exists()) throw new Error('Room not found. Check the code.');
    const room = snap.val();
    if (room.meta.status !== 'lobby') throw new Error('Game already started.');
    const count = Object.keys(room.players || {}).length;
    if (count >= 8) throw new Error('Room is full!');
    await db.ref(`rooms/${code}/players/${player.uid}`).set({
      uid: player.uid, name: player.name,
      color: player.color, avatar: player.avatar,
      isHost: false, isReady: false, online: true
    });
    return room;
  }

  async function setReady(code, uid, isReady) {
    await db.ref(`rooms/${code}/players/${uid}/isReady`).set(isReady);
  }

  async function startGame(code, uid) {
    const snap = await db.ref(`rooms/${code}`).get();
    const room = snap.val();
    if (room.meta.hostUid !== uid) throw new Error('Only the host can start.');
    const players = Object.values(room.players);
    if (players.length < 2) throw new Error('Need at least 2 players!');

    const board = {};
    const POWERUPS = ['bomb', 'shield', 'blitz', null, null, null, null];
    for (let r = 0; r < 8; r++)
      for (let c = 0; c < 8; c++)
        board[`${r}_${c}`] = { owner: null, powerup: POWERUPS[Math.floor(Math.random() * POWERUPS.length)], shield: false };

    const starts = ['0_0','0_7','7_0','7_7','0_3','3_0','7_4','4_7'];
    players.forEach((p, i) => { if (starts[i]) { board[starts[i]].owner = p.uid; board[starts[i]].powerup = null; } });

    const turnOrder = players.map(p => p.uid);
    await db.ref(`rooms/${code}`).update({
      'meta/status': 'playing',
      game: { board, turnOrder, currentTurn: turnOrder[0], turnIndex: 0, turnDuration: 10,
              turnStartedAt: firebase.database.ServerValue.TIMESTAMP }
    });
  }

  function watchRoom(code, cb) {
    db.ref(`rooms/${code}`).on('value', snap => cb(snap.exists() ? snap.val() : null));
  }

  // ── Chat ──
  const QUICK_REACTIONS = ['👊','🔥','💣','😂','😤','🛡️','⚡','👑','💀','🤝'];
  let lastSent = 0;

  async function sendMessage(code, player, text) {
    if (Date.now() - lastSent < 800 || !text.trim()) return;
    lastSent = Date.now();
    await db.ref(`rooms/${code}/chat`).push({
      uid: player.uid, name: player.name, color: player.color, avatar: player.avatar,
      text: text.trim().slice(0, 120), type: 'message',
      ts: firebase.database.ServerValue.TIMESTAMP
    });
  }

  async function sendReaction(code, player, emoji) {
    await db.ref(`rooms/${code}/chat`).push({
      uid: player.uid, name: player.name, color: player.color, avatar: player.avatar,
      text: emoji, type: 'reaction', ts: firebase.database.ServerValue.TIMESTAMP
    });
  }

  async function sendEvent(code, text) {
    await db.ref(`rooms/${code}/chat`).push({
      uid: 'system', name: 'SYSTEM', color: '#888',
      text, type: 'event', ts: firebase.database.ServerValue.TIMESTAMP
    });
  }

  function watchChat(code, cb) {
    db.ref(`rooms/${code}/chat`).on('value', snap => {
      if (!snap.exists()) { cb([]); return; }
      cb(Object.values(snap.val()).sort((a, b) => (a.ts||0)-(b.ts||0)).slice(-60));
    });
  }

  // ── Leaderboard ──
  function watchLeaderboard(cb) {
    db.ref('leaderboard').orderByChild('stats/wins').limitToLast(50).on('value', snap => {
      if (!snap.exists()) { cb([]); return; }
      const entries = [];
      snap.forEach(c => entries.push(c.val()));
      cb(entries.filter(e => e.stats?.gamesPlayed > 0)
        .sort((a, b) => (b.stats?.wins||0) - (a.stats?.wins||0))
        .map((e, i) => ({ ...e, rank: i + 1 })));
    });
  }

  // ── Expose as global ──
  window.TW = {
    db, getOrCreateUID, generateRoomCode,
    loadPlayer, getCurrentPlayer,
    createRoom, joinRoom, setReady, startGame, watchRoom,
    sendMessage, sendReaction, sendEvent, watchChat,
    watchLeaderboard, QUICK_REACTIONS
  };

  document.dispatchEvent(new Event('tw-ready'));
  console.log('%c✓ Territory Wars — Firebase connected!', 'color:#57cc99; font-weight:bold; font-size:14px');

})();

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) { resolve(); return; }
    const s = document.createElement('script');
    s.src = src; s.onload = resolve; s.onerror = reject;
    document.head.appendChild(s);
  });
}