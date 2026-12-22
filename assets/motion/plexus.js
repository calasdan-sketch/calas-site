/* Calas motion · plexus (Dev Tools pages, 2026-12-22)
   A neural mesh behind the tool catalog: points drift and link to their near neighbours, and every so often a
   signal fires along a link and hops on through a few more neurons, which flare as it passes (one in five gold).
   One fixed canvas under the page content. It rests while the hero fills the screen (the hero has its own
   scene) and while the tab is hidden, and draws one still frame for reduced motion. */
(() => {
  'use strict';
  const body = document.body;
  if (!body || !body.classList.contains('cm-dev')) return;
  const c = document.createElement('canvas');
  const ctx = c.getContext && c.getContext('2d');
  if (!ctx) return;
  c.className = 'cm-plexus';
  c.setAttribute('aria-hidden', 'true');
  body.insertBefore(c, body.firstChild);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LINK = 150, L2 = LINK * LINK;
  let W = 0, H = 0, nodes = [], sig = [], raf = 0, last = 0, away = false;

  function seed() {
    const n = Math.round(Math.min(90, Math.max(26, (W * H) / 16000)));
    nodes = [];
    for (let i = 0; i < n; i++) {
      nodes.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 0.22, vy: (Math.random() - 0.5) * 0.22,
        r: 0.9 + Math.random() * 1.4, gold: Math.random() < 0.07, f: 0 });
    }
    sig = [];
  }
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const de = document.documentElement;                  /* the layout viewport, without scrollbars: lines stay sharp */
    const reseed = !nodes.length || de.clientWidth !== W;  /* a phone's toolbar changing the height keeps the mesh */
    W = de.clientWidth; H = de.clientHeight;
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reseed) seed();
    draw();
  }
  function near(i, not) {
    const a = nodes[i], out = [];
    for (let j = 0; j < nodes.length; j++) {
      if (j === i || j === not) continue;
      const dx = a.x - nodes[j].x, dy = a.y - nodes[j].y;
      if (dx * dx + dy * dy < L2 * 0.8) out.push(j);
    }
    return out;
  }
  function fire() {
    const i = (Math.random() * nodes.length) | 0, nb = near(i, -1);
    if (nb.length) sig.push({ a: i, b: nb[(Math.random() * nb.length) | 0], t: 0, hops: 2 + ((Math.random() * 4) | 0), gold: Math.random() < 0.2 });
  }
  function step(dt) {
    for (const n of nodes) {
      n.x += n.vx * dt; n.y += n.vy * dt;
      if (n.x < -20) n.x = W + 20; else if (n.x > W + 20) n.x = -20;
      if (n.y < -20) n.y = H + 20; else if (n.y > H + 20) n.y = -20;
      n.f = Math.max(0, n.f - 0.025 * dt);
    }
    for (let s = sig.length - 1; s >= 0; s--) {
      const g = sig[s];
      g.t += 0.035 * dt;
      const a = nodes[g.a], b = nodes[g.b], dx = b.x - a.x, dy = b.y - a.y;
      if (dx * dx + dy * dy > L2 * 1.1) { sig.splice(s, 1); continue; }
      if (g.t < 1) continue;
      b.f = 1;
      const nb = g.hops-- > 0 ? near(g.b, g.a) : [];
      if (nb.length) { g.a = g.b; g.b = nb[(Math.random() * nb.length) | 0]; g.t = 0; } else sig.splice(s, 1);
    }
    if (sig.length < 6 && Math.random() < 0.04 * dt) fire();
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    /* links, in four strengths so each strength is one stroke */
    const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
        if (d2 > L2) continue;
        const k = Math.min(3, ((1 - Math.sqrt(d2) / LINK) * 4) | 0);
        paths[k].moveTo(a.x, a.y); paths[k].lineTo(b.x, b.y);
      }
    }
    ctx.lineWidth = 1;
    for (let k = 0; k < 4; k++) { ctx.strokeStyle = `rgba(124,196,234,${(0.035 + k * 0.035).toFixed(3)})`; ctx.stroke(paths[k]); }
    /* signals with a short trail */
    for (const g of sig) {
      const a = nodes[g.a], b = nodes[g.b];
      const x = a.x + (b.x - a.x) * g.t, y = a.y + (b.y - a.y) * g.t;
      const t0 = Math.max(0, g.t - 0.4), tx = a.x + (b.x - a.x) * t0, ty = a.y + (b.y - a.y) * t0;
      const grad = ctx.createLinearGradient(tx, ty, x, y);
      grad.addColorStop(0, 'rgba(124,196,234,0)');
      grad.addColorStop(1, g.gold ? 'rgba(240,193,113,.8)' : 'rgba(190,228,248,.85)');
      ctx.strokeStyle = grad; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = g.gold ? '#F0C171' : '#D6EEFA';
      ctx.beginPath(); ctx.arc(x, y, 1.9, 0, 6.2832); ctx.fill();
    }
    /* neurons */
    for (const n of nodes) {
      if (n.f > 0.02) {
        ctx.fillStyle = `rgba(124,196,234,${(n.f * 0.16).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(n.x, n.y, n.r * 5, 0, 6.2832); ctx.fill();
      }
      ctx.fillStyle = n.gold ? `rgba(240,193,113,${(0.5 + n.f * 0.45).toFixed(3)})` : `rgba(124,196,234,${(0.42 + n.f * 0.5).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r + n.f * 1.6, 0, 6.2832); ctx.fill();
    }
  }
  function tick(t) {
    raf = 0;
    if (document.hidden || away || window.CM_MOTION_OFF) return;
    const dt = last ? Math.min(3, (t - last) / 16.67) : 1;
    last = t;
    step(dt);
    draw();
    raf = requestAnimationFrame(tick);
  }
  function play() { if (reduce || raf || document.hidden || away || window.CM_MOTION_OFF) return; last = 0; raf = requestAnimationFrame(tick); }

  resize();
  if (reduce) { addEventListener('resize', () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 200); }); return; }
  const main = document.querySelector('main');
  if (main && 'IntersectionObserver' in window) {
    new IntersectionObserver((es) => { away = !es[es.length - 1].isIntersecting; if (!away) play(); }).observe(main);
  }
  document.addEventListener('cm:motion', () => play());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) play(); });
  addEventListener('resize', () => { clearTimeout(resize.t); resize.t = setTimeout(() => { resize(); play(); }, 200); });
  addEventListener('pageshow', () => play());
  play();
})();
