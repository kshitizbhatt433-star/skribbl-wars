// Animated drawing preview — auto-draws funny words on hero canvas
(function () {
  const canvas  = document.getElementById('preview-canvas');
  if (!canvas) return;
  const ctx     = canvas.getContext('2d');
  const cycleEl = document.getElementById('cycle-word');

  const WORDS = [
    { word: '🍕 Pizza',      draw: drawPizza },
    { word: '🐘 Elephant',   draw: drawElephant },
    { word: '🏠 House',      draw: drawHouse },
    { word: '🌈 Rainbow',    draw: drawRainbow },
    { word: '🚀 Rocket',     draw: drawRocket },
    { word: '🎃 Pumpkin',    draw: drawPumpkin },
    { word: '🐱 Cat',        draw: drawCat },
    { word: '⭐ Star',        draw: drawStar },
  ];

  let currentIdx  = 0;
  let strokes     = [];
  let strokeIdx   = 0;
  let drawInterval = null;

  function clearCanvas() {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function startDrawing(wordObj) {
    clearCanvas();
    if (cycleEl) {
      cycleEl.style.opacity = '0';
      setTimeout(() => {
        cycleEl.textContent = wordObj.word;
        cycleEl.style.opacity = '1';
      }, 300);
    }
    strokes   = wordObj.draw();
    strokeIdx = 0;
    clearInterval(drawInterval);
    drawInterval = setInterval(drawNextStroke, 18);
  }

  function drawNextStroke() {
    if (strokeIdx >= strokes.length) {
      clearInterval(drawInterval);
      setTimeout(() => {
        currentIdx = (currentIdx + 1) % WORDS.length;
        startDrawing(WORDS[currentIdx]);
      }, 2500);
      return;
    }
    const s = strokes[strokeIdx++];
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.strokeStyle = s.color || '#333';
    ctx.lineWidth   = s.size  || 4;
    ctx.lineCap     = 'round';
    ctx.lineJoin    = 'round';
    ctx.stroke();
  }

  // ── Shape generators (return array of stroke segments) ──
  function lineStrokes(points, color, size) {
    const segs = [];
    for (let i = 1; i < points.length; i++) {
      segs.push({ x1: points[i-1][0], y1: points[i-1][1], x2: points[i][0], y2: points[i][1], color, size });
    }
    return segs;
  }

  function circleStrokes(cx, cy, r, color, size, steps = 40) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return lineStrokes(pts, color, size);
  }

  function drawPizza() {
    const s = [];
    // Circle crust
    s.push(...circleStrokes(250, 180, 130, '#c8732a', 6));
    // Triangle slice lines
    s.push(...lineStrokes([[250,180],[250,50]], '#c8732a', 4));
    s.push(...lineStrokes([[250,180],[363,245]], '#c8732a', 4));
    s.push(...lineStrokes([[250,180],[137,245]], '#c8732a', 4));
    // Cheese fill (big arc)
    s.push(...circleStrokes(250, 180, 110, '#f5c842', 5));
    // Pepperoni circles
    s.push(...circleStrokes(210, 150, 18, '#c0392b', 4));
    s.push(...circleStrokes(290, 160, 18, '#c0392b', 4));
    s.push(...circleStrokes(250, 210, 18, '#c0392b', 4));
    s.push(...circleStrokes(230, 240, 14, '#c0392b', 3));
    return s;
  }

  function drawElephant() {
    const s = [];
    // Body
    s.push(...circleStrokes(270, 210, 90, '#888', 7));
    // Head
    s.push(...circleStrokes(160, 160, 60, '#888', 7));
    // Trunk
    s.push(...lineStrokes([[120,185],[90,230],[100,270],[130,280]], '#888', 7));
    // Eye
    s.push(...circleStrokes(148, 145, 8, '#333', 4));
    // Ear
    s.push(...circleStrokes(190, 145, 35, '#aaa', 5));
    // Legs
    [[210,280],[250,290],[310,285],[340,275]].forEach(([x,y]) => {
      s.push(...lineStrokes([[x,270],[x,330]], '#888', 8));
    });
    // Tail
    s.push(...lineStrokes([[355,210],[380,195],[390,215]], '#888', 4));
    return s;
  }

  function drawHouse() {
    const s = [];
    // Walls
    s.push(...lineStrokes([[120,340],[120,200],[380,200],[380,340],[120,340]], '#555', 5));
    // Roof
    s.push(...lineStrokes([[100,210],[250,80],[400,210]], '#c0392b', 6));
    // Door
    s.push(...lineStrokes([[215,340],[215,270],[285,270],[285,340]], '#8B4513', 5));
    // Windows
    s.push(...lineStrokes([[140,230],[180,230],[180,265],[140,265],[140,230]], '#3498db', 4));
    s.push(...lineStrokes([[315,230],[355,230],[355,265],[315,265],[315,230]], '#3498db', 4));
    // Door knob
    s.push(...circleStrokes(278, 305, 5, '#f5c842', 3));
    // Chimney
    s.push(...lineStrokes([[300,100],[300,145],[330,145],[330,120]], '#777', 5));
    return s;
  }

  function drawRainbow() {
    const colors = ['#ef4444','#f97316','#fbbf24','#10b981','#3b82f6','#8b5cf6'];
    const s = [];
    colors.forEach((color, i) => {
      const r = 180 - i * 22;
      const pts = [];
      for (let a = Math.PI; a >= 0; a -= 0.05) {
        pts.push([250 + Math.cos(a) * r, 300 + Math.sin(a) * r]);
      }
      s.push(...lineStrokes(pts, color, 10));
    });
    // Clouds
    [[110,295],[390,295]].forEach(([cx,cy]) => {
      s.push(...circleStrokes(cx, cy, 28, '#fff', 5));
      s.push(...circleStrokes(cx+25, cy-10, 22, '#fff', 5));
      s.push(...circleStrokes(cx-20, cy-8, 20, '#fff', 5));
    });
    return s;
  }

  function drawRocket() {
    const s = [];
    // Body
    s.push(...lineStrokes([[250,80],[210,240],[290,240],[250,80]], '#888', 6));
    // Fins
    s.push(...lineStrokes([[210,220],[170,270],[210,250]], '#c0392b', 5));
    s.push(...lineStrokes([[290,220],[330,270],[290,250]], '#c0392b', 5));
    // Window
    s.push(...circleStrokes(250, 165, 28, '#3498db', 5));
    s.push(...circleStrokes(250, 165, 18, '#74b9ff', 4));
    // Flame
    s.push(...lineStrokes([[230,245],[215,290],[250,270],[285,290],[270,245]], '#f97316', 5));
    s.push(...lineStrokes([[240,250],[235,285],[250,268],[265,285],[260,250]], '#fbbf24', 4));
    // Stars
    [[80,90],[420,120],[60,200],[430,210],[100,310]].forEach(([x,y]) => {
      s.push(...circleStrokes(x, y, 4, '#fbbf24', 2));
    });
    return s;
  }

  function drawPumpkin() {
    const s = [];
    // Main body (multiple circles for bumpy look)
    s.push(...circleStrokes(250, 210, 85, '#f97316', 6));
    s.push(...circleStrokes(200, 205, 60, '#f97316', 5));
    s.push(...circleStrokes(300, 205, 60, '#f97316', 5));
    // Stem
    s.push(...lineStrokes([[250,125],[250,95],[265,80]], '#10b981', 5));
    // Eyes
    // triangle eyes
    s.push(...lineStrokes([[210,190],[225,175],[240,190],[210,190]], '#1a1a1a', 4));
    s.push(...lineStrokes([[260,190],[275,175],[290,190],[260,190]], '#1a1a1a', 4));
    // Smile (jagged)
    s.push(...lineStrokes([[195,235],[215,250],[230,235],[250,250],[270,235],[285,250],[305,235]], '#1a1a1a', 4));
    return s;
  }

  function drawCat() {
    const s = [];
    // Head
    s.push(...circleStrokes(250, 185, 90, '#f4a261', 6));
    // Ears
    s.push(...lineStrokes([[185,120],[170,75],[215,110]], '#f4a261', 6));
    s.push(...lineStrokes([[315,120],[330,75],[285,110]], '#f4a261', 6));
    // Inner ears
    s.push(...lineStrokes([[192,115],[182,85],[212,108]], '#ec4899', 4));
    s.push(...lineStrokes([[308,115],[318,85],[288,108]], '#ec4899', 4));
    // Eyes
    s.push(...circleStrokes(218, 175, 18, '#222', 5));
    s.push(...circleStrokes(282, 175, 18, '#222', 5));
    s.push(...circleStrokes(218, 175, 8, '#10b981', 3));
    s.push(...circleStrokes(282, 175, 8, '#10b981', 3));
    // Nose
    s.push(...lineStrokes([[242,205],[250,215],[258,205],[242,205]], '#ec4899', 4));
    // Whiskers
    s.push(...lineStrokes([[175,205],[230,210]], '#888', 2));
    s.push(...lineStrokes([[175,220],[230,220]], '#888', 2));
    s.push(...lineStrokes([[325,205],[270,210]], '#888', 2));
    s.push(...lineStrokes([[325,220],[270,220]], '#888', 2));
    // Mouth
    s.push(...lineStrokes([[250,215],[235,230]], '#888', 3));
    s.push(...lineStrokes([[250,215],[265,230]], '#888', 3));
    // Body
    s.push(...circleStrokes(250, 310, 65, '#f4a261', 6));
    return s;
  }

  function drawStar() {
    const s = [];
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 130 : 55;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      pts.push([250 + Math.cos(a) * r, 185 + Math.sin(a) * r]);
    }
    pts.push(pts[0]);
    s.push(...lineStrokes(pts, '#fbbf24', 6));
    // Fill lines
    for (let i = 0; i < 5; i++) {
      s.push(...lineStrokes([pts[i*2], [250,185]], '#fbbf24', 4));
    }
    // Sparkles
    [[100,90],[400,100],[80,280],[420,270],[250,50]].forEach(([x,y]) => {
      s.push(...lineStrokes([[x-10,y],[x+10,y]], '#fbbf24', 3));
      s.push(...lineStrokes([[x,y-10],[x,y+10]], '#fbbf24', 3));
    });
    return s;
  }

  // Start
  clearCanvas();
  startDrawing(WORDS[0]);

  // Emoji rain
  const RAIN_EMOJIS = ['😂','🔥','🎨','✏️','💡','🏆','😮','👀','🎉','💯'];
  const rainContainer = document.getElementById('emoji-rain');
  if (rainContainer) {
    setInterval(() => {
      if (Math.random() > 0.4) return;
      const span = document.createElement('span');
      span.textContent = RAIN_EMOJIS[Math.floor(Math.random() * RAIN_EMOJIS.length)];
      span.style.cssText = `
        position:absolute; font-size:${1.2 + Math.random() * 1.5}rem;
        left:${Math.random() * 100}%; bottom:-40px;
        animation: float-emoji ${4 + Math.random() * 4}s ease-in forwards;
        opacity:0.6; pointer-events:none;
      `;
      rainContainer.appendChild(span);
      setTimeout(() => span.remove(), 8000);
    }, 600);
  }

})();