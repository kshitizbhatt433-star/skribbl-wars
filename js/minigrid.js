// Animated mini grid preview in hero background
(function () {
  const container = document.getElementById('mini-grid');
  if (!container) return;

  const COLS = 12;
  const ROWS = 10;
  const TOTAL = COLS * ROWS;

  const COLORS = [
    '#e63946', '#2ec4b6', '#f4a261',
    '#57cc99', '#a78bfa', '#fb7185',
    '#fbbf24', '#60a5fa',
  ];

  // Build cells
  const cells = [];
  for (let i = 0; i < TOTAL; i++) {
    const el = document.createElement('div');
    el.className = 'mini-grid__cell';
    el.style.background = '#0f0f18';
    el.style.border = '1px solid #1e1e2e';
    el.style.animationDelay = `${Math.random() * 3}s`;
    el.style.animationDuration = `${2 + Math.random() * 2}s`;
    container.appendChild(el);
    cells.push({ el, owner: null, locked: false });
  }

  // Simulate a fake game running in the background
  function randomColor() {
    return COLORS[Math.floor(Math.random() * COLORS.length)];
  }

  // Seed initial territories
  function seedTerritories() {
    const numPlayers = 4 + Math.floor(Math.random() * 3);
    for (let p = 0; p < numPlayers; p++) {
      const idx = Math.floor(Math.random() * TOTAL);
      const color = COLORS[p];
      cells[idx].owner = color;
      cells[idx].el.style.background = color;
      cells[idx].el.style.opacity = '0.7';
    }
  }

  // Expand territories slowly
  function expandStep() {
    const owned = cells.filter(c => c.owner);
    if (owned.length === 0) return;

    // pick random owned cell
    const src = owned[Math.floor(Math.random() * owned.length)];
    const srcIdx = cells.indexOf(src);
    const col = srcIdx % COLS;
    const row = Math.floor(srcIdx / COLS);

    // get neighbors
    const neighbors = [];
    if (col > 0)         neighbors.push(srcIdx - 1);
    if (col < COLS - 1)  neighbors.push(srcIdx + 1);
    if (row > 0)         neighbors.push(srcIdx - COLS);
    if (row < ROWS - 1)  neighbors.push(srcIdx + COLS);

    const unowned = neighbors.filter(n => !cells[n].owner);
    if (unowned.length === 0) return;

    const target = unowned[Math.floor(Math.random() * unowned.length)];
    cells[target].owner = src.owner;
    cells[target].el.style.transition = 'background 0.6s ease, opacity 0.6s ease';
    cells[target].el.style.background = src.owner;
    cells[target].el.style.opacity = (0.5 + Math.random() * 0.35).toString();
  }

  // Occasionally add a "bomb" that resets a zone
  function bombStep() {
    const idx = Math.floor(Math.random() * TOTAL);
    const col = idx % COLS;
    const row = Math.floor(idx / COLS);

    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const r = row + dr;
        const c = col + dc;
        if (r < 0 || r >= ROWS || c < 0 || c >= COLS) continue;
        const ti = r * COLS + c;
        cells[ti].owner = null;
        cells[ti].el.style.transition = 'background 0.3s ease';
        cells[ti].el.style.background = '#0f0f18';
        cells[ti].el.style.opacity = '1';
      }
    }
  }

  seedTerritories();
  setInterval(expandStep, 180);
  setInterval(bombStep, 4000);
})();