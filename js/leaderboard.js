// ── Global leaderboard ──
import {
  DB, get, onValue,
  query, orderByChild, limitToLast
} from './firebase.js';

const TOP_N = 50;

/**
 * Fetch top N players sorted by wins.
 */
async function fetchLeaderboard() {
  const q = query(DB.leaderboard(), orderByChild('stats/wins'), limitToLast(TOP_N));
  const snap = await get(q);
  if (!snap.exists()) return [];

  const entries = [];
  snap.forEach(child => entries.push(child.val()));

  // Sort descending by wins, then by winrate as tiebreaker
  return entries
    .filter(e => e.stats && e.stats.gamesPlayed > 0)
    .sort((a, b) => {
      const winsA = a.stats?.wins || 0;
      const winsB = b.stats?.wins || 0;
      if (winsB !== winsA) return winsB - winsA;
      // tiebreak: win rate
      const rateA = a.stats.gamesPlayed ? a.stats.wins / a.stats.gamesPlayed : 0;
      const rateB = b.stats.gamesPlayed ? b.stats.wins / b.stats.gamesPlayed : 0;
      return rateB - rateA;
    })
    .slice(0, TOP_N)
    .map((entry, i) => ({ ...entry, rank: i + 1 }));
}

/**
 * Subscribe to live leaderboard updates.
 */
function watchLeaderboard(callback) {
  const q = query(DB.leaderboard(), orderByChild('stats/wins'), limitToLast(TOP_N));
  return onValue(q, snap => {
    if (!snap.exists()) { callback([]); return; }
    const entries = [];
    snap.forEach(child => entries.push(child.val()));
    const sorted = entries
      .filter(e => e.stats && e.stats.gamesPlayed > 0)
      .sort((a, b) => (b.stats?.wins || 0) - (a.stats?.wins || 0))
      .slice(0, TOP_N)
      .map((e, i) => ({ ...e, rank: i + 1 }));
    callback(sorted);
  });
}

/**
 * Get a single player's rank.
 */
async function getPlayerRank(uid) {
  const board = await fetchLeaderboard();
  const entry = board.find(e => e.uid === uid);
  return entry ? entry.rank : null;
}

/**
 * Render leaderboard into a DOM element.
 */
function renderLeaderboard(entries, container, currentUid) {
  if (!container) return;

  if (entries.length === 0) {
    container.innerHTML = '<p class="lb-empty">No games played yet. Be the first!</p>';
    return;
  }

  const MEDALS = { 1: '🥇', 2: '🥈', 3: '🥉' };

  container.innerHTML = entries.map(e => {
    const isSelf    = e.uid === currentUid;
    const wr        = e.stats.gamesPlayed ? Math.round((e.stats.wins / e.stats.gamesPlayed) * 100) : 0;
    const medal     = MEDALS[e.rank] || '';
    const rankLabel = medal || `#${e.rank}`;

    return `
      <div class="lb-row ${isSelf ? 'lb-row--self' : ''}" data-uid="${e.uid}">
        <span class="lb-rank">${rankLabel}</span>
        <span class="lb-avatar" style="background:${e.color}">${e.avatar || e.name.slice(0,2).toUpperCase()}</span>
        <span class="lb-name">${escapeHtml(e.name)}${isSelf ? ' <span class="lb-you">YOU</span>' : ''}</span>
        <span class="lb-wins">${e.stats.wins}W</span>
        <span class="lb-games">${e.stats.gamesPlayed} games</span>
        <span class="lb-wr">${wr}%</span>
        <div class="lb-bar">
          <div class="lb-bar__fill" style="width:${wr}%; background:${e.color}"></div>
        </div>
      </div>
    `;
  }).join('');
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

export { fetchLeaderboard, watchLeaderboard, getPlayerRank, renderLeaderboard };