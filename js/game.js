// Skribbl Wars — Game
document.addEventListener('DOMContentLoaded', function () {
  if (window.TW) initGame();
  else document.addEventListener('tw-ready', initGame);
});

async function initGame() {
  var urlParams = new URLSearchParams(window.location.search);
  var roomCode  = urlParams.get('room') || localStorage.getItem('tw_room_code');
  if (roomCode) localStorage.setItem('tw_room_code', roomCode);
  if (!roomCode) { window.location.href = 'index.html'; return; }

  var WORDS = [
    'elephant','giraffe','penguin','dolphin','kangaroo','octopus','tiger','monkey','zebra','parrot',
    'pizza','sushi','burger','taco','waffle','noodles','popcorn','donut','hotdog','icecream',
    'cricket','football','tennis','swimming','boxing','cycling','surfing','volleyball','badminton','basketball',
    'laptop','robot','satellite','keyboard','headphones','joystick','drone','camera','smartphone','calculator',
    'batman','pirate','wizard','zombie','superhero','spaceship','dinosaur','dragon','vampire','ghost',
    'umbrella','rainbow','mountain','telephone','library','tornado','candle','bridge','compass','guitar',
    'balloon','butterfly','diamond','volcano','lighthouse','submarine','helicopter','penguin','castle','treasure'
  ];

  var STICKERS = ['😂','🔥','💀','😤','🤯','👏','😭','🎉','💯','🤣','😮','❤️','👀','🙌','😱','🤦','✨','💪','🎨','🏆','😎','🤔','👍','💣','🌈','🥳','😅','🫡','🤝','⚡'];
  var ROUND_DURATION = 60;
  var TOTAL_ROUNDS   = 10;

  // DOM
  var gameLoading      = document.getElementById('game-loading');
  var loadingText      = document.getElementById('loading-text');
  var loadingBar       = document.getElementById('loading-bar');
  var gameWrap         = document.getElementById('game-wrap');
  var wordPickOverlay  = document.getElementById('word-pick-overlay');
  var wordPickOptions  = document.getElementById('word-pick-options');
  var roundAnnounce    = document.getElementById('round-announce');
  var raRound          = document.getElementById('ra-round');
  var raDrawer         = document.getElementById('ra-drawer');
  var hudRoomCode      = document.getElementById('hud-room-code');
  var hudRound         = document.getElementById('hud-round');
  var hudTotalRounds   = document.getElementById('hud-total-rounds');
  var timerRing        = document.getElementById('timer-ring');
  var timerText        = document.getElementById('timer-text');
  var wordHint         = document.getElementById('word-hint');
  var wordCategory     = document.getElementById('word-category');
  var scoreList        = document.getElementById('score-list');
  var drawStatus       = document.getElementById('draw-status');
  var canvas           = document.getElementById('draw-canvas');
  var canvasOverlay    = document.getElementById('canvas-overlay');
  var canvasOverlayTxt = document.getElementById('canvas-overlay-text');
  var toolsBar         = document.getElementById('tools-bar');
  var colorGrid        = document.getElementById('color-grid');
  var toolEraser       = document.getElementById('tool-eraser');
  var toolFill         = document.getElementById('tool-fill');
  var toolClear        = document.getElementById('tool-clear');
  var chatMessages     = document.getElementById('chat-messages');
  var stickerBar       = document.getElementById('sticker-bar');
  var guessInput       = document.getElementById('guess-input');
  var sendBtn          = document.getElementById('send-btn');
  var correctCount     = document.getElementById('correct-count');
  var roundOver        = document.getElementById('round-over');
  var roWord           = document.getElementById('ro-word');
  var roScores         = document.getElementById('ro-scores');
  var gameoverScreen   = document.getElementById('gameover-screen');
  var goWinnerText     = document.getElementById('go-winner-text');
  var goScores         = document.getElementById('go-scores');
  var btnPlayAgain     = document.getElementById('btn-play-again');
  var btnHome          = document.getElementById('btn-home');
  var btnQuit          = document.getElementById('btn-quit');

  if (!canvas) return;
  var ctx = canvas.getContext('2d');

  function setLoading(t, p) {
    if (loadingText) loadingText.textContent = t;
    if (loadingBar)  loadingBar.style.width = p + '%';
  }

  setLoading('Loading...', 30);
  var playerName = urlParams.get('name') || localStorage.getItem('tw_player_name') || 'Player';
  var player;
  try { player = await TW.loadPlayer(playerName); }
  catch(e) { setLoading('Error: ' + e.message, 100); return; }

  setLoading('Ready!', 100);
  if (hudRoomCode)    hudRoomCode.textContent    = roomCode;
  if (hudTotalRounds) hudTotalRounds.textContent = TOTAL_ROUNDS;

  // State
  var drawing        = false;
  var tool           = 'pen';
  var penColor       = '#000000';
  var brushSize      = 12;
  var isDrawer       = false;
  var currentWord    = '';
  var timerInterval  = null;
  var gameData       = null;
  var roomPlayers    = {};
  var scores         = {};
  var guessedSet     = new Set();
  var strokeBuf      = [];
  var lastFlush      = 0;
  var roundEnding    = false; // prevents double end-round
  var hostUid        = null; // Track the room host UID

  // Init canvas
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Colors
  var COLORS = ['#000000','#ffffff','#808080','#c0c0c0','#e63946','#ff8c00','#ffd700','#10b981','#2ec4b6','#3b82f6','#8b5cf6','#ec4899','#8b4513','#006400','#00008b','#8b0000','#ff69b4','#00ced1'];
  COLORS.forEach(function(c) {
    var sw = document.createElement('div');
    sw.className = 'color-swatch' + (c === penColor ? ' active' : '');
    sw.style.background = c;
    if (c === '#ffffff') sw.style.border = '2px solid #555';
    sw.addEventListener('click', function() {
      document.querySelectorAll('.color-swatch').forEach(function(s) { s.classList.remove('active'); });
      sw.classList.add('active');
      penColor = c; tool = 'pen';
      if (toolEraser) toolEraser.classList.remove('active');
      canvas.classList.remove('eraser');
    });
    if (colorGrid) colorGrid.appendChild(sw);
  });

  document.querySelectorAll('.size-btn').forEach(function(btn) {
    btn.addEventListener('click', function() {
      document.querySelectorAll('.size-btn').forEach(function(b) { b.classList.remove('active'); });
      btn.classList.add('active');
      brushSize = parseInt(btn.dataset.size);
    });
  });

  if (toolEraser) toolEraser.addEventListener('click', function() {
    tool = tool === 'eraser' ? 'pen' : 'eraser';
    toolEraser.classList.toggle('active', tool === 'eraser');
    canvas.classList.toggle('eraser', tool === 'eraser');
  });

  if (toolFill) toolFill.addEventListener('click', function() {
    if (!isDrawer) return;
    floodFill(penColor);
    pushStroke({ type:'fill', color:penColor });
  });

  if (toolClear) toolClear.addEventListener('click', function() {
    if (!isDrawer) return;
    clearCanvas();
    TW.db.ref('rooms/' + roomCode + '/game/strokes').remove();
  });

  function clearCanvas() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Drawing
  var lastX = 0, lastY = 0;
  function getPos(e) {
    var rect = canvas.getBoundingClientRect();
    var src  = e.touches ? e.touches[0] : e;
    return {
      x: (src.clientX - rect.left) * (canvas.width  / rect.width),
      y: (src.clientY - rect.top)  * (canvas.height / rect.height)
    };
  }

  function startDraw(e) {
    if (!isDrawer) return;
    e.preventDefault(); drawing = true;
    var p = getPos(e); lastX = p.x; lastY = p.y;
    ctx.beginPath();
    ctx.arc(p.x, p.y, (tool==='eraser'?brushSize*2:brushSize)/2, 0, Math.PI*2);
    ctx.fillStyle = tool==='eraser' ? '#ffffff' : penColor;
    ctx.fill();
  }
  function doDraw(e) {
    if (!drawing || !isDrawer) return;
    e.preventDefault();
    var p   = getPos(e);
    var col  = tool==='eraser' ? '#ffffff' : penColor;
    var size = tool==='eraser' ? brushSize*2 : brushSize;
    ctx.beginPath(); ctx.moveTo(lastX,lastY); ctx.lineTo(p.x,p.y);
    ctx.strokeStyle=col; ctx.lineWidth=size; ctx.lineCap='round'; ctx.lineJoin='round'; ctx.stroke();
    strokeBuf.push({type:'line',x1:Math.round(lastX),y1:Math.round(lastY),x2:Math.round(p.x),y2:Math.round(p.y),color:col,size:size});
    lastX=p.x; lastY=p.y;
    if (Date.now()-lastFlush > 80) flushStrokes();
  }
  function stopDraw() { drawing=false; flushStrokes(); }

  canvas.addEventListener('mousedown',  startDraw);
  canvas.addEventListener('mousemove',  doDraw);
  canvas.addEventListener('mouseup',    stopDraw);
  canvas.addEventListener('mouseleave', stopDraw);
  canvas.addEventListener('touchstart', startDraw, {passive:false});
  canvas.addEventListener('touchmove',  doDraw,    {passive:false});
  canvas.addEventListener('touchend',   stopDraw);

  function pushStroke(s) { TW.db.ref('rooms/'+roomCode+'/game/strokes').push(s); }
  function flushStrokes() {
    if (!strokeBuf.length) return;
    strokeBuf.forEach(function(s){ pushStroke(s); });
    strokeBuf=[]; lastFlush=Date.now();
  }

  TW.db.ref('rooms/'+roomCode+'/game/strokes').on('child_added', function(snap) {
    if (isDrawer) return;
    var s = snap.val(); if (s) applyStroke(s);
  });

  function applyStroke(s) {
    if (s.type==='clear') { clearCanvas(); }
    else if (s.type==='fill') { floodFill(s.color); }
    else if (s.type==='line') {
      ctx.beginPath(); ctx.moveTo(s.x1,s.y1); ctx.lineTo(s.x2,s.y2);
      ctx.strokeStyle=s.color; ctx.lineWidth=s.size; ctx.lineCap='round'; ctx.lineJoin='round'; ctx.stroke();
    }
  }

  function floodFill(fillColor) {
    var id=ctx.getImageData(0,0,canvas.width,canvas.height), d=id.data;
    var cx=Math.round(canvas.width/2), cy=Math.round(canvas.height/2);
    var ti=(cy*canvas.width+cx)*4;
    var tr=d[ti],tg=d[ti+1],tb=d[ti+2];
    var fc=hexToRgb(fillColor); if(!fc) return;
    if(tr===fc.r&&tg===fc.g&&tb===fc.b) return;
    var stack=[[cx,cy]];
    while(stack.length){
      var pt=stack.pop(), px=pt[0], py=pt[1];
      if(px<0||px>=canvas.width||py<0||py>=canvas.height) continue;
      var i=(py*canvas.width+px)*4;
      if(d[i]!==tr||d[i+1]!==tg||d[i+2]!==tb) continue;
      d[i]=fc.r; d[i+1]=fc.g; d[i+2]=fc.b; d[i+3]=255;
      stack.push([px+1,py],[px-1,py],[px,py+1],[px,py-1]);
    }
    ctx.putImageData(id,0,0);
  }
  function hexToRgb(h) {
    var r=/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(h);
    return r?{r:parseInt(r[1],16),g:parseInt(r[2],16),b:parseInt(r[3],16)}:null;
  }

  // Stickers
  STICKERS.forEach(function(s) {
    var btn=document.createElement('button'); btn.className='sticker-btn'; btn.textContent=s;
    btn.addEventListener('click', function() {
      TW.db.ref('rooms/'+roomCode+'/chat').push({uid:player.uid,name:player.name,color:player.color,avatar:player.avatar,text:s,type:'sticker',ts:firebase.database.ServerValue.TIMESTAMP});
    });
    if(stickerBar) stickerBar.appendChild(btn);
  });

  // Chat & guessing
  function doSend() {
    if (!guessInput) return;
    var text = guessInput.value.trim();
    if (!text || isDrawer) return;
    guessInput.value = '';
    if (guessedSet.has(player.uid)) return;

    if (currentWord && text.toLowerCase() === currentWord.toLowerCase()) {
      handleCorrectGuess(text);
      return;
    }

    // Close guess check
    if (currentWord && isClose(text, currentWord)) {
      TW.db.ref('rooms/'+roomCode+'/chat').push({uid:player.uid,name:player.name,color:player.color,avatar:player.avatar,text:'🔥 So close!',type:'close',ts:firebase.database.ServerValue.TIMESTAMP});
      return;
    }

    TW.db.ref('rooms/'+roomCode+'/chat').push({uid:player.uid,name:player.name,color:player.color,avatar:player.avatar,text:text,type:'message',ts:firebase.database.ServerValue.TIMESTAMP});
  }

  if (sendBtn)    sendBtn.addEventListener('click', doSend);
  if (guessInput) guessInput.addEventListener('keydown', function(e){ if(e.key==='Enter') doSend(); });

  function isClose(a, b) {
    if (Math.abs(a.length-b.length)>2) return false;
    var diff=0, len=Math.max(a.length,b.length);
    for(var i=0;i<len;i++) if((a[i]||'')!==(b[i]||'')) diff++;
    return diff===1;
  }

  // ── CORRECT GUESS — this is the core fix ──
  async function handleCorrectGuess(text) {
    if (guessedSet.has(player.uid)) return;
    guessedSet.add(player.uid);

    var timeLeft = timerText ? (parseInt(timerText.textContent)||0) : 30;
    var pts = Math.max(50, timeLeft * 10);

    // Save guess to Firebase
    await TW.db.ref('rooms/'+roomCode+'/game/guesses/'+player.uid).set({
      uid:player.uid, name:player.name, color:player.color,
      avatar:player.avatar||player.name.slice(0,2).toUpperCase(),
      pts:pts, ts:firebase.database.ServerValue.TIMESTAMP
    });

    // Post correct message in chat
    await TW.db.ref('rooms/'+roomCode+'/chat').push({
      uid:'system', name:'SYSTEM', color:'#10b981',
      text:'🎉 '+player.name+' guessed it! +'+pts+' pts',
      type:'correct', ts:firebase.database.ServerValue.TIMESTAMP
    });

    // Disable input for this player
    if (guessInput)  { guessInput.disabled=true; guessInput.placeholder='✓ You got it! 🎉'; }

    // Show banner on this player's screen
    showBanner('🎉 CORRECT!\n+'+pts+' PTS', '#10b981');

    // ── END ROUND IMMEDIATELY ──
    // Mark round as ending in Firebase so ALL clients know
    await TW.db.ref('rooms/'+roomCode+'/game/roundEnding').set(true);
  }

  function showBanner(msg, color) {
    var b=document.createElement('div');
    b.innerHTML=msg.replace('\n','<br>');
    b.style.cssText='position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:'+color+';color:#fff;font-family:var(--font-display);font-size:clamp(1.4rem,6vw,2.2rem);font-weight:900;letter-spacing:3px;padding:20px 36px;border-radius:16px;z-index:300;text-align:center;box-shadow:0 0 60px rgba(0,0,0,.5);pointer-events:none;line-height:1.3';
    document.body.appendChild(b);
    setTimeout(function(){ if(b.parentNode) b.parentNode.removeChild(b); }, 2200);
  }

  // Watch roundEnding flag — when ANY player sets it, ALL clear canvas + host ends round
  TW.db.ref('rooms/'+roomCode+'/game/roundEnding').on('value', function(snap) {
    if (!snap.exists() || !snap.val()) return;
    clearCanvas(); // Clear for ALL players immediately
    if (roundEnding) return;
    if (!isHostPlayer()) return;
    roundEnding = true;
    setTimeout(function() { endRound(); }, 2000);
  });

  // Watch room
  TW.watchRoom(roomCode, function(room) {
    if (!room) return;
    roomPlayers = room.players || {};
    scores = (room.game && room.game.scores) ? room.game.scores : {};
    hostUid = (room.meta && room.meta.hostUid) ? room.meta.hostUid : null;

    gameLoading.classList.add('fade-out');
    setTimeout(function(){ gameLoading.style.display='none'; if(gameWrap) gameWrap.style.display='flex'; }, 500);

    if (room.game) { gameData=room.game; updateUI(room); }
    if (room.meta && room.meta.status==='finished') showGameOver(room);
  });

  // Watch guesses (for scoreboard updates)
  TW.db.ref('rooms/'+roomCode+'/game/guesses').on('value', function(snap) {
    if (!snap.exists()) { guessedSet.clear(); if(correctCount) correctCount.textContent='0 guessed ✓'; return; }
    var g=snap.val();
    guessedSet=new Set(Object.keys(g));
    if(correctCount) correctCount.textContent=guessedSet.size+' guessed ✓';
    renderScores();
  });

  // Watch chat
  TW.db.ref('rooms/'+roomCode+'/chat').on('value', function(snap) {
    if (!snap.exists()) { if(chatMessages) chatMessages.innerHTML=''; return; }
    var msgs=Object.values(snap.val()).sort(function(a,b){return(a.ts||0)-(b.ts||0);}).slice(-80);
    renderChat(msgs);
  });

  function updateUI(room) {
    var g=room.game; if(!g) return;
    var drawerUid=g.drawerUid;
    isDrawer = drawerUid===player.uid;

    if(hudRound) hudRound.textContent=g.round||1;

    canvas.style.pointerEvents=isDrawer?'auto':'none';
    if(toolsBar) toolsBar.style.display=isDrawer?'flex':'none';
    if(canvasOverlay) canvasOverlay.style.display='none';

    if(drawStatus){
      if(isDrawer){ drawStatus.textContent='🎨 YOU ARE DRAWING!'; drawStatus.style.color='var(--yellow)'; }
      else { var dp=roomPlayers[drawerUid]; drawStatus.textContent=(dp?dp.name:'?')+' is drawing...'; drawStatus.style.color=''; }
    }

    if(guessInput){
      if(isDrawer){ guessInput.disabled=true; guessInput.placeholder='🎨 You are drawing!'; }
      else if(!guessedSet.has(player.uid)){ guessInput.disabled=false; guessInput.placeholder='Type your guess...'; }
    }

    currentWord='';
    if(g.currentWord){
      currentWord=g.currentWord; // Set for ALL players to validate guesses
      if(isDrawer && wordHint){ wordHint.textContent=g.currentWord.toUpperCase(); wordHint.style.letterSpacing='6px'; }
    } else if(g.wordLength){
      var blanks=Array(g.wordLength+1).join('_ ').trim();
      if(wordHint) wordHint.textContent=blanks;
    }

    if(wordCategory && g.wordCategory) wordCategory.textContent='Category: '+g.wordCategory.toUpperCase();

    if(isDrawer && !g.currentWord && g.wordChoices) showWordPick(g.wordChoices);
    else if(wordPickOverlay) wordPickOverlay.style.display='none';

    if(!isDrawer && !g.currentWord){
      if(canvasOverlay) canvasOverlay.style.display='flex';
      if(canvasOverlayTxt) canvasOverlayTxt.textContent='🤔 Waiting for drawer to pick a word...';
    }

    if(g.turnStartedAt) startTimer(g.turnStartedAt, ROUND_DURATION);
    renderScores();
  }

  function startTimer(startedAt, duration) {
    clearInterval(timerInterval);
    var circ=2*Math.PI*16;
    timerInterval=setInterval(function(){
      var elapsed=(Date.now()-startedAt)/1000;
      var rem=Math.max(0, duration-elapsed);
      var pct=rem/duration;
      if(timerText) timerText.textContent=Math.ceil(rem);
      if(timerRing){
        timerRing.style.strokeDashoffset=circ*(1-pct);
        timerRing.classList.toggle('warning',rem<=20&&rem>10);
        timerRing.classList.toggle('danger', rem<=10);
      }
      if(rem<=0){ clearInterval(timerInterval); if(isHostPlayer()&&!roundEnding){ roundEnding=true; endRound(); } }
    }, 500);
  }

  function isHostPlayer() {
    return hostUid === player.uid;
  }

  async function endRound() {
    clearInterval(timerInterval);
    if(!gameData) return;

    var gSnap=await TW.db.ref('rooms/'+roomCode+'/game/guesses').get();
    var guesses=gSnap.exists()?gSnap.val():{};

    // Compute new scores
    var newScores={};
    Object.values(roomPlayers).forEach(function(p){ newScores[p.uid]=scores[p.uid]||0; });
    Object.values(guesses).forEach(function(g){ newScores[g.uid]=(newScores[g.uid]||0)+g.pts; });
    if(gameData.drawerUid){
      var bonus=Math.min(Object.keys(guesses).length*50,200);
      newScores[gameData.drawerUid]=(newScores[gameData.drawerUid]||0)+bonus;
    }

    showRoundOver(gameData.currentWord, newScores, guesses);

    setTimeout(async function(){
      if(roundOver) roundOver.style.display='none';

      var players=Object.values(roomPlayers);
      var order=players.map(function(p){return p.uid;});
      var curIdx=order.indexOf(gameData.drawerUid);
      var nextIdx=(curIdx+1)%order.length;
      var nextDrawer=order[nextIdx];
      var curRound=gameData.round||1;
      var nextRound=curRound+(nextIdx===0?1:0);

      if(nextRound>TOTAL_ROUNDS && nextIdx===0){
        await TW.db.ref('rooms/'+roomCode).update({'meta/status':'finished','game/scores':newScores});
        return;
      }

      // Clear strokes, guesses, roundEnding flag
      await TW.db.ref('rooms/'+roomCode+'/game/strokes').remove();
      await TW.db.ref('rooms/'+roomCode+'/game/guesses').remove();
      await TW.db.ref('rooms/'+roomCode+'/game/roundEnding').remove();
      roundEnding = false; // Reset roundEnding for next round

      var choices=pickWords(3);
      await TW.db.ref('rooms/'+roomCode+'/game').update({
        drawerUid:nextDrawer, currentWord:null, wordLength:null,
        wordCategory:null, round:nextRound, scores:newScores,
        wordChoices:choices, turnStartedAt:firebase.database.ServerValue.TIMESTAMP
      });

      showRoundAnnounce(nextRound, roomPlayers[nextDrawer]?roomPlayers[nextDrawer].name:'?');
      if(nextDrawer===player.uid) setTimeout(function(){ showWordPick(choices); }, 2600);
    }, 4000);
  }

  function pickWords(n) {
    var s=WORDS.slice().sort(function(){return Math.random()-.5;}); return s.slice(0,n);
  }

  function showWordPick(words) {
    if(!wordPickOverlay||!wordPickOptions) return;
    wordPickOptions.innerHTML='';
    words.forEach(function(word){
      var btn=document.createElement('button'); btn.className='word-pick-btn'; btn.textContent=word;
      btn.addEventListener('click', async function(){
        if(wordPickOverlay) wordPickOverlay.style.display='none';
        var cat=getCategory(word);
        var blanks=Array(word.length+1).join('_ ').trim();
        await TW.db.ref('rooms/'+roomCode+'/game').update({
          currentWord:word, wordLength:word.length, wordCategory:cat,
          wordChoices:null, turnStartedAt:firebase.database.ServerValue.TIMESTAMP
        });
        clearCanvas();
        await TW.db.ref('rooms/'+roomCode+'/game/strokes').remove();
      });
      wordPickOptions.appendChild(btn);
    });
    wordPickOverlay.style.display='flex';
  }

  function getCategory(word) {
    var cats={animals:WORDS.slice(0,10),food:WORDS.slice(10,20),sports:WORDS.slice(20,30),tech:WORDS.slice(30,40),movies:WORDS.slice(40,50),random:WORDS.slice(50)};
    for(var cat in cats){ if(cats[cat].indexOf(word)!==-1) return cat; }
    return 'random';
  }

  function showRoundAnnounce(round, name) {
    if(!roundAnnounce) return;
    if(raRound)  raRound.textContent='ROUND '+round;
    if(raDrawer) raDrawer.textContent=name+' is drawing!';
    roundAnnounce.style.display='flex';
    setTimeout(function(){ roundAnnounce.style.display='none'; }, 2500);
  }

  function showRoundOver(word, sc, guesses) {
    if(!roundOver||!roWord) return;
    roWord.textContent=word?word.toUpperCase():'???';
    if(roScores){
      var sorted=Object.keys(sc).map(function(uid){return{uid:uid,pts:sc[uid],p:roomPlayers[uid]};}).sort(function(a,b){return b.pts-a.pts;});
      var medals=['🥇','🥈','🥉'];
      roScores.innerHTML=sorted.map(function(e,i){
        var gained=guesses[e.uid]?guesses[e.uid].pts:0;
        return '<div class="ro-row"><span class="ro-rank">'+(medals[i]||'#'+(i+1))+'</span><div class="ro-avatar" style="background:'+(e.p?e.p.color:'#888')+'">'+(e.p?(e.p.avatar||e.p.name.slice(0,2).toUpperCase()):'?')+'</div><span class="ro-name">'+esc(e.p?e.p.name:'?')+'</span><span class="ro-pts">'+e.pts+' pts</span><span class="ro-gained">+'+gained+'</span></div>';
      }).join('');
    }
    roundOver.style.display='flex';
  }

  function showGameOver(room) {
    clearInterval(timerInterval);
    if(!gameoverScreen) return;
    var sc=(room.game&&room.game.scores)?room.game.scores:{};
    var sorted=Object.keys(sc).map(function(uid){return{uid:uid,pts:sc[uid],p:roomPlayers[uid]};}).sort(function(a,b){return b.pts-a.pts;});
    var winner=sorted[0]; var isWin=winner&&winner.uid===player.uid;
    if(goWinnerText) goWinnerText.innerHTML=isWin?'🎉 You win! Amazing artist!':'<strong>'+esc(winner&&winner.p?winner.p.name:'?')+'</strong> wins!';
    if(goScores){
      var medals=['🥇','🥈','🥉'];
      goScores.innerHTML=sorted.map(function(e,i){
        return '<div class="go-row '+(i===0?'winner':'')+'"><span class="go-rank">'+(medals[i]||'#'+(i+1))+'</span><div class="go-avatar" style="background:'+(e.p?e.p.color:'#888')+'">'+(e.p?(e.p.avatar||e.p.name.slice(0,2).toUpperCase()):'?')+'</div><span class="go-name">'+esc(e.p?e.p.name:'?')+'</span><span class="go-pts">'+e.pts+' pts</span></div>';
      }).join('');
    }
    setTimeout(function(){ gameoverScreen.style.display='flex'; }, 800);
    TW.db.ref('leaderboard/'+player.uid+'/stats').get().then(function(snap){
      var p=snap.exists()?snap.val():{};
      TW.db.ref('leaderboard/'+player.uid+'/stats').update({gamesPlayed:(p.gamesPlayed||0)+1,wins:(p.wins||0)+(isWin?1:0),losses:(p.losses||0)+(isWin?0:1)});
    });
  }

  function renderScores() {
    if(!scoreList||!gameData) return;
    var sc=gameData.scores||{};
    var ps=Object.values(roomPlayers).sort(function(a,b){return(sc[b.uid]||0)-(sc[a.uid]||0);});
    scoreList.innerHTML='';
    ps.forEach(function(p){
      var drawing=gameData.drawerUid===p.uid, guessed=guessedSet.has(p.uid);
      var d=document.createElement('div');
      d.className='score-row'+(drawing?' is-drawing':'')+(guessed?' guessed-it':'');
      d.innerHTML='<div class="score-avatar" style="background:'+p.color+'">'+(p.avatar||p.name.slice(0,2).toUpperCase())+'</div><div class="score-info"><div class="score-name">'+esc(p.name)+'</div><div class="score-pts">'+(sc[p.uid]||0)+' pts</div></div><span class="score-icon">'+(drawing?'🎨':guessed?'✓':'')+'</span>';
      scoreList.appendChild(d);
    });
  }

  function renderChat(msgs) {
    if(!chatMessages) return;
    var atBot=chatMessages.scrollHeight-chatMessages.clientHeight<=chatMessages.scrollTop+60;
    chatMessages.innerHTML='';
    msgs.forEach(function(msg){
      var div=document.createElement('div');
      var self=msg.uid===player.uid;
      var sys=msg.uid==='system'||msg.type==='system';
      if(msg.type==='correct'){ div.className='cmsg cmsg--correct'; div.textContent=msg.text; }
      else if(msg.type==='close'){ div.className='cmsg cmsg--close'; div.textContent=msg.text; }
      else if(msg.type==='sticker'){ div.className='cmsg cmsg--sticker'; div.textContent=msg.text; }
      else if(sys){ div.className='cmsg cmsg--system'; div.textContent='— '+msg.text+' —'; }
      else{
        div.className='cmsg'+(self?' cmsg--self':'');
        div.innerHTML='<div class="cavatar" style="background:'+msg.color+'">'+(msg.avatar||msg.name.slice(0,2).toUpperCase())+'</div><div class="cbubble">'+(!self?'<div class="cname" style="color:'+msg.color+'">'+esc(msg.name)+'</div>':'')+'<div class="ctext">'+esc(msg.text)+'</div></div>';
      }
      chatMessages.appendChild(div);
    });
    if(atBot) chatMessages.scrollTop=chatMessages.scrollHeight;
  }

  // Init game (host sets up first round)
  TW.db.ref('rooms/'+roomCode+'/game').get().then(async function(snap){
    var ex=snap.exists()?snap.val():null;
    if(ex&&ex.drawerUid) return;
    if(!isHostPlayer()) return;
    var ps=Object.values(roomPlayers); if(ps.length<2) return;
    var choices=pickWords(3);
    await TW.db.ref('rooms/'+roomCode+'/game').set({drawerUid:ps[0].uid,currentWord:null,wordLength:null,wordCategory:null,round:1,scores:{},wordChoices:choices,turnStartedAt:firebase.database.ServerValue.TIMESTAMP});
    showRoundAnnounce(1, ps[0].name);
    if(ps[0].uid===player.uid) setTimeout(function(){ showWordPick(choices); }, 2600);
  });

  if(btnQuit) btnQuit.addEventListener('click', function(){ if(confirm('Quit?')) window.location.href='index.html'; });
  if(btnHome) btnHome.addEventListener('click', function(){ window.location.href='index.html'; });
  if(btnPlayAgain) btnPlayAgain.addEventListener('click', function(){ window.location.href='index.html'; });

  function esc(s){ return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
}