/* Flagship v2 · motion engine. Runs from a double-clicked file (no modules, no server).
   Every effect has a finished, readable state when motion is off or a library is missing. */
(() => {
  'use strict';
  const d = document, html = d.documentElement;
  const $ = (s, el = d) => el.querySelector(s), $$ = (s, el = d) => [...el.querySelectorAll(s)];
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } return null; };
  const sess = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } return null; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pref = store('v2-motion');
  const MOTION = pref ? pref === 'on' : !reduced;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const G = window.gsap, ST = window.ScrollTrigger, SPLIT = window.SplitText;
  const ok = !!(MOTION && G && ST);
  html.classList.toggle('no-motion', !MOTION);
  if (G) G.registerPlugin(...[ST, SPLIT, window.ScrambleTextPlugin].filter(Boolean));
  const slug = html.dataset.slug || 'site';
  const fontsReady = d.fonts ? Promise.race([d.fonts.ready, sleep(2500)]) : Promise.resolve();

  /* ---------- stage ---------- */
  let stage = null;
  const canvas = $('.stage');
  if (canvas && window.Stage && html.dataset.scene) {
    try { stage = window.Stage.start({ canvas, scene: html.dataset.scene, zones: $$('[data-zone="hero"],[data-zone="cta"]'), labels: $$('[data-label]'), page: !$('.hero'), still: !MOTION }); }
    catch (e) { html.classList.add('no-webgl'); console.warn(e); }
  }

  /* ---------- smooth scroll ---------- */
  let lenis = null;
  if (ok && window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.092, smoothWheel: true, wheelMultiplier: 0.95, touchMultiplier: 1.25, allowNestedScroll: true });
    lenis.on('scroll', ST.update);
    G.ticker.add((t) => lenis.raf(t * 1000));
    G.ticker.lagSmoothing(0);
  }
  const scrollToEl = (el) => {
    if (lenis) lenis.scrollTo(el, { offset: -24, duration: 1.4 });
    else el.scrollIntoView({ behavior: MOTION ? 'smooth' : 'auto', block: 'start' });
  };
  d.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const id = a.getAttribute('href'); if (id.length < 2) return;
    const t = d.getElementById(id.slice(1)); if (!t) return;
    e.preventDefault(); scrollToEl(t);
    if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
    t.focus({ preventScroll: true });
  });
  $$('[data-top]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); lenis ? lenis.scrollTo(0, { duration: 1.6 }) : scrollTo({ top: 0, behavior: MOTION ? 'smooth' : 'auto' }); }));

  /* ---------- nav, menu, progress ---------- */
  const nav = $('.nav'), burger = $('.burger'), menu = $('#menu'), progress = $('.progress'), ribbon = $('.ribbon');
  let ribH = ribbon ? ribbon.offsetHeight : 0, navH = nav ? nav.offsetHeight : 64;
  addEventListener('resize', () => { ribH = ribbon ? ribbon.offsetHeight : 0; navH = nav ? nav.offsetHeight : 64; });
  let menuOpen = false, lastY = scrollY, ticking = false;
  if (menu) menu.hidden = false;
  const setMenu = (open) => {
    menuOpen = open; html.classList.toggle('menu-open', open);
    if (burger) burger.setAttribute('aria-expanded', String(open));
    if (menu) menu.setAttribute('aria-hidden', String(!open));
    $$('main, .foot, .offer, .ribbon, .skip').forEach((el) => { el.inert = open; });
    if (open) { lenis && lenis.stop(); setTimeout(() => { const f = $('a', menu); f && f.focus(); }, 300); }
    else { lenis && lenis.start(); }
    navState();
  };
  if (menu) menu.setAttribute('aria-hidden', 'true');
  burger && burger.addEventListener('click', () => setMenu(!menuOpen));
  nav && nav.addEventListener('focusin', () => nav.classList.remove('is-hidden'));
  const wide = matchMedia('(min-width: 901px)');
  const onWide = (e) => { if (e.matches && menuOpen) setMenu(false); };
  wide.addEventListener ? wide.addEventListener('change', onWide) : wide.addListener(onWide);
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) { setMenu(false); burger && burger.focus(); } });
  const toneAt = (y) => {
    const els = d.elementsFromPoint(innerWidth / 2, y);
    for (const el of els) { if (nav && nav.contains(el)) continue; const s = el.closest('[data-tone]'); if (s) return s.dataset.tone; }
    return 'dark';
  };
  function navState() {
    if (!nav) return;
    const y = scrollY, dy = y - lastY; lastY = y;
    const gap = innerWidth > 900 ? 14 : 10, top = Math.max(gap, ribH + gap - y);
    const light = !menuOpen && toneAt(top + navH + 6) === 'light';
    nav.style.top = top + 'px';
    nav.classList.toggle('is-glass', y > 60 || menuOpen);
    nav.classList.toggle('is-light', light);
    if (!menuOpen && MOTION) { if (dy > 6 && y > 420) nav.classList.add('is-hidden'); else if (dy < -6 || y < 420) nav.classList.remove('is-hidden'); }
    if (progress) { const max = d.documentElement.scrollHeight - innerHeight; progress.style.setProperty('--pg', max > 0 ? (y / max).toFixed(4) : 0); }
  }
  const onScroll = () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; navState(); }); };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  navState();

  /* ---------- page transitions + preloader ---------- */
  const pre = $('.pre');
  const first = !sess('v2-' + slug);
  sess('v2-' + slug, '1');
  /* on short laptop screens, shrink the hero headline just enough that the buttons sit inside the first screen */
  const heroFit = () => {
    const t = $('[data-hero-title]'), end = $('.hero .actions');
    if (!t || !end) return;
    t.style.fontSize = '';
    if (innerWidth < 901) return;
    const base = parseFloat(getComputedStyle(t).fontSize), room = innerHeight - 28;
    const fits = (fs) => { t.style.fontSize = fs.toFixed(1) + 'px'; return end.getBoundingClientRect().bottom + scrollY <= room; };
    if (fits(base)) { t.style.fontSize = ''; return; }
    let lo = Math.max(base * 0.62, 44), hi = base;   /* largest size that still fits; fewer lines can mean a bigger size fits */
    if (fits(lo)) { for (let i = 0; i < 8; i++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; } }
    t.style.fontSize = lo.toFixed(1) + 'px';
  };
  let fitW = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== fitW) { fitW = innerWidth; heroFit(); } });  /* the headline re-splits itself when the width changes */
  let introDone = false;
  const intro = () => {
    if (introDone) return; introDone = true;
    heroFit();
    html.classList.add('ready');
    if (stage) stage.intro();
    gadgets();
    if (!ok) return;
    const tl = G.timeline({ defaults: { ease: 'expo.out' } });
    const title = $('[data-hero-title]');
    /* autoSplit re-splits on resize and carries the animation's progress over, so lines never go stale or jump */
    if (title && SPLIT) SPLIT.create(title, { type: 'lines,words', mask: 'lines', linesClass: 'ln', autoSplit: true,
      onSplit: (self) => G.from(self.words, { yPercent: 118, rotate: 2.5, duration: 1.45, stagger: 0.05, ease: 'expo.out', delay: 0.05 }) });
    const eye = $('.hero .eyebrow, .phead .eyebrow');
    if (eye && window.ScrambleTextPlugin) { const txt = eye.textContent; tl.to(eye, { duration: 1.2, scrambleText: { text: txt, chars: 'upperCase', speed: 0.5 }, ease: 'none' }, 0); }
    const fades = $$('[data-hero-fade]');
    if (fades.length) tl.from(fades, { y: 28, opacity: 0, duration: 1.3, stagger: 0.09 }, 0.45);
    const extra = $$('.hero-cue, .gadget');
    if (extra.length) tl.from(extra, { opacity: 0, y: 16, duration: 1.2, stagger: 0.1 }, 0.9);
  };
  function runPre() {
    if (!pre || !ok) { pre && pre.classList.add('done'); intro(); return; }
    const A = $('.pre-p.a', pre), B = $('.pre-p.b', pre), inner = $('.pre-in', pre), meta = $('.pre-meta', pre), count = $('.pre-count', pre), bar = $('.pre-bar', pre);
    const lift = (tl, at) => tl.to([inner, meta], { opacity: 0, y: -18, duration: 0.45, ease: 'power2.in' }, at)
      .to(A, { yPercent: -100, duration: 1.15, ease: 'expo.inOut' }, '>-0.05').to(B, { yPercent: 100, duration: 1.15, ease: 'expo.inOut' }, '<')
      .add(intro, '-=0.8').add(() => pre.classList.add('done'));
    if (first) {
      const o = { v: 0 };
      const paint = () => { count.textContent = Math.round(o.v); bar.style.transform = `scaleX(${o.v / 100})`; };
      const tl = G.timeline();
      tl.from($('.pre-logo', pre), { opacity: 0, scale: 0.92, filter: 'blur(12px)', duration: 1.2, ease: 'expo.out' }, 0)
        .to(o, { v: 84, duration: 1.6, ease: 'power2.inOut', onUpdate: paint }, 0);
      Promise.race([Promise.all([fontsReady, sleep(1500)]), sleep(3400)]).then(() => {
        const t2 = G.timeline(); t2.to(o, { v: 100, duration: 0.45, ease: 'power2.out', onUpdate: paint }); lift(t2, '+=0.12');
      });
    } else {
      meta && (meta.style.display = 'none');
      const tl = G.timeline(); lift(tl, 0.12);
    }
  }
  function leave(href) {
    if (!ok || !pre) { location.href = href; return; }
    pre.classList.remove('done');
    const A = $('.pre-p.a', pre), B = $('.pre-p.b', pre), inner = $('.pre-in', pre), meta = $('.pre-meta', pre);
    if (meta) meta.style.display = 'none';
    G.set(inner, { opacity: 0, y: 0 });
    G.timeline({ onComplete: () => { location.href = href; } })
      .fromTo(A, { yPercent: -100 }, { yPercent: 0, duration: 0.75, ease: 'expo.inOut' })
      .fromTo(B, { yPercent: 100 }, { yPercent: 0, duration: 0.75, ease: 'expo.inOut' }, '<')
      .to(inner, { opacity: 1, duration: 0.25 }, '-=0.25');
  }
  d.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented) return;
    const href = a.getAttribute('href');
    if (!href || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank' || a.hasAttribute('download')) return;
    if (/^(https?:|mailto:|tel:|#)/i.test(href) || !/\.html(#.*)?$/i.test(href)) return;
    e.preventDefault();
    if (menuOpen) setMenu(false);
    leave(href);
  });
  addEventListener('pageshow', (e) => { if (e.persisted && pre) { pre.classList.add('done'); if (G) G.set([$('.pre-p.a', pre), $('.pre-p.b', pre)], { yPercent: (i) => (i ? 100 : -100) }); } });

  /* ---------- hero gadgets (talk to the stage) ---------- */
  function gadgets() {
    const br = $('[data-breaker]');
    if (br) {
      const set = (on) => { br.setAttribute('aria-pressed', String(on)); $('b', br).textContent = on ? (br.dataset.on || 'ON') : (br.dataset.off || 'OFF'); br.classList.toggle('on', on); stage && stage.setMode(on ? 1 : 0); };
      let touched = false, armed = false;
      set(false);
      br.addEventListener('click', () => { touched = true; set(br.getAttribute('aria-pressed') !== 'true'); });
      const auto = () => { if (armed) return; armed = true; setTimeout(() => { if (!touched) set(true); }, 1700); };
      if (!MOTION) set(true);
      else if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); auto(); } }, { threshold: 0.6 });
        io.observe(br);
        setTimeout(() => { io.disconnect(); auto(); }, 4000);  /* never leave the scene switched off if the switch is out of view */
      } else auto();
    }
    const globe = $('.sp-globe');
    if (globe) {
      const imgs = $$('.sp-disc img', globe); let k = 0;
      if (ok) {
        G.fromTo($$('.sp-swoosh path', globe), { '--sw': 320 }, { '--sw': 0, duration: 2.2, ease: 'power3.inOut', stagger: 0.25, delay: 0.3 });
        G.set(globe, { xPercent: -50, yPercent: -50 });
        G.from(globe, { scale: 0.86, duration: 1.8, ease: 'expo.out' });
        G.to(globe, { yPercent: -72, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
      }
      if (MOTION && imgs.length > 1) setInterval(() => { if (document.hidden) return; const live = $$('.sp-disc img', globe); if (live.length < 2) return; k = (k + 1) % live.length; live.forEach((im, i) => im.classList.toggle('on', i === k)); }, 4600);
    }
    const th = $('[data-thermo]');
    if (th) {
      const input = $('input', th), out = $('output', th);
      const upd = () => { const v = +input.value; out.textContent = v + '°C'; th.style.setProperty('--t', (v - 16) / 10); stage && stage.setP1((v - 16) / 10); };
      input.addEventListener('input', upd); upd();
    }
  }

  /* ---------- reveals ---------- */
  function reveals() {
    if (!ok) return;
    $$('[data-split]').forEach((el) => {
      if (!SPLIT) return;
      SPLIT.create(el, { type: 'lines,words', mask: 'lines', autoSplit: true, onSplit: (self) => G.from(self.words, { yPercent: 118, rotate: 2, duration: 1.3, ease: 'expo.out', stagger: 0.035, scrollTrigger: { trigger: el, start: 'top 88%', once: true } }) });
    });
    $$('[data-reveal]').forEach((el) => G.from(el, { y: 36, opacity: 0, duration: 1.25, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 92%', once: true } }));
    $$('[data-stagger]').forEach((box) => {
      const kids = [...box.children]; if (!kids.length) return;
      G.set(kids, { y: 44, opacity: 0 });
      ST.batch(kids, { start: 'top 94%', once: true, onEnter: (els) => G.to(els, { y: 0, opacity: 1, duration: 1.15, ease: 'expo.out', stagger: 0.08, overwrite: true }) });
    });
    if (window.ScrambleTextPlugin) $$('main .sec .eyebrow, main .cta .eyebrow').forEach((el) => {
      const txt = el.textContent;
      ST.create({ trigger: el, start: 'top 92%', once: true, onEnter: () => G.to(el, { duration: 1.1, ease: 'none', scrambleText: { text: txt, chars: 'upperCase', speed: 0.6 } }) });
    });
    $$('[data-words]').forEach((el) => {
      if (!SPLIT) return;
      const sp = SPLIT.create(el, { type: 'words', wordsClass: 'w', tag: 'span', aria: 'none' });
      G.fromTo(sp.words, { opacity: 0.13 }, { opacity: 1, ease: 'none', stagger: 0.1, scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 48%', scrub: 0.6 } });
    });
    $$('.rule').forEach((r) => G.from(r, { scaleX: 0, duration: 1.6, ease: 'expo.inOut', scrollTrigger: { trigger: r, start: 'top 92%', once: true } }));
    $$('.pics figure, .sh-media').forEach((f) => {
      const img = $('img', f);
      G.fromTo(f, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.5, ease: 'expo.inOut', scrollTrigger: { trigger: f, start: 'top 88%', once: true } });
      if (img) G.fromTo(img, { yPercent: -8 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: f, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    const hc = $('.hero-copy');
    if (hc) G.matchMedia().add('(min-width: 901px)', () => { G.to(hc, { yPercent: -14, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom 10%', scrub: true } }); });
    const ph = $('.phead-in');
    if (ph) G.to(ph, { yPercent: -10, opacity: 0.1, ease: 'none', scrollTrigger: { trigger: '.phead', start: 'top top', end: 'bottom top', scrub: true } });
  }

  /* ---------- odometer numbers ---------- */
  function odometers() {
    $$('[data-odo]').forEach((el) => {
      const txt = el.textContent.trim();
      const sr = d.createElement('span'); sr.className = 'sr'; sr.textContent = txt;
      const wrap = d.createElement('span'); wrap.className = 'odo'; wrap.setAttribute('aria-hidden', 'true');
      const cols = [];
      [...txt].forEach((ch) => {
        if (/\d/.test(ch)) {
          const col = d.createElement('span'); col.className = 'col';
          const strip = d.createElement('span'); strip.className = 'strip';
          for (let k = 0; k < 20; k++) { const s = d.createElement('span'); s.textContent = String(k % 10); strip.appendChild(s); }
          col.appendChild(strip); wrap.appendChild(col); cols.push([strip, +ch]);
        } else { const s = d.createElement('span'); s.textContent = ch === ' ' ? '\u00a0' : ch; wrap.appendChild(s); }
      });
      el.textContent = ''; el.append(sr, wrap);
      const land = (strip, n) => -(10 + n) * 5;
      if (!ok) { cols.forEach(([s, n]) => { s.style.transform = `translateY(${land(s, n)}%)`; }); return; }
      ST.create({ trigger: el, start: 'top 92%', once: true, onEnter: () => cols.forEach(([s, n], i) => G.fromTo(s, { yPercent: 0 }, { yPercent: land(s, n), duration: 1.9 + i * 0.16, ease: 'power3.out', delay: i * 0.06 })) });
    });
  }

  /* ---------- components ---------- */
  function components() {
    /* marquee: velocity reactive */
    $$('[data-marquee]').forEach((m) => {
      const track = $('.mq-track', m), set = $('.mq-set', m); if (!track || !set) return;
      const fill = () => { let n = 0; while (track.scrollWidth < innerWidth * 2.4 && n++ < 12) { const c = set.cloneNode(true); c.setAttribute('aria-hidden', 'true'); track.appendChild(c); } };
      fill();
      if (!ok) return;
      let x = 0, dir = -1, w = set.offsetWidth, vis = false; const base = +(m.dataset.speed || 70);
      addEventListener('resize', () => { w = set.offsetWidth; fill(); });
      ST.create({ trigger: m, start: 'top bottom', end: 'bottom top', onToggle: (s) => { vis = s.isActive; } });
      G.ticker.add((t, dt) => {
        if (!vis) return;
        const v = lenis ? lenis.velocity : 0;
        if (Math.abs(v) > 0.6) dir = v > 0 ? -1 : 1;
        x += dir * base * (1 + Math.min(Math.abs(v) * 0.14, 5)) * (dt / 1000);
        if (x <= -w) x += w; if (x > 0) x -= w;
        track.style.transform = `translate3d(${x.toFixed(2)}px,0,0) skewX(${G.utils.clamp(-9, 9, -v * 0.3).toFixed(2)}deg)`;
      });
    });

    /* index list: floating preview that follows the pointer */
    $$('[data-ilist]').forEach((il) => {
      if (!(FINE && ok)) return;
      const fl = d.createElement('div'); fl.className = 'il-float'; fl.setAttribute('aria-hidden', 'true'); d.body.appendChild(fl);
      const rows = $$('.il-row', il), nodes = rows.map((r, i) => {
        const chip = () => { const c = d.createElement('div'); c.className = 'chip'; c.textContent = ($('.il-n', r) || {}).textContent || String(i + 1); return c; };
        let n;
        if (r.dataset.img) { n = new Image(); n.alt = ''; n.decoding = 'async'; n.src = r.dataset.img; n.onerror = () => { if (r.dataset.fb && n.getAttribute('src') !== r.dataset.fb) { n.src = r.dataset.fb; return; } const c = chip(); n.replaceWith(c); nodes[i] = c; }; }
        else n = chip();
        fl.appendChild(n); return n;
      });
      G.set(fl, { xPercent: -50, yPercent: -50, scale: 0.6 });
      const xT = G.quickTo(fl, 'x', { duration: 0.65, ease: 'power3' }), yT = G.quickTo(fl, 'y', { duration: 0.65, ease: 'power3' }), rT = G.quickTo(fl, 'rotation', { duration: 0.9, ease: 'power3' });
      let lx = 0;
      rows.forEach((r, i) => {
        r.addEventListener('pointerenter', () => { fl.classList.add('on'); nodes.forEach((n, k) => n.classList.toggle('on', k === i)); G.to(fl, { scale: 1, duration: 0.6, ease: 'expo.out' }); });
        r.addEventListener('pointerleave', () => { fl.classList.remove('on'); G.to(fl, { scale: 0.6, duration: 0.5, ease: 'power3' }); });
      });
      il.addEventListener('pointermove', (e) => { xT(e.clientX + innerWidth * 0.12); yT(e.clientY); rT(G.utils.clamp(-12, 12, (e.clientX - lx) * 0.7)); lx = e.clientX; });
    });

    /* stacked sheets sink back as the next one lands */
    if (ok) G.matchMedia().add('(min-width: 901px)', () => {
      const sheets = $$('.sheet');
      sheets.forEach((s, i) => {
        if (i === sheets.length - 1) return;
        G.to($('.sh-in', s), { scale: 0.9, filter: 'brightness(0.5)', ease: 'none', scrollTrigger: { trigger: sheets[i + 1], start: 'top bottom', end: () => 'top ' + (110 + (i + 1) * 14) + 'px', scrub: true } });
      });
    });

    /* sticky media: photos wipe in as each point is read */
    $$('.smedia').forEach((sm) => {
      const pics = $$('.sm-pics img', sm), items = $$('.sm-list li', sm), cap = $('.sm-cap', sm);
      const show = (i) => { items.forEach((x, k) => x.classList.toggle('on', k === i)); pics.forEach((p, k) => p.classList.toggle('on', k <= i)); if (cap && pics[i]) cap.textContent = pics[i].alt; };
      show(0);
      if (!ST) return;
      items.forEach((li, i) => ST.create({ trigger: li, start: 'top 58%', end: 'bottom 42%', onToggle: (s) => { if (s.isActive) show(i); } }));
    });

    /* horizontal scroll, pinned on wide screens */
    if (ok) G.matchMedia().add('(min-width: 901px)', () => {
      const undo = [];
      $$('[data-hs]').forEach((hs) => {
        const track = $('.hs-track', hs), bar = $('.hs-bar', hs), host = hs.closest('.sec') || hs;
        const dist = () => Math.max(0, track.scrollWidth - innerWidth);
        hs.classList.add('is-pinned');
        undo.push(() => hs.classList.remove('is-pinned'));
        const tw = G.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: host, start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1, onUpdate: (s) => bar && bar.style.setProperty('--hp', s.progress.toFixed(4)) } });
        const onFocus = (e) => {
          const c = e.target.closest('.hs-card'), s = tw.scrollTrigger; if (!c || !s) return;
          const y = s.start + (s.end - s.start) * Math.min(1, Math.max(0, c.offsetLeft - innerWidth * 0.25) / Math.max(1, dist()));
          lenis ? lenis.scrollTo(y, { immediate: true }) : scrollTo(0, y);
        };
        track.addEventListener('focusin', onFocus);
        undo.push(() => track.removeEventListener('focusin', onFocus));
      });
      return () => undo.forEach((u) => u());
    });

    /* steps: the line draws down and each step lights as it is reached */
    $$('[data-steps]').forEach((ol) => {
      const line = $('.steps-line', ol), steps = $$('.step', ol);
      if (!line) return;
      if (!ok) { line.style.setProperty('--sp', 1); steps.forEach((s) => s.classList.add('lit')); return; }
      ST.create({ trigger: ol, start: 'top 62%', end: 'bottom 62%', scrub: 0.4, onUpdate: (s) => {
        line.style.setProperty('--sp', s.progress.toFixed(4));
        const H = ol.offsetHeight, y = 24 + s.progress * (H - 48);
        steps.forEach((st) => st.classList.toggle('lit', y >= st.offsetTop + st.offsetHeight / 2 - 4));
      } });
    });

    /* checklists draw their ticks */
    $$('.checks').forEach((ul) => {
      const items = $$('li', ul); if (!ok) return;
      G.set(items, { opacity: 0, y: 18 }); items.forEach((li) => li.style.setProperty('--ckd', 20));
      ST.create({ trigger: ul, start: 'top 86%', once: true, onEnter: () => {
        G.to(items, { opacity: 1, y: 0, duration: 1, ease: 'expo.out', stagger: 0.08 });
        items.forEach((li, i) => G.to(li, { '--ckd': 0, duration: 0.8, delay: 0.3 + i * 0.08, ease: 'power2.out' }));
      } });
    });

    /* quote: a circle of colour opens behind it */
    $$('.quote-sec').forEach((q) => {
      const disc = $('.q-disc', q); if (!disc) return;
      if (!ok) { disc.style.setProperty('--qr', '150%'); return; }
      G.fromTo(disc, { '--qr': '5%' }, { '--qr': '76%', ease: 'none', scrollTrigger: { trigger: q, start: 'top 80%', end: 'center 40%', scrub: 0.5 } });
    });

    /* neon sign lights tube by tube */
    $$('.neon').forEach((ul) => {
      const items = $$('li', ul);
      if (!ok) { items.forEach((li) => li.classList.add('lit')); return; }
      ST.create({ trigger: ul, start: 'top 76%', once: true, onEnter: () => items.forEach((li, i) => setTimeout(() => li.classList.add('lit'), 160 + i * 210 + Math.random() * 140)) });
    });

    /* footer wordmark fills as it scrolls in */
    $$('.foot-mark').forEach((fm) => {
      if (!ok) { fm.style.setProperty('--fill', '100%'); return; }
      G.fromTo(fm, { '--fill': '0%' }, { '--fill': '100%', ease: 'none', scrollTrigger: { trigger: fm, start: 'top 98%', end: 'bottom 70%', scrub: 1 } });
      if (SPLIT) { const sp = SPLIT.create(fm, { type: 'chars', mask: 'chars' }); G.from(sp.chars, { yPercent: 105, duration: 1.3, ease: 'expo.out', stagger: 0.03, scrollTrigger: { trigger: fm, start: 'top 98%', once: true } }); }
    });

    /* spotlight + tilt on cards */
    if (FINE) {
      d.addEventListener('pointermove', (e) => {
        const c = e.target.closest && e.target.closest('.spot'); if (!c) return;
        const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        c.style.setProperty('--mx', x + 'px'); c.style.setProperty('--my', y + 'px');
        if (ok && c._tilt) { c._tilt[0]((x / r.width - 0.5) * 7); c._tilt[1](-(y / r.height - 0.5) * 7); }
      }, { passive: true });
      if (ok) $$('[data-tilt]').forEach((c) => {
        G.set(c, { transformPerspective: 900 });
        c._tilt = [G.quickTo(c, 'rotateY', { duration: 0.6, ease: 'power3' }), G.quickTo(c, 'rotateX', { duration: 0.6, ease: 'power3' })];
        c.addEventListener('pointerleave', () => { c._tilt[0](0); c._tilt[1](0); });
      });
    }

    /* magnetic buttons */
    if (FINE && ok) $$('[data-magnetic]').forEach((el) => {
      const k = +(el.dataset.magnetic || 0.3);
      const xT = G.quickTo(el, 'x', { duration: 0.9, ease: 'elastic.out(1,.38)' }), yT = G.quickTo(el, 'y', { duration: 0.9, ease: 'elastic.out(1,.38)' });
      el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); xT((e.clientX - r.left - r.width / 2) * k); yT((e.clientY - r.top - r.height / 2) * k); });
      el.addEventListener('pointerleave', () => { xT(0); yT(0); });
    });

    /* cursor ring with context labels */
    const cur = $('.cursor');
    if (cur && FINE && ok) {
      const lab = $('b', cur);
      const xs = G.quickTo(cur, 'x', { duration: 0.4, ease: 'power3' }), ys = G.quickTo(cur, 'y', { duration: 0.4, ease: 'power3' });
      addEventListener('pointermove', (e) => { cur.classList.add('on'); xs(e.clientX); ys(e.clientY); }, { passive: true });
      d.addEventListener('pointerover', (e) => {
        const t = e.target.closest && e.target.closest('a,button,input,textarea,label,[data-cursor]');
        const l = t && t.closest('[data-cursor]');
        cur.classList.toggle('hov', !!t && !l); cur.classList.toggle('lab', !!l);
        if (l) lab.textContent = l.dataset.cursor;
      });
      d.documentElement.addEventListener('pointerleave', () => cur.classList.remove('on'));
    }

    /* forms are previews: nothing is sent */
    $$('form[data-preview]').forEach((f) => f.addEventListener('submit', (e) => { e.preventDefault(); const s = $('.sent', f); if (s) { s.hidden = false; s.focus(); } }));

    /* motion switch */
    $$('[data-motion-toggle]').forEach((b) => {
      b.textContent = 'Motion: ' + (MOTION ? 'on' : 'off'); b.setAttribute('aria-pressed', String(MOTION));
      b.addEventListener('click', () => { store('v2-motion', MOTION ? 'off' : 'on'); location.reload(); });
    });
  }

  /* ---------- live clocks and open-now badges ---------- */
  function clocks() {
    const now = new Date();
    $$('time[data-tz]').forEach((t) => {
      const z = t.dataset.tz;
      try {
        t.textContent = new Intl.DateTimeFormat('en-CA', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: z }).format(now).replace(/\s?([ap])\.?\s?m\.?/i, (m, a) => a.toLowerCase() + 'm');
        const h = (+new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: z }).format(now)) % 24;
        const card = t.closest('.office');
        if (card) { card.classList.toggle('day', h >= 8 && h < 17); card.classList.toggle('dusk', (h >= 17 && h < 20) || (h >= 6 && h < 8)); card.classList.toggle('night', h >= 20 || h < 6); }
      } catch (e) { /* keep the static text */ }
    });
    $$('[data-hours]').forEach((el) => {
      try {
        const [days, span] = el.dataset.hours.split(' ');
        const [d0, d1] = days.split('-').map(Number);
        const [a, b] = span.split('-').map((s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; });
        const parts = new Intl.DateTimeFormat('en-US', { timeZone: el.dataset.tz || 'America/Winnipeg', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(now);
        const get = (k) => (parts.find((p) => p.type === k) || {}).value;
        const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
        const mins = (+get('hour') % 24) * 60 + +get('minute');
        const open = wd >= d0 && wd <= d1 && mins >= a && mins < b;
        el.classList.toggle('is-open', open); el.hidden = false;
        $('span', el).textContent = open ? 'Open now' : 'Closed now';
      } catch (e) { el.hidden = true; }
    });
  }

  /* ---------- fit the giant footer wordmark to its line ---------- */
  function fitMarks() {
    $$('.foot-mark').forEach((el) => {
      el.style.fontSize = ''; el.style.whiteSpace = 'nowrap';
      const avail = el.clientWidth, need = el.scrollWidth;
      if (need > avail && avail > 0) el.style.fontSize = (parseFloat(getComputedStyle(el).fontSize) * avail / need * 0.985) + 'px';
    });
  }
  /* ---------- boot ---------- */
  odometers();
  components();
  clocks(); setInterval(clocks, 15000);
  fontsReady.then(() => {
    fitMarks(); addEventListener('resize', fitMarks);
    reveals();
    if (ST) { ST.sort(); ST.refresh(); }
    html.classList.add('booted');
    runPre();
  });
  addEventListener('load', () => { if (ST) ST.refresh(); });
  window.__v2 = { lenis: () => lenis, stage: () => stage };
})();
