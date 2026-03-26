// Rainbow cursor trail
(function () {
  const canvas = document.getElementById('cursor-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let W, H;
  const dots = [];
  const COLORS = ['#ec4899','#a855f7','#06b6d4','#10b981','#fbbf24','#f97316','#ef4444','#3b82f6'];
  let colorIdx = 0;
  let mx = -999, my = -999;

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  document.addEventListener('mousemove', e => {
    mx = e.clientX; my = e.clientY;
    dots.push({
      x: mx, y: my,
      r: 6 + Math.random() * 6,
      color: COLORS[colorIdx++ % COLORS.length],
      life: 1,
      vx: (Math.random() - 0.5) * 2,
      vy: (Math.random() - 0.5) * 2 - 1,
    });
    if (dots.length > 60) dots.shift();
  });

  function draw() {
    ctx.clearRect(0, 0, W, H);
    for (let i = dots.length - 1; i >= 0; i--) {
      const d = dots[i];
      d.life -= 0.035;
      d.x += d.vx;
      d.y += d.vy;
      d.r  *= 0.97;
      if (d.life <= 0) { dots.splice(i, 1); continue; }
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fillStyle = d.color;
      ctx.globalAlpha = d.life * 0.5;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(draw);
  }
  draw();
})();