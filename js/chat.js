// ── Real-time chat system ──
import {
  DB, push, onValue, serverTimestamp
} from './firebase.js';

const MAX_MESSAGES    = 60;
const RATE_LIMIT_MS   = 800;   // min ms between messages
const MAX_LENGTH      = 120;

const QUICK_REACTIONS = ['👊','🔥','💣','😂','😤','🛡️','⚡','👑','💀','🤝'];

let lastSentAt        = 0;
let chatUnsubscribe   = null;

/**
 * Send a text message to the room chat.
 */
async function sendMessage(roomCode, player, text) {
  const now = Date.now();
  if (now - lastSentAt < RATE_LIMIT_MS) return;
  if (!text || !text.trim()) return;

  const clean = text.trim().slice(0, MAX_LENGTH);
  lastSentAt = now;

  await push(DB.roomChat(roomCode), {
    uid:    player.uid,
    name:   player.name,
    color:  player.color,
    avatar: player.avatar,
    text:   clean,
    type:   'message',
    ts:     serverTimestamp(),
  });
}

/**
 * Send a quick emoji reaction.
 */
async function sendReaction(roomCode, player, emoji) {
  await push(DB.roomChat(roomCode), {
    uid:    player.uid,
    name:   player.name,
    color:  player.color,
    avatar: player.avatar,
    text:   emoji,
    type:   'reaction',
    ts:     serverTimestamp(),
  });
}

/**
 * Send a system event message (tile claimed, power-up used, etc.)
 */
async function sendEvent(roomCode, text) {
  await push(DB.roomChat(roomCode), {
    uid:    'system',
    name:   'SYSTEM',
    color:  '#888',
    text,
    type:   'event',
    ts:     serverTimestamp(),
  });
}

/**
 * Subscribe to chat messages.
 * callback receives array of message objects sorted by time.
 */
function watchChat(roomCode, callback) {
  chatUnsubscribe = onValue(DB.roomChat(roomCode), snap => {
    if (!snap.exists()) { callback([]); return; }
    const msgs = Object.values(snap.val())
      .sort((a, b) => (a.ts || 0) - (b.ts || 0))
      .slice(-MAX_MESSAGES);
    callback(msgs);
  });
  return chatUnsubscribe;
}

function stopWatchingChat() {
  if (chatUnsubscribe) { chatUnsubscribe(); chatUnsubscribe = null; }
}

export {
  sendMessage, sendReaction, sendEvent,
  watchChat, stopWatchingChat,
  QUICK_REACTIONS
};