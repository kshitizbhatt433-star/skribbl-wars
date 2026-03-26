// Lobby controller — waits for both DOM + Firebase
document.addEventListener("DOMContentLoaded", function () {
  if (window.TW) { initLobby(); } else { document.addEventListener("tw-ready", initLobby); }
});


async function initLobby() {
  const params    = new URLSearchParams(location.search);
  // Read from URL first (most reliable), fall back to localStorage
  const urlRoom   = params.get('room');
  const urlHost   = params.get('host') === '1';
  const urlName   = params.get('name');
  const ROOM_CODE = (urlRoom || localStorage.getItem('tw_room_code') || '').toUpperCase() || null;
  const IS_HOST   = urlHost || localStorage.getItem('tw_is_host') === 'true';
  const MODE      = localStorage.getItem('tw_mode') || 'private';
  // Save to localStorage for game.html
  if (ROOM_CODE) localStorage.setItem('tw_room_code', ROOM_CODE);
  if (urlName)   localStorage.setItem('tw_player_name', decodeURIComponent(urlName));
  localStorage.removeItem('tw_is_host');

  // ── DOM ──
  const loadingScreen = document.getElementById('loading-screen');
  const loadingText   = document.getElementById('loading-text');
  const loadingBar    = document.getElementById('loading-bar');
  const lobbyMain     = document.getElementById('lobby-main');
  const modeBadge     = document.getElementById('lobby-mode-badge');
  const codeValue     = document.getElementById('code-value');
  const codeDisplay   = document.getElementById('room-code-display');
  const playersList   = document.getElementById('players-list');
  const playerCountEl = document.getElementById('player-count');
  const waitingStatus = document.getElementById('waiting-status');
  const waitingText   = document.getElementById('waiting-text');
  const btnReady      = document.getElementById('btn-ready');
  const btnStart      = document.getElementById('btn-start');
  const readyProgress = document.getElementById('ready-progress');
  const readyBar      = document.getElementById('ready-bar');
  const readyText     = document.getElementById('ready-text');
  const inviteInput   = document.getElementById('invite-link');
  const btnCopyLink   = document.getElementById('btn-copy-link');
  const chatMessages  = document.getElementById('chat-messages');
  const chatReactions = document.getElementById('chat-reactions');
  const chatInput     = document.getElementById('chat-input');
  const chatSend      = document.getElementById('chat-send');
  const lbToggle      = document.getElementById('lb-toggle');
  const lbPanel       = document.getElementById('lb-panel');
  const lbBackdrop    = document.getElementById('lb-backdrop');
  const lbClose       = document.getElementById('lb-close');
  const lbContent     = document.getElementById('lb-content');

  function setLoading(text, pct) {
    loadingText.textContent = text;
    loadingBar.style.width  = pct + '%';
  }

  function showLobby() {
    loadingScreen.classList.add('fade-out');
    setTimeout(() => {
      loadingScreen.style.display = 'none';
      lobbyMain.style.display = 'block';
    }, 500);
  }

  // ── Init player ──
  setLoading('Loading your profile...', 30);
  const savedName = localStorage.getItem('tw_player_name') || 'Player';
  let player;
  try {
    player = await TW.loadPlayer(savedName);
  } catch (e) {
    setLoading('Failed to load profile: ' + e.message, 100);
    return;
  }

  modeBadge.textContent = MODE === 'public' ? 'PUBLIC GAME 🌍' : 'PRIVATE ROOM 🔑';

  let roomCode = ROOM_CODE;

  // ── Create or join room ──
  setLoading('Setting up room...', 60);
  try {
    if (IS_HOST && ROOM_CODE) {
      await TW.createRoom(ROOM_CODE, player);
      roomCode = ROOM_CODE;
    } else if (ROOM_CODE) {
      await TW.joinRoom(ROOM_CODE, player);
      roomCode = ROOM_CODE;
    } else {
      setLoading('Missing room code!', 100);
      setTimeout(() => location.href = 'index.html', 2000);
      return;
    }
  } catch (e) {
    setLoading('Error: ' + e.message, 100);
    setTimeout(() => location.href = 'index.html', 2500);
    return;
  }

  setLoading('Entering lobby...', 90);
  setTimeout(showLobby, 400);

  // ── Show room code + invite ──
  codeValue.textContent = roomCode;
  const inviteURL = `${location.origin}${location.pathname}?mode=private&room=${roomCode}`;
  inviteInput.value = inviteURL;

  codeDisplay.addEventListener('click', () => {
    navigator.clipboard.writeText(roomCode).then(() => {
      codeValue.style.color = 'var(--green)';
      setTimeout(() => codeValue.style.color = '', 1000);
    });
  });

  btnCopyLink.addEventListener('click', () => {
    navigator.clipboard.writeText(inviteURL).then(() => {
      btnCopyLink.textContent = 'COPIED!';
      btnCopyLink.classList.add('copied');
      setTimeout(() => { btnCopyLink.textContent = 'COPY'; btnCopyLink.classList.remove('copied'); }, 1500);
    });
  });

  // ── Watch room ──
  TW.watchRoom(roomCode, (room) => {
    if (!room) return;
    const players = Object.values(room.players || {});
    playerCountEl.textContent = players.length;
    renderPlayers(players, player.uid, room.meta.hostUid);
    updateLobbyControls(room, players, player.uid);

    // redirect when game starts
    if (room.meta.status === 'playing') {
      showToast('Battle starting! ⚔️');
      localStorage.setItem('tw_room_code', roomCode); localStorage.setItem('tw_player_name', player.name); setTimeout(() => location.href = 'game.html?room=' + roomCode + '&name=' + encodeURIComponent(player.name), 800);
    }
  });

  // ── Watch chat ──
  TW.watchChat(roomCode, renderChat);

  // ── Quick reactions ──
  TW.QUICK_REACTIONS.forEach(emoji => {
    const btn = document.createElement('button');
    btn.className = 'reaction-btn';
    btn.textContent = emoji;
    btn.addEventListener('click', () => TW.sendReaction(roomCode, player, emoji));
    chatReactions.appendChild(btn);
  });

  // Send join event once
  TW.sendEvent(roomCode, `${player.name} joined the lobby`);

  // ── Ready button ──
  let isReady = false;
  btnReady.addEventListener('click', async () => {
    isReady = !isReady;
    await TW.setReady(roomCode, player.uid, isReady);
    btnReady.textContent = isReady ? '✓ READY!' : '✋ READY UP';
    btnReady.classList.toggle('is-ready', isReady);
    
  });

  // ── Start button ──
  btnStart.addEventListener('click', async () => {
    try {
      btnStart.disabled = true;
      btnStart.textContent = '⏳ STARTING...';
      await TW.startGame(roomCode, player.uid);
    } catch (e) {
      btnStart.disabled = false;
      btnStart.textContent = '⚔ START GAME';
      showToast(e.message);
    }
  });

  // ── Chat send ──
  function doSend() {
    const text = chatInput.value.trim();
    if (!text) return;
    TW.sendMessage(roomCode, player, text);
    chatInput.value = '';
  }
  chatSend.addEventListener('click', doSend);
  chatInput.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(); }
  });

  // ── Leaderboard ──
  lbToggle.addEventListener('click', () => {
    lbPanel.classList.add('is-open');
    lbBackdrop.classList.add('is-open');
  });
  function closeLb() {
    lbPanel.classList.remove('is-open');
    lbBackdrop.classList.remove('is-open');
  }
  lbClose.addEventListener('click', closeLb);
  lbBackdrop.addEventListener('click', closeLb);

  TW.watchLeaderboard(entries => renderLeaderboard(entries, player.uid));

  // ─────────────────────────────
  //  RENDER HELPERS
  // ─────────────────────────────

  function updateLobbyControls(room, players, myUid) {
    const isHost = room.meta.hostUid === myUid;
    const readyCount = players.filter(p => p.isReady || p.uid === room.meta.hostUid).length;
    const pct = players.length > 0 ? Math.round((readyCount / players.length) * 100) : 0;

    readyProgress.style.display = 'block';
    readyBar.style.width = pct + '%';
    readyText.textContent = `${readyCount}/${players.length} ready`;

    if (isHost) {
      btnReady.style.display  = 'none';
      btnStart.style.display  = 'block';
      waitingStatus.style.display = 'none';
      btnStart.disabled = players.length < 2;
      if (players.length < 2) {
        btnStart.title = 'Need at least 2 players';
      }
    } else {
      btnReady.style.display  = 'block';
      btnStart.style.display  = 'none';
      waitingStatus.style.display = 'flex';
      waitingText.textContent = 'Waiting for host to start...';
    }
  }

  function renderPlayers(players, myUid, hostUid) {
    playersList.innerHTML = '';
    const sorted = [...players].sort((a, b) => (b.isHost ? 1 : 0) - (a.isHost ? 1 : 0));

    sorted.forEach(p => {
      const isSelf  = p.uid === myUid;
      const isHost  = p.uid === hostUid;
      const isReady = p.isReady || isHost;
      const div = document.createElement('div');
      div.className = `player-row${isSelf ? ' player-row--self' : ''}${isReady ? ' player-row--ready' : ''}`;
      div.innerHTML = `
        <div class="player-avatar" style="background:${p.color}">${p.avatar || p.name.slice(0,2).toUpperCase()}</div>
        <div class="player-info">
          <div class="player-name">${esc(p.name)}</div>
          <div class="player-meta">${p.online === false ? '● OFFLINE' : '● ONLINE'}</div>
        </div>
        <div class="player-badges">
          ${isHost  ? '<span class="badge badge--host">HOST</span>'    : ''}
          ${isSelf  ? '<span class="badge badge--you">YOU</span>'      : ''}
          ${isReady ? '<span class="badge badge--ready">READY</span>'  : '<span class="badge badge--waiting">WAITING</span>'}
        </div>`;
      playersList.appendChild(div);
    });

    // Empty slots (show at least 2 empty if under 3 players)
    const empties = Math.max(0, 3 - players.length);
    for (let i = 0; i < empties; i++) {
      const div = document.createElement('div');
      div.className = 'player-empty-slot';
      div.innerHTML = `<div class="empty-avatar">+</div><span class="empty-label">WAITING FOR PLAYER...</span>`;
      playersList.appendChild(div);
    }
  }

  function renderChat(messages) {
    const atBottom = chatMessages.scrollHeight - chatMessages.clientHeight <= chatMessages.scrollTop + 60;
    chatMessages.innerHTML = '';

    messages.forEach(msg => {
      const isSelf     = msg.uid === player.uid;
      const isEvent    = msg.type === 'event';
      const isReaction = msg.type === 'reaction';
      const div = document.createElement('div');

      if (isEvent) {
        div.className = 'chat-msg chat-msg--event';
        div.textContent = `— ${msg.text} —`;
      } else {
        div.className = `chat-msg${isSelf ? ' chat-msg--self' : ''}${isReaction ? ' chat-msg--reaction' : ''}`;
        div.innerHTML = `
          <div class="chat-avatar" style="background:${msg.color}">${msg.avatar || msg.name.slice(0,2).toUpperCase()}</div>
          <div class="chat-bubble">
            ${!isSelf && !isReaction ? `<div class="chat-name" style="color:${msg.color}">${esc(msg.name)}</div>` : ''}
            <div class="chat-text">${esc(msg.text)}</div>
          </div>`;
      }
      chatMessages.appendChild(div);
    });

    if (atBottom) chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function renderLeaderboard(entries, myUid) {
    if (!lbContent) return;
    if (entries.length === 0) {
      lbContent.innerHTML = '<p class="lb-empty">No games played yet. Be the first!</p>';
      return;
    }
    const medals = { 1:'🥇', 2:'🥈', 3:'🥉' };
    lbContent.innerHTML = entries.map(e => {
      const wr     = e.stats.gamesPlayed ? Math.round((e.stats.wins / e.stats.gamesPlayed) * 100) : 0;
      const isSelf = e.uid === myUid;
      return `
        <div class="lb-row${isSelf ? ' lb-row--self' : ''}">
          <span class="lb-rank">${medals[e.rank] || '#'+e.rank}</span>
          <span class="lb-avatar" style="background:${e.color}">${e.avatar || e.name.slice(0,2).toUpperCase()}</span>
          <span class="lb-name">${esc(e.name)}${isSelf ? ' <span class="lb-you">YOU</span>' : ''}</span>
          <span class="lb-wins">${e.stats.wins}W</span>
          <span class="lb-games">${e.stats.gamesPlayed}g</span>
          <span class="lb-wr">${wr}%</span>
          <div class="lb-bar"><div class="lb-bar__fill" style="width:${wr}%;background:${e.color}"></div></div>
        </div>`;
    }).join('');
  }

  // ── Utils ──
  function esc(str) {
    return String(str).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  function showToast(msg) {
    const t = document.createElement('div');
    t.textContent = msg;
    Object.assign(t.style, {
      position:'fixed', bottom:'32px', left:'50%', transform:'translateX(-50%)',
      background:'#0f0f18', border:'1px solid #2e2e4e', borderRadius:'8px',
      padding:'12px 24px', fontFamily:'var(--font-mono)', fontSize:'0.8rem',
      color:'#e8e8f0', zIndex:'9999', letterSpacing:'1px',
      boxShadow:'0 4px 30px rgba(0,0,0,0.5)'
    });
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2500);
  }
}