/* Calas motion layer (2026-12-21): the shared behaviour of calasautomations.com pages.
   - Smooth scroll (Lenis) driven by the GSAP ticker; anchors stop below the header.
   - The header: night over dark sections (and always in the dark colour scheme), frosted once you scroll,
     tucked away on the way down.
   - The hero: a WebGL scene behind the words (stage.js + one scene, or the paperwork of papers.js), an
     entrance that brings the headline in line by line, and a gentle hand-off as you scroll on.
   - Below the hero: headings rise line by line, cards and steps fade up as they arrive.
   Without GSAP, with reduced motion, without WebGL, or if anything here throws, the page simply shows its
   original content: every hidden state is cleared again. */
(() => {
  'use strict';
  const body = document.body, root = document.documentElement;
  if (!body || !body.classList.contains('cm')) return;
  const G = window.gsap, ST = window.ScrollTrigger, Split = window.SplitText;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const mobileQ = matchMedia('(max-width: 760px)');
  const darkQ = matchMedia('(prefers-color-scheme: dark)');
  const quiet = body.hasAttribute('data-cm-quiet');
  const hdr = document.getElementById('hdr');
  const hero = document.querySelector('.cm-hero');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let ok = !!(G && ST) && !reduce;
  /* if the scripts arrive late (slow network), the CSS fallback has already shown the hero: don't hide it again */
  const late = (performance.now ? performance.now() : 0) > 1100;
  const revealed = [];                        /* elements this file hid, so a failure can show them again */

  function showAll() {
    document.querySelectorAll('[data-cm-in]').forEach((e) => { e.style.opacity = ''; });
    if (hero) hero.classList.remove('cm-intro');
    if (G) {
      try {
        if (hero) G.set(hero.querySelectorAll('[data-cm-in], [data-cm-in] *'), { clearProps: 'opacity,transform,visibility' });
        if (revealed.length) G.set(revealed, { clearProps: 'opacity,transform' });
        document.querySelectorAll('.cm-line').forEach((l) => { l.style.transform = ''; });
      } catch (e) { /* nothing more to do */ }
    }
    document.querySelectorAll('.cm-type-wait').forEach((e) => e.classList.remove('cm-type-wait'));
  }
  function bail(e) {
    if (e) console.warn('[cm]', e);
    ok = false;
    showAll();
    try { if (ST) ST.getAll().forEach((t) => t.kill()); } catch (x) { /* ignore */ }
  }

  try {
    if (ok) G.registerPlugin(ST, ...(Split ? [Split] : []));

    /* ---------- header: mark the current page on headers that were added without it ---------- */
    if (hdr && !hdr.querySelector('[aria-current]')) {
      const here = location.pathname.replace(/index\.html$/, '');
      hdr.querySelectorAll('nav.site-nav > a[href^="/"]').forEach((a) => {
        const h = a.getAttribute('href');
        if (h !== '/' && here.indexOf(h) === 0) { a.classList.add('on'); a.setAttribute('aria-current', 'page'); }
      });
    }
  } catch (e) { bail(e); }

  /* ---------- smooth scroll ---------- */
  let lenis = null;
  if (ok && window.Lenis) {
    try {
      lenis = new window.Lenis({ lerp: 0.09, anchors: true, allowNestedScroll: true, prevent: (n) => !!(n.closest && n.closest('.cc-win, [data-lenis-prevent]')) });
      lenis.on('scroll', ST.update);
      G.ticker.add((t) => lenis.raf(t * 1000));
      G.ticker.lagSmoothing(0);
    } catch (e) { lenis = null; }
  }

  /* ---------- header tone: which kind of section sits under it ---------- */
  let blocks = [];
  const darkScheme = () => root.getAttribute('data-theme') === 'dark' || (root.getAttribute('data-theme') !== 'light' && darkQ.matches);
  function lum(rgb) { const m = rgb.match(/[\d.]+/g); if (!m) return null; const a = m[3] === undefined ? 1 : +m[3]; return { a, l: (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 }; }
  function mapBlocks() {
    if (!hdr) return;
    const list = [], seen = new Set(), y0 = window.scrollY;
    document.querySelectorAll('.cm-hero, body > *:not(#hdr):not(script):not(style), main > *, main > * > section, body > div > section, section, footer, .cfoot, [data-tone]').forEach((el) => {
      if (seen.has(el) || el === hdr || hdr.contains(el)) return; seen.add(el);
      const r = el.getBoundingClientRect();
      if (r.height < 24 || r.width < innerWidth * 0.5) return;
      let dark = null;
      const tone = el.getAttribute('data-tone');
      if (tone) dark = tone === 'dark';
      else if (el.classList.contains('cm-hero')) dark = true;
      else { const c = lum(getComputedStyle(el).backgroundColor); if (c && c.a > 0.5) dark = c.l < 0.4; }
      if (dark !== null) list.push({ top: r.top + y0, bottom: r.bottom + y0, dark, h: r.height });
    });
    list.sort((a, b) => a.h - b.h);
    blocks = list;
  }
  let lastY = window.scrollY, run = 0;
  function headerTone() {
    if (!hdr) return;
    const y = window.scrollY, h = hdr.offsetHeight, probe = y + h + 2;
    let dark = darkScheme();
    /* the smallest section under the header, or one starting just below it (a thin gap is not a section) */
    if (!dark) for (const b of blocks) { if ((probe >= b.top && probe < b.bottom) || (b.top >= probe && b.top - probe < 48)) { dark = b.dark; break; } }
    hdr.classList.toggle('is-dark', dark);
    hdr.classList.toggle('is-scrolled', y > 8);
    const d = y - lastY; lastY = y;
    if (reduce || hdr.classList.contains('nav-open') || hdr.contains(document.activeElement)) { hdr.classList.remove('is-hidden'); run = 0; return; }
    if (d > 0) { run = run > 0 ? run + d : d; if (run > 90 && y > h * 3) hdr.classList.add('is-hidden'); }
    else if (d < 0) { run = run < 0 ? run + d : d; if (run < -30 || y < h * 2) hdr.classList.remove('is-hidden'); }
  }
  if (hdr) {
    let wasOpen = hdr.classList.contains('nav-open');
    new MutationObserver(() => {
      const open = hdr.classList.contains('nav-open');
      if (open === wasOpen) return; wasOpen = open;
      if (lenis) open ? lenis.stop() : lenis.start();
      if (open) hdr.classList.remove('is-hidden');
    }).observe(hdr, { attributes: true, attributeFilter: ['class'] });
    if (darkQ.addEventListener) darkQ.addEventListener('change', () => headerTone());
  }

  /* ---------- the hero scene ---------- */
  const textBlocks = hero ? Array.from(hero.querySelectorAll('h1, p, .ctas, .hero-actions, .btns, .eyebrow, .of-lockup, .demo-wrap, .stats, .pill, .hero-signin'))
    .filter((e) => !e.closest('[data-cm-focus], .hero-vis')) : [];
  function textBox() {
    /* the words' real extent: the line boxes of every piece of text in the hero copy (rows and flex boxes are
       often full width even when their content is short), in viewport pixels */
    let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
    const rg = document.createRange();
    textBlocks.forEach((el) => {
      if (!el.offsetParent) return;
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (!/\S/.test(n.nodeValue)) continue;
        rg.selectNodeContents(n);
        const x = rg.getBoundingClientRect();
        if (x.width < 1 || x.height < 1) continue;
        l = Math.min(l, x.left); t = Math.min(t, x.top); r = Math.max(r, x.right); b = Math.max(b, x.bottom);
      }
    });
    return r > l ? [l, t, r, b] : null;
  }
  let scene = null, kind = '', canvas = null, io = null, introDone = false;
  function stopScene() {
    if (io) { io.disconnect(); io = null; }
    if (scene) { try { if (scene.destroy) scene.destroy(); else scene.pause(); } catch (e) { /* ignore */ } }
    if (canvas) canvas.remove();
    scene = null; canvas = null;
    if (hero) hero.classList.remove('cm-live');
  }
  function stillHero() { if (hero) hero.classList.add('cm-still'); }
  function startScene() {
    const name = body.getAttribute('data-cm-scene');
    if (!hero || !name || name === 'none') return;
    if (body.classList.contains('cm-dev') && mobileQ.matches) { stillHero(); return; }
    hero.classList.remove('cm-still');
    canvas = document.createElement('canvas');
    canvas.className = 'cm-gl'; canvas.setAttribute('aria-hidden', 'true');
    hero.insertBefore(canvas, hero.firstChild);
    try {
      if (name === 'papers' || name === 'receipts') {
        kind = 'papers';
        scene = window.CalasPapers ? window.CalasPapers.start(canvas, { mobile: mobileQ.matches, still: reduce, kind: name === 'receipts' ? 'receipt' : 'sheet' }) : null;
      } else {
        kind = 'stage';
        scene = window.CalasStage ? window.CalasStage.start({ canvas, scene: name, zone: hero, still: reduce, focusEl: hero.querySelector('[data-cm-focus]'), textBox, onFail: () => { stopScene(); stillHero(); } }) : null;
      }
    } catch (e) { console.warn('[cm] scene', e); scene = null; }
    if (!scene) { stopScene(); stillHero(); return; }
    /* a lost GPU context: fall back to the page's own hero picture */
    canvas.addEventListener('webglcontextlost', () => { hero.classList.remove('cm-live'); canvas.style.display = 'none'; });
    hero.classList.add('cm-live');
    if (kind === 'papers') {
      io = new IntersectionObserver((es) => { const on = es[es.length - 1].isIntersecting; scene.visible(on); if (on && !reduce) scene.play(); }, { rootMargin: '8% 0px' });
      io.observe(hero);
      if (reduce || introDone) scene.set({ intro: 1 });
    } else if (introDone) scene.intro();
  }
  if (fine && !reduce) addEventListener('pointermove', (e) => { if (scene) scene.pointer(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)); }, { passive: true });
  function driveScene() {
    if (!scene || !hero) return;
    const r = hero.getBoundingClientRect();
    const p = clamp(-r.top / Math.max(1, r.height), 0, 1);
    if (kind === 'papers') {
      const tb = textBox();
      const safe = tb ? [tb[0] - 24 - r.left, tb[1] - 24 - r.top, tb[2] + 24 - r.left, tb[3] + 24 - r.top] : null;
      scene.set({ order: 0, exit: p * 0.7, safe, safeK: mobileQ.matches ? 0.7 : 1 });
    } else if (!reduce) scene.set({ scroll: p });
  }
  /* phone and desktop layouts of a scene differ: start it again when the width crosses the line */
  if (mobileQ.addEventListener) mobileQ.addEventListener('change', () => { if (!scene && !(hero && hero.classList.contains('cm-still') && body.classList.contains('cm-dev'))) return; stopScene(); startScene(); driveScene(); });

  /* ---------- the hero's entrance ---------- */
  function heroIntro() {
    if (!hero) return null;
    const wraps = Array.from(hero.querySelectorAll('[data-cm-in]'));
    if (!ok || late || !wraps.length) { showAll(); return null; }
    hero.querySelectorAll('.rv').forEach((e) => e.classList.remove('rv'));
    const items = [];
    let h1 = null;
    wraps.forEach((w) => {
      Array.from(w.children).forEach((c) => {
        if (/^(STYLE|SCRIPT|TEMPLATE)$/.test(c.tagName)) return;
        if (c.tagName === 'H1') { h1 = c; return; }
        const inner = c.querySelector(':scope > h1');
        if (inner && c.children.length > 1) {
          Array.from(c.children).forEach((k) => { if (k.tagName === 'H1') h1 = k; else if (!/^(STYLE|SCRIPT)$/.test(k.tagName)) items.push(k); });
        } else items.push(c);
      });
    });
    const vis = items.filter((e) => e.matches('[data-cm-focus], .hero-vis, .demo-wrap'));
    const words = items.filter((e) => vis.indexOf(e) < 0);
    const tl = G.timeline({ paused: true, defaults: { ease: 'power3.out' } });
    tl.from(words, { y: 22, opacity: 0, duration: 0.9, stagger: 0.07 }, 0.12);
    if (vis.length) tl.from(vis, { y: 46, opacity: 0, scale: 0.965, duration: 1.3, ease: 'expo.out' }, 0.3);
    let h1Tween = null, go = false;
    if (h1 && Split) {
      Split.create(h1, { type: 'lines', mask: 'lines', linesClass: 'cm-line', autoSplit: true, onSplit(self) {
        h1Tween = G.from(self.lines, { yPercent: 108, duration: 1.15, ease: 'expo.out', stagger: 0.085, paused: !go });
        return h1Tween;
      } });
    } else if (h1) tl.from(h1, { y: 26, opacity: 0, duration: 1 }, 0);
    G.set(wraps, { opacity: 1 });
    hero.classList.remove('cm-intro');
    return () => {
      go = true; tl.play(); if (h1Tween) h1Tween.play();
      introDone = true;
      if (scene) {
        if (kind === 'papers') { const o = { v: 0 }; G.to(o, { v: 1, duration: 2.6, ease: 'expo.out', onUpdate: () => scene && scene.set({ intro: o.v }) }); }
        else scene.intro();
      }
    };
  }

  /* ---------- the hero hands off as you scroll on ---------- */
  function heroScroll() {
    if (!ok || !hero) return;
    const wraps = hero.querySelectorAll('[data-cm-in]');
    if (!wraps.length) return;
    /* a slow drift for the whole way; the words only fade in the last third, once they are mostly gone */
    const tl = G.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true, invalidateOnRefresh: true } });
    tl.to(wraps, { y: () => -Math.min(90, hero.offsetHeight * 0.12), ease: 'none', duration: 1 }, 0);
    if (!mobileQ.matches) tl.to(wraps, { opacity: 0.25, ease: 'none', duration: 0.34 }, 0.66);
  }

  /* ---------- reveals below the hero ---------- */
  const BLOCKS = '.tm-card, .step, .steps > li, .ledger > *, .panel, .fit > *, .calc, .databox, .faq-of details, .faq-x details, .faq details, .plan-x, .spec, .cmp, .note, .card, .tl tbody tr, .who, .cta-in > *, .caption, .compare-note, .side, .try, .grid > *, .cards > *, .tiles > *, .suite, .tool, .plan, .price-card, .pricecard, .row-card, details.q, .feature, .feat';
  const pending = new Set();
  function sweep() {
    /* anything that has reached or passed the bottom of the screen without its reveal (a jump, find-in-page,
       a restored scroll position) is shown at once */
    if (!pending.size) return;
    const lim = innerHeight * 0.98, now = [];
    pending.forEach((e) => { if (e.getBoundingClientRect().top < lim) now.push(e); });
    if (!now.length) return;
    now.forEach((e) => pending.delete(e));
    G.to(now, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out', overwrite: true, clearProps: 'transform,translate,rotate,scale,transition' });
  }
  function reveals() {
    if (!ok || quiet) return;
    const skip = (e) => e.closest('.cm-hero, #hdr, footer, .cfoot, .cc-win, [data-cm-skip]');
    if (Split) {
      document.querySelectorAll('h2').forEach((h) => {
        if (skip(h)) return;
        Split.create(h, { type: 'lines', mask: 'lines', linesClass: 'cm-line', autoSplit: true, onSplit(self) {
          return G.from(self.lines, { yPercent: 105, duration: 1.05, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: h, start: 'top 92%', once: true } });
        } });
      });
    }
    const vh = innerHeight;
    const els = Array.from(document.querySelectorAll(BLOCKS)).filter((e) => !skip(e) && !e.classList.contains('rv') && !e.closest('.rv') && e.getBoundingClientRect().top > vh * 0.95);
    const uniq = els.filter((e) => !els.some((o) => o !== e && o.contains(e)));
    if (!uniq.length) return;
    G.set(uniq, { opacity: 0, y: 26, transition: 'none' });
    uniq.forEach((e) => { pending.add(e); revealed.push(e); });
    ST.batch(uniq, { start: 'top 92%', once: true, batchMax: 6, interval: 0.1, onEnter: (b) => {
      b.forEach((e) => pending.delete(e));
      G.to(b, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: { each: 0.07, amount: Math.min(0.35, b.length * 0.07) }, overwrite: true, clearProps: 'transform,translate,rotate,scale,transition' });
    } });
    ST.addEventListener('scrollEnd', sweep);
    ST.addEventListener('refresh', sweep);
  }

  /* ---------- buttons lean toward the pointer ---------- */
  function magnetic() {
    if (!ok || !fine || quiet) return;
    document.querySelectorAll('.cm-hero .btn, .cm-hero .ctas > a, .cm-hero .hero-actions > a, [data-magnetic], .close .btn, .cta .btn').forEach((el) => {
      const qx = G.quickTo(el, 'x', { duration: 0.5, ease: 'power3' }), qy = G.quickTo(el, 'y', { duration: 0.5, ease: 'power3' });
      el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); qx(clamp((e.clientX - r.left - r.width / 2) * 0.22, -10, 10)); qy(clamp((e.clientY - r.top - r.height / 2) * 0.3, -8, 8)); });
      el.addEventListener('pointerleave', () => { qx(0); qy(0); });
    });
  }

  /* ---------- the sample card tilts a little toward the pointer ---------- */
  function tilt() {
    if (!ok || !fine || !hero) return;
    const card = hero.querySelector('[data-cm-focus]');
    if (!card) return;
    G.set(card, { transformPerspective: 1100, transformOrigin: '50% 50%' });
    const rx = G.quickTo(card, 'rotationX', { duration: 0.9, ease: 'power3' }), ry = G.quickTo(card, 'rotationY', { duration: 0.9, ease: 'power3' });
    hero.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const dx = clamp((e.clientX - (r.left + r.width / 2)) / (innerWidth * 0.5), -1, 1), dy = clamp((e.clientY - (r.top + r.height / 2)) / (innerHeight * 0.5), -1, 1);
      ry(dx * 5); rx(-dy * 4);
    });
    hero.addEventListener('pointerleave', () => { rx(0); ry(0); });
  }

  /* ---------- Dev Tools: a light follows the pointer across the cards; install lines type themselves ---------- */
  function devExtras() {
    if (!body.classList.contains('cm-dev')) return;
    if (fine) {
      document.addEventListener('pointermove', (e) => {
        const c = e.target.closest && e.target.closest('.card, .suite');
        if (!c) return;
        const r = c.getBoundingClientRect();
        c.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px');
        c.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
      }, { passive: true });
    }
    if (reduce || !('IntersectionObserver' in window)) return;
    const lines = [];
    const vh = innerHeight;
    const todo = Array.from(document.querySelectorAll('.install[data-cmd]'))
      .filter((el) => !el.closest('.all-install') && el.getAttribute('data-cmd').length <= 64)   /* long or wrapping commands stay as they are */
      .map((el) => [el, el.getBoundingClientRect().top])                                     /* all reads first ... */
      .filter((x) => x[1] >= vh);                                                            /* already on screen: leave it as it is */
    todo.forEach(([el]) => {                                                                 /* ... then all writes */
      const tn = Array.from(el.childNodes).find((n) => n.nodeType === 3 && n.nodeValue.trim());
      if (!tn) return;
      const s = document.createElement('span');
      s.className = 'cm-type';
      s.textContent = tn.nodeValue;
      s.style.setProperty('--n', String(Math.max(1, tn.nodeValue.length)));
      el.replaceChild(s, tn);
      el.classList.add('cm-type-wait');
      lines.push(el);
    });
    if (!lines.length) return;
    let q = 0, qt = 0;
    const io = new IntersectionObserver((es) => {
      es.forEach((en) => {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        const el = en.target, d = 60 + (q++ % 4) * 70;
        clearTimeout(qt); qt = setTimeout(() => { q = 0; }, 400);
        setTimeout(() => { el.classList.remove('cm-type-wait'); el.classList.add('cm-typing'); setTimeout(() => el.classList.remove('cm-typing'), 1000); }, d);
      });
    }, { rootMargin: '0px 0px -12% 0px' });
    lines.forEach((el) => io.observe(el));
  }

  /* ---------- a way to stop the moving pictures (WCAG 2.2.2), remembered on this device ---------- */
  function motionToggle() {
    if (reduce || !hero || !(scene || body.classList.contains('cm-dev'))) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'cm-motion'; b.textContent = 'Pause motion';
    let off = false;
    try { off = localStorage.getItem('cm-motion') === 'off'; } catch (e) { /* private mode */ }
    const apply = () => {
      b.setAttribute('aria-pressed', off ? 'true' : 'false');
      window.CM_MOTION_OFF = off;
      if (scene) {
        if (off) { scene.pause(); if (kind === 'papers') scene.set({ intro: 1 }); else scene.intro(); }
        else scene.play();
      }
      document.dispatchEvent(new CustomEvent('cm:motion', { detail: { off } }));
    };
    b.addEventListener('click', () => { off = !off; try { localStorage.setItem('cm-motion', off ? 'off' : 'on'); } catch (e) { /* ignore */ } apply(); });
    hero.appendChild(b);
    apply();
  }

  /* ---------- go ---------- */
  let ticking = false;
  function onScroll() { headerTone(); driveScene(); }
  function onScrollRaf() { if (ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; onScroll(); }); }
  let play = null;
  try { startScene(); } catch (e) { console.warn('[cm] scene', e); stopScene(); }
  try {
    play = heroIntro();
    heroScroll();
    reveals();
    magnetic();
    tilt();
  } catch (e) { bail(e); play = null; }
  try { motionToggle(); } catch (e) { console.warn('[cm] motion', e); }
  try { devExtras(); } catch (e) { console.warn('[cm] dev', e); document.querySelectorAll('.cm-type-wait').forEach((x) => x.classList.remove('cm-type-wait')); }
  try { mapBlocks(); onScroll(); } catch (e) { console.warn('[cm]', e); }
  addEventListener('scroll', onScrollRaf, { passive: true });
  let rz = 0;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { mapBlocks(); onScroll(); }, 150); });
  addEventListener('load', () => { mapBlocks(); onScroll(); if (ok) ST.refresh(); });
  /* the entrance starts now; when the fonts land, SplitText re-splits and the triggers are measured again */
  if (typeof play === 'function') { try { play(); } catch (e) { bail(e); } }
  else if (scene) { if (kind === 'papers') scene.set({ intro: 1 }); else scene.intro(); introDone = true; }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {
    if (ok) { ST.sort(); ST.refresh(); }
    mapBlocks(); onScroll();
    if (kind === 'stage' && scene) { scene.measure(); scene.draw(); }   /* a still frame (reduced motion) is not re-measured by its own loop */
  });
  /* a page restored from the back-forward cache keeps its last state: make sure nothing is left hidden */
  addEventListener('pageshow', (e) => { if (e.persisted) { showAll(); pending.clear(); mapBlocks(); onScroll(); } });
  if (!ok) showAll();
})();
