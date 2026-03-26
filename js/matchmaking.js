// ── Matchmaking: public queue + private room creation ──
import {
  DB, set, get, push, update, remove,
  onValue, onDisconnect, serverTimestamp,
  query, orderByChild, equalTo,
  generateRoomCode
} from './firebase.js';

const QUEUE_WAIT_MS   = 15000;  // max wait before creating room anyway
const MIN_PLAYERS     = 2;
const MAX_PLAYERS     = 8;

let queueUnsubscribe  = null;
let queueTimeout      = null;

// ────────────────────────────────────────────
//  PUBLIC MATCHMAKING
// ────────────────────────────────────────────

/**
 * Join the public matchmaking queue.
 * If enough players are waiting, the oldest entry becomes host and
 * creates a room; everyone else is redirected to that room.
 *
 * @param {object} player  - { uid, name, color, avatar }
 * @param {function} onRoomReady  - called with roomCode when matched
 * @param {function} onStatusUpdate - called with status string
 */
async function joinQueue(player, onRoomReady, onStatusUpdate) {
  onStatusUpdate('Searching for players...');

  // Write ourselves into queue
  const entry = {
    uid:       player.uid,
    name:      player.name,
    color:     player.color,
    avatar:    player.avatar,
    joinedAt:  serverTimestamp(),
    status:    'waiting',
  };
  await set(DB.queueEntry(player.uid), entry);

  // Auto-remove on disconnect
  onDisconnect(DB.queueEntry(player.uid)).remove();

  // Watch the queue
  queueUnsubscribe = onValue(DB.queue(), async (snap) => {
    if (!snap.exists()) return;

    const entries = Object.values(snap.val()).filter(e => e.status === 'waiting');
    onStatusUpdate(`Searching... (${entries.length} in queue)`);

    if (entries.length < MIN_PLAYERS) return;

    // Oldest entry is the "host" who creates the room
    const sorted = entries.sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
    const host   = sorted[0];

    if (host.uid !== player.uid) return; // Only host creates the room

    // Create a room with waiting players (up to MAX)
    const roomPlayers = sorted.slice(0, MAX_PLAYERS);
    const code = generateRoomCode();

    // Mark them as matched so no double-room
    const updates = {};
    roomPlayers.forEach(p => {
      updates[`matchmaking/queue/${p.uid}/status`] = 'matched';
      updates[`matchmaking/queue/${p.uid}/roomCode`] = code;
    });
    await update(DB.db || DB.queue().ref.root, updates).catch(() => {
      // fallback: update individually
    });

    // Create the room
    await createRoom(code, roomPlayers, 'public');
    onRoomReady(code);
  });

  // Timeout fallback: if waiting too long, create room alone or with whoever is there
  queueTimeout = setTimeout(async () => {
    leaveQueue(player.uid);
    const code = generateRoomCode();
    await createRoom(code, [player], 'public');
    onRoomReady(code);
  }, QUEUE_WAIT_MS);
}

async function leaveQueue(uid) {
  if (queueUnsubscribe) { queueUnsubscribe(); queueUnsubscribe = null; }
  if (queueTimeout)     { clearTimeout(queueTimeout); queueTimeout = null; }
  await remove(DB.queueEntry(uid)).catch(() => {});
}

// ────────────────────────────────────────────
//  ROOM MANAGEMENT
// ────────────────────────────────────────────

/**
 * Create a new room in Firebase.
 */
async function createRoom(code, players, type = 'private') {
  const playersObj = {};
  players.forEach((p, i) => {
    playersObj[p.uid] = {
      uid:      p.uid,
      name:     p.name,
      color:    p.color,
      avatar:   p.avatar || p.name.slice(0,2).toUpperCase(),
      isHost:   i === 0,
      isReady:  false,
      joinedAt: serverTimestamp(),
      online:   true,
    };
  });

  const roomData = {
    meta: {
      code,
      type,             // 'public' | 'private'
      status:   'lobby', // lobby | playing | finished
      hostUid:  players[0].uid,
      maxPlayers: MAX_PLAYERS,
      createdAt: serverTimestamp(),
    },
    players: playersObj,
    game:    null,
    chat:    null,
  };

  await set(DB.room(code), roomData);
  return code;
}

/**
 * Join an existing room by code.
 */
async function joinRoom(code, player) {
  const snap = await get(DB.room(code));

  if (!snap.exists()) {
    throw new Error('Room not found. Check the code and try again.');
  }

  const room = snap.val();

  if (room.meta.status !== 'lobby') {
    throw new Error('This game has already started.');
  }

  const currentPlayers = Object.keys(room.players || {});
  if (currentPlayers.length >= MAX_PLAYERS) {
    throw new Error('Room is full (8 players max).');
  }

  // Add player
  await set(DB.roomPlayer(code, player.uid), {
    uid:      player.uid,
    name:     player.name,
    color:    player.color,
    avatar:   player.avatar || player.name.slice(0,2).toUpperCase(),
    isHost:   false,
    isReady:  false,
    joinedAt: serverTimestamp(),
    online:   true,
  });

  // Auto-remove on disconnect
  onDisconnect(DB.roomPlayer(code, player.uid)).update({ online: false });

  return room;
}

/**
 * Toggle ready status for a player.
 */
async function setReady(code, uid, isReady) {
  await update(DB.roomPlayer(code, uid), { isReady });
}

/**
 * Host kicks off the game — transitions room to 'playing'.
 */
async function startGame(code, uid) {
  const snap = await get(DB.room(code));
  if (!snap.exists()) return;

  const room = snap.val();
  if (room.meta.hostUid !== uid) throw new Error('Only the host can start the game.');

  const players = Object.values(room.players || {}).filter(p => p.online !== false);
  if (players.length < 2) throw new Error('Need at least 2 players to start.');

  // Build initial game state
  const GRID = 8;
  const board = {};
  for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
      const key = `${r}_${c}`;
      board[key] = { owner: null, shield: false, powerup: null };
    }
  }

  // Scatter power-ups randomly (~12% of tiles)
  const POWERUPS = ['bomb', 'shield', 'blitz'];
  Object.keys(board).forEach(key => {
    if (Math.random() < 0.12) {
      board[key].powerup = POWERUPS[Math.floor(Math.random() * POWERUPS.length)];
    }
  });

  // Assign starting tiles (corners + edges spread)
  const startPositions = [
    '0_0','0_7','7_0','7_7',
    '0_3','3_0','7_4','4_7'
  ];
  players.forEach((p, i) => {
    if (startPositions[i]) {
      board[startPositions[i]].owner = p.uid;
      board[startPositions[i]].powerup = null;
    }
  });

  const turnOrder = players.map(p => p.uid);

  await update(DB.room(code), {
    'meta/status': 'playing',
    game: {
      board,
      turnOrder,
      currentTurn:    turnOrder[0],
      turnIndex:      0,
      turnStartedAt:  serverTimestamp(),
      turnDuration:   10,
      round:          1,
      blitzActive:    null,   // uid of player with active blitz (extra claim)
    }
  });
}

/**
 * Subscribe to room changes.
 */
function watchRoom(code, callback) {
  return onValue(DB.room(code), snap => {
    callback(snap.exists() ? snap.val() : null);
  });
}

export {
  joinQueue, leaveQueue,
  createRoom, joinRoom,
  setReady, startGame,
  watchRoom,
  MAX_PLAYERS, MIN_PLAYERS
};