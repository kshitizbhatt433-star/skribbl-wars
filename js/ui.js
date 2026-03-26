document.addEventListener('DOMContentLoaded', function () {

  const nameInput   = document.getElementById('player-name');
  const btnCreate   = document.getElementById('btn-create');
  const btnJoin     = document.getElementById('btn-join');
  const btnPublic   = document.getElementById('btn-public');
  const modalJoin   = document.getElementById('modal-join');
  const modalClose  = document.getElementById('modal-close-join');
  const btnJoinConf = document.getElementById('btn-join-confirm');
  const joinError   = document.getElementById('join-error');
  const inputHint   = document.getElementById('input-hint');
  const codeInputs  = document.querySelectorAll('.code-input');

  const FUNNY_HINTS = [
    'Your drawing will be legendary... or a disaster 🎨',
    'Friends will roast your art. Proceed? 😂',
    'Warning: may cause uncontrollable laughter 🔥',
    'Even stick figures are welcome here 🙏',
    'Your secret word awaits... draw fast! ⏱',
  ];

  nameInput.addEventListener('input', function () {
    const val = nameInput.value.trim();
    const ok  = val.length >= 2;
    btnCreate.disabled  = !ok;
    btnJoin.disabled    = !ok;
    if (btnPublic) btnPublic.disabled = !ok;

    if (ok && inputHint) {
      inputHint.textContent = FUNNY_HINTS[Math.floor(Math.random() * FUNNY_HINTS.length)];
    } else if (inputHint) {
      inputHint.textContent = val.length === 1 ? 'One more character...' : '';
    }
  });

  function shakeInput() {
    nameInput.style.animation = 'none';
    nameInput.offsetHeight;
    nameInput.style.animation = 'shake 0.3s ease';
    nameInput.style.borderColor = 'var(--red)';
    setTimeout(() => nameInput.style.borderColor = '', 800);
    nameInput.focus();
  }

  // CREATE ROOM
  btnCreate.addEventListener('click', function () {
    const name = nameInput.value.trim();
    if (!name || name.length < 2) { shakeInput(); return; }
    const code = Array.from({length:4}, () =>
      'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]
    ).join('');
    localStorage.setItem('tw_player_name', name);
    localStorage.setItem('tw_room_code', code);
    localStorage.setItem('tw_is_host', 'true');
    localStorage.setItem('tw_mode', 'private');
    window.location.href = 'lobby.html?room=' + code + '&host=1&name=' + encodeURIComponent(name);
  });

  // JOIN ROOM
  btnJoin.addEventListener('click', function () {
    const name = nameInput.value.trim();
    if (!name || name.length < 2) { shakeInput(); return; }
    openModal();
  });

  // PUBLIC MATCH
  if (btnPublic) {
    btnPublic.addEventListener('click', function () {
      const name = nameInput.value.trim();
      if (!name || name.length < 2) { shakeInput(); return; }
      const code = 'PUB' + Math.floor(Math.random() * 9);
      localStorage.setItem('tw_player_name', name);
      localStorage.setItem('tw_room_code', code);
      localStorage.setItem('tw_is_host', 'true');
      localStorage.setItem('tw_mode', 'public');
      window.location.href = 'lobby.html';
    });
  }

  function openModal() {
    modalJoin.classList.add('is-open');
    modalJoin.removeAttribute('aria-hidden');
    codeInputs.forEach(i => { i.value = ''; i.classList.remove('is-filled'); });
    joinError.textContent = '';
    setTimeout(() => codeInputs[0].focus(), 100);
  }

  function closeModal() {
    modalJoin.classList.remove('is-open');
    modalJoin.setAttribute('aria-hidden', 'true');
  }

  modalClose.addEventListener('click', closeModal);
  modalJoin.addEventListener('click', e => { if (e.target === modalJoin) closeModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

  codeInputs.forEach(function (input, idx) {
    input.addEventListener('input', function () {
      const val = this.value.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0,1);
      this.value = val;
      if (val) {
        this.classList.add('is-filled');
        if (idx < codeInputs.length - 1) codeInputs[idx+1].focus();
        else btnJoinConf.focus();
      } else {
        this.classList.remove('is-filled');
      }
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Backspace' && !this.value && idx > 0) {
        codeInputs[idx-1].focus(); codeInputs[idx-1].value = '';
        codeInputs[idx-1].classList.remove('is-filled');
      }
      if (e.key === 'Enter') btnJoinConf.click();
    });
    input.addEventListener('paste', function (e) {
      e.preventDefault();
      const pasted = (e.clipboardData||window.clipboardData)
        .getData('text').replace(/[^a-zA-Z]/g,'').toUpperCase().slice(0,4);
      pasted.split('').forEach((c,i) => {
        if (codeInputs[i]) { codeInputs[i].value=c; codeInputs[i].classList.add('is-filled'); }
      });
      const next = pasted.length < 4 ? codeInputs[pasted.length] : btnJoinConf;
      if (next) next.focus();
    });
  });

  btnJoinConf.addEventListener('click', function () {
    const code = Array.from(codeInputs).map(i => i.value).join('');
    if (code.length < 4) { joinError.textContent = '⚠ Enter all 4 letters!'; return; }
    const name = nameInput.value.trim();
    localStorage.setItem('tw_player_name', name);
    localStorage.setItem('tw_room_code', code);
    localStorage.setItem('tw_is_host', 'false');
    localStorage.setItem('tw_mode', 'private');
    window.location.href = 'lobby.html?room=' + code + '&name=' + encodeURIComponent(name);
  });

});