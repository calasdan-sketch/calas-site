/* home.js — calasautomations.com home: smooth scroll, the papers scene, line-by-line reveals, the two
   product stories, the sideways tools row, magnetic buttons and the header's tone.
   Progressive: with this file missing, or with reduced motion, every word and link is already on the page,
   and nothing that reveals on scroll is ever hidden from screen readers or the keyboard (opacity only). */
(() => {
  'use strict';
  const html = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const mobile = matchMedia('(max-width: 760px)').matches;
  const G = window.gsap, ST = window.ScrollTrigger, SPLIT = window.SplitText;
  const ok = !!(G && ST) && !reduce;
  if (reduce) html.classList.add('reduce');
  if (ok) { G.registerPlugin(ST); if (SPLIT) G.registerPlugin(SPLIT); html.classList.add('is-motion'); }

  /* if anything in the motion setup throws, fall back to a plain, fully visible page */
  function bail(e) {
    console.warn(e);
    html.classList.remove('is-motion');
    $$('[data-fade],[data-split],.h-line,.h-hero-in').forEach((el) => { el.style.opacity = ''; el.style.visibility = ''; el.style.transform = ''; });
  }

  /* ---------- the papers ---------- */
  const canvas = $('.h-gl');
  let papers = null;
  try { papers = window.CalasPapers ? window.CalasPapers.start(canvas, { mobile, still: reduce }) : null; } catch (e) { papers = null; console.warn(e); }
  if (!papers) html.classList.add('no-webgl');
  if (papers && fine) addEventListener('pointermove', (e) => papers.pointer(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)), { passive: true });

  /* ---------- smooth scroll ---------- */
  let lenis = null;
  if (ok && window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.95, anchors: true, allowNestedScroll: true, prevent: (n) => !!(n.closest && n.closest('.cc-win, [data-lenis-prevent]')) });
    lenis.on('scroll', ST.update);
    G.ticker.add((t) => lenis.raf(t * 1000));
    G.ticker.lagSmoothing(0);
  }

  /* ---------- header: tone of what is under it, frost once scrolled, tuck away on the way down ---------- */
  const hdr = $('#hdr');
  const darkQ = matchMedia('(prefers-color-scheme: dark)');
  const darkScheme = () => html.dataset.theme === 'dark' || (darkQ.matches && html.dataset.theme !== 'light');
  const toned = $$('[data-tone]');
  const menuOpen = () => !!hdr && (hdr.classList.contains('nav-open') || !!$('.nav-more.open', hdr));
  let lastY = scrollY, dir = 0, run = 0;
  function headerTone() {
    if (!hdr) return;
    const y = scrollY, hh = hdr.offsetHeight * 0.5;
    let tone = 'light';
    for (const s of toned) { const r = s.getBoundingClientRect(); if (r.top <= hh && r.bottom > hh) { tone = s.dataset.tone; break; } }
    if (darkScheme()) tone = 'dark';                         /* in dark mode the light sections are dark too */
    hdr.classList.toggle('is-dark', tone === 'dark');
    hdr.classList.toggle('is-scrolled', y > 30);
    const d = y - lastY; lastY = y;
    if (!ok || d === 0) return;
    const nd = d > 0 ? 1 : -1;
    if (nd !== dir) { dir = nd; run = 0; }
    run += Math.abs(d);
    if (dir > 0 && run > 90 && y > innerHeight * 0.9 && !menuOpen()) hdr.classList.add('is-hidden');
    if ((dir < 0 && run > 30) || y < innerHeight * 0.5) hdr.classList.remove('is-hidden');
  }
  /* the open menu holds the page still */
  let wasOpen = false;
  if (hdr && 'MutationObserver' in window) new MutationObserver(() => {
    const open = hdr.classList.contains('nav-open');
    if (open === wasOpen) return;                           /* act on changes only: never write back in a loop */
    wasOpen = open;
    if (open && hdr.classList.contains('is-hidden')) hdr.classList.remove('is-hidden');
    if (lenis) open ? lenis.stop() : lenis.start();
  }).observe(hdr, { attributes: true, attributeFilter: ['class'] });

  /* ---------- the papers, driven by the page ---------- */
  const state = $('.h-state'), end = $('.h-end'), heroIn = $('.h-hero-in');
  let stateEnd = 1;
  function measure() { if (state) stateEnd = Math.max(1, state.offsetTop + state.offsetHeight - innerHeight); }
  function drivePapers() {
    if (!papers) return;
    const y = scrollY, vh = innerHeight;
    const er = end ? end.getBoundingClientRect() : null;
    const inEnd = !!er && er.top < vh && er.bottom > 0;
    const inTop = y < stateEnd + vh * 0.75;
    const on = inTop || inEnd;
    canvas.classList.toggle('is-off', !on);
    papers.visible(on);
    if (!on) return;
    if (inEnd && !inTop) papers.set({ order: 1, exit: 0, reprise: 1, dim: 0.62, safeK: 0 });
    else {
      const p = Math.min(1, y / stateEnd);
      const order = reduce ? 0 : Math.max(0, Math.min(1, (p - 0.1) / 0.7));
      let box = null;                                       /* the box the hero words actually fill */
      if (heroIn && order < 0.34) for (const el of heroIn.children) {
        const r = el.getBoundingClientRect(); if (!r.width) continue;
        box = box ? [Math.min(box[0], r.left), Math.min(box[1], r.top), Math.max(box[2], r.right), Math.max(box[3], r.bottom)] : [r.left, r.top, r.right, r.bottom];
      }
      papers.set({ order, exit: Math.max(0, Math.min(1, (y - stateEnd) / (vh * 0.75))), reprise: 0, dim: 1,
        safe: box ? [box[0] - 24, box[1] - 24, box[2] + 24, box[3] + 24] : null, safeK: Math.max(0, 1 - order * 3) * (mobile ? 0.7 : 1) });
    }
    if (!reduce) papers.play();
  }

  /* ---------- the statement: words light up as you read down ---------- */
  const big = $('[data-words]');
  let words = [];
  if (big && ok) {
    const text = big.textContent.trim();
    big.textContent = '';
    text.split(/\s+/).forEach((w, i) => {
      if (i) big.appendChild(document.createTextNode(' '));
      const s = document.createElement('span'); s.className = 'w' + (/repetitive/i.test(w) ? ' is-gold' : ''); s.textContent = w; big.appendChild(s);
    });
    words = $$('.w', big);
  }
  function driveWords() {
    if (!words.length) return;
    const r = state.getBoundingClientRect(), span = r.height - innerHeight;
    const p = Math.max(0, Math.min(1, -r.top / Math.max(1, span)));
    words.forEach((w, i) => { const k = Math.max(0, Math.min(1, (p * 1.5 - 0.15) * words.length - i)); w.style.opacity = (0.16 + 0.84 * k).toFixed(3); });
  }

  function onScroll() { headerTone(); drivePapers(); driveWords(); }
  measure(); onScroll();
  if (lenis) lenis.on('scroll', onScroll); else addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { measure(); onScroll(); });

  /* ---------- product stories ---------- */
  const mm = ok ? G.matchMedia() : null;
  function stories() {
    const pairs = [['[data-steps="qm"]', '[data-qm-stage]', 'qmStage'], ['[data-steps="of"]', '[data-of-stage]', 'ofStage']];
    pairs.forEach(([ls, ss, key]) => {
      const list = $(ls), stage = $(ss);
      if (!list || !stage) return;
      const items = $$('li', list), n = items.length, story = list.closest('.h-story');
      const set = (i) => { stage.dataset[key] = String(i); items.forEach((li, j) => li.classList.toggle('is-on', j === i)); };
      if (!mm) { items.forEach((li) => li.classList.add('is-on')); stage.dataset[key] = String(n - 1); return; }
      mm.add('(min-width: 900px)', () => {
        set(0);
        const tr = items.map((li, i) => ST.create({ trigger: li, start: 'top 58%', end: 'bottom 58%', onToggle: (self) => { if (self.isActive) set(i); } }));
        tr.push(ST.create({ trigger: story, start: 'top 70%', end: 'bottom 30%', toggleClass: { targets: story, className: 'is-in' } }));
      });
      mm.add('(max-width: 899px)', () => {
        items.forEach((li) => li.classList.add('is-on'));
        let timer = 0, i = 0;
        const io = new IntersectionObserver((es) => es.forEach((e) => {
          clearInterval(timer);
          story.classList.toggle('is-in', e.isIntersecting);
          if (e.isIntersecting) timer = setInterval(() => { i = (i + 1) % n; stage.dataset[key] = String(i); }, 2600);
        }), { threshold: 0.35 });
        io.observe(stage);
        return () => { io.disconnect(); clearInterval(timer); };
      });
    });
  }
  try { stories(); } catch (e) { console.warn(e); }

  /* ---------- reveals ---------- */
  let heroTween = null, heroGo = false;
  function reveals() {
    if (!ok) return [];
    $$('[data-split]').forEach((el) => {
      const inHero = !!el.closest('.h-hero');
      if (!SPLIT) { if (!inHero) G.from(el, { opacity: 0, y: 30, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 86%' } }); return; }
      SPLIT.create(el, {
        type: 'lines', mask: 'lines', linesClass: 'h-line', autoSplit: true,
        onSplit: (self) => {
          if (inHero) { heroTween = G.from(self.lines, { yPercent: 115, duration: 1.25, ease: 'expo.out', stagger: 0.09, paused: !heroGo }); return heroTween; }
          return G.from(self.lines, { yPercent: 115, duration: 1.1, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: el, start: 'top 86%' } });
        },
      });
    });
    $$('[data-fade]').forEach((el) => {
      if (el.closest('.h-hero')) return;
      G.to(el, { opacity: 1, y: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
    });
    return $$('.h-hero [data-fade]');
  }
  let heroFades = [];
  try { heroFades = reveals(); } catch (e) { bail(e); }

  /* ---------- the tools row slides sideways while it stays on screen ---------- */
  function toolsRow() {
    const sec = $('.h-tools'), track = $('.h-tools-track'), bar = $('.h-tools-bar i');
    if (!mm || !sec || !track) return;
    mm.add('(min-width: 900px)', () => {
      const travel = () => Math.max(0, track.scrollWidth - innerWidth);
      const size = () => sec.style.setProperty('--h-tools-h', (innerHeight + travel()) + 'px');
      size();
      const tw = G.to(track, {
        x: () => -travel(), ease: 'none',
        scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 0.6, invalidateOnRefresh: true, onRefreshInit: size,
          onUpdate: (self) => { if (bar) bar.style.transform = `scaleX(${self.progress.toFixed(4)})`; } },
      });
      /* tabbing to a card brings it on screen by scrolling the page, not the row */
      const onFocus = (e) => {
        const card = e.target.closest && e.target.closest('.h-tool');
        if (!card) return;
        const p = Math.max(0, Math.min(1, (card.offsetLeft + card.offsetWidth / 2 - innerWidth / 2) / Math.max(1, travel())));
        const y = sec.getBoundingClientRect().top + scrollY + p * (sec.offsetHeight - innerHeight);
        if (lenis) lenis.scrollTo(y, { immediate: true }); else scrollTo(0, y);
      };
      track.addEventListener('focusin', onFocus);
      return () => { track.removeEventListener('focusin', onFocus); sec.style.removeProperty('--h-tools-h'); tw.scrollTrigger && tw.scrollTrigger.kill(); tw.kill(); G.set(track, { clearProps: 'x' }); };
    });
  }
  try { toolsRow(); } catch (e) { console.warn(e); }

  /* ---------- the tool cards' little scenes only run while the row is on screen ---------- */
  const toolsSec = $('.h-tools');
  if (toolsSec && 'IntersectionObserver' in window) new IntersectionObserver((es) => es.forEach((e) => toolsSec.classList.toggle('is-live', e.isIntersecting))).observe(toolsSec);

  /* ---------- a soft spotlight follows the pointer across each tool card ---------- */
  if (fine) $$('.h-tool').forEach((c) => c.addEventListener('pointermove', (e) => {
    const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }));

  /* ---------- magnetic buttons ---------- */
  if (ok && fine) $$('[data-magnetic]').forEach((b) => {
    const qx = G.quickTo(b, 'x', { duration: 0.5, ease: 'power3' }), qy = G.quickTo(b, 'y', { duration: 0.5, ease: 'power3' });
    b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); qx((e.clientX - r.left - r.width / 2) * 0.22); qy((e.clientY - r.top - r.height / 2) * 0.32); });
    b.addEventListener('pointerleave', () => { qx(0); qy(0); });
  });

  /* leaving the page: the browser's own page transition (see home.css), so a click never waits on a script */

  /* ---------- the preloader (first visit of the session only), then the hero ---------- */
  const pre = $('.h-pre');
  let seen = false;
  try { seen = sessionStorage.getItem('h26-seen') === '1'; sessionStorage.setItem('h26-seen', '1'); } catch (e) { seen = false; }
  if (pre && (seen || reduce)) pre.classList.add('is-done', 'is-instant');
  const t0 = performance.now();
  let started = false;
  function heroIntro() {
    if (!ok) return;
    heroGo = true;
    if (heroTween) heroTween.play();
    G.to(heroFades, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out', stagger: 0.08, delay: 0.3 });
    if (papers) { const o = { v: 0 }; G.to(o, { v: 1, duration: seen ? 1.4 : 2.6, ease: 'expo.out', onUpdate: () => papers.set({ intro: o.v }) }); }
    /* the hero copy lifts and fades as the papers start to fall into order */
    G.to('.h-hero-in', { yPercent: -18, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.h-hero', start: 'top top', end: 'bottom 20%', scrub: true } });
    G.to('.h-cue', { opacity: 0, ease: 'none', scrollTrigger: { trigger: '.h-hero', start: 'top top', end: '+=200', scrub: true } });
  }
  function go() {
    if (started) return; started = true;
    const wait = (seen || reduce) ? 0 : Math.max(0, 1100 - (performance.now() - t0));
    setTimeout(() => {
      if (pre) pre.classList.add('is-done');
      try { heroIntro(); } catch (e) { bail(e); }
      if (ok) { ST.sort(); ST.refresh(); }
      measure(); onScroll();
    }, wait);
  }
  if (papers && ok) papers.set({ intro: 0 });
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(go);
  setTimeout(go, 2600);
})();
