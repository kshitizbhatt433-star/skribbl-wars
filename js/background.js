// Animated background: drifting grid + occasional radar pulse
(function () {
  const canvas = document.getElementById('bg-canvas');
  const ctx = canvas.getContext('2d');

  let W, H, particles = [], pulses = [];
  const GRID = 60;

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  // Floating particles
  function spawnParticle() {
    return {
      x: Math.random() * W,
      y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      size: Math.random() * 1.5 + 0.5,
      opacity: Math.random() * 0.4 + 0.1,
      color: Math.random() > 0.6 ? '#e63946' : '#2ec4b6',
    };
  }

  // Radar pulse
  function spawnPulse() {
    pulses.push({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 0,
      maxR: Math.random() * 200 + 100,
      opacity: 0.5,
      color: Math.random() > 0.5 ? '#e63946' : '#2ec4b6',
    });
  }

  // Init
  resize();
  for (let i = 0; i < 60; i++) particles.push(spawnParticle());
  spawnPulse();
  setInterval(spawnPulse, 3000);

  function draw(ts) {
    ctx.clearRect(0, 0, W, H);

    // ── Grid lines ──
    ctx.strokeStyle = 'rgba(30, 30, 46, 0.8)';
    ctx.lineWidth = 0.5;

    for (let x = 0; x < W; x += GRID) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += GRID) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // ── Grid intersection dots ──
    ctx.fillStyle = 'rgba(46, 196, 182, 0.15)';
    for (let x = 0; x < W; x += GRID) {
      for (let y = 0; y < H; y += GRID) {
        ctx.beginPath();
        ctx.arc(x, y, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // ── Radar pulses ──
    pulses = pulses.filter(p => p.opacity > 0.01);
    for (const p of pulses) {
      p.r += 1.5;
      p.opacity *= 0.985;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.strokeStyle = p.color.replace(')', `, ${p.opacity})`).replace('rgb', 'rgba');

      // parse hex to rgba
      const hex = p.color;
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      ctx.strokeStyle = `rgba(${r},${g},${b},${p.opacity})`;
      ctx.lineWidth = 1;
      ctx.stroke();

      if (p.r >= p.maxR) p.opacity = 0;
    }

    // ── Particles ──
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0) p.x = W;
      if (p.x > W) p.x = 0;
      if (p.y < 0) p.y = H;
      if (p.y > H) p.y = 0;

      const hex = p.color;
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${r},${g},${b},${p.opacity})`;
      ctx.fill();
    }

    requestAnimationFrame(draw);
  }

  window.addEventListener('resize', resize);
  requestAnimationFrame(draw);
})();