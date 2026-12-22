/* Flagship v2 · Stage: one WebGL2 canvas that sits behind the hero (and the closing call to action).
   Scenes register a fragment shader (or a custom pipeline). The stage owns timing, pointer, scroll,
   adaptive resolution, pausing when off screen, and a still frame for reduced motion. */
(() => {
  'use strict';
  const scenes = {};
  const Stage = { register(name, def) { scenes[name] = def; }, api: null };
  window.Stage = Stage;

  const HEAD = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform vec2 uMouseV; uniform float uScroll;
uniform float uIntro; uniform float uMode; uniform float uPage; uniform float uReprise; uniform float uDown; uniform float uP1;
uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3; uniform vec3 uC4;
out vec4 outColor;
#define PI 3.14159265
#define S(a,b,x) smoothstep(a,b,x)
float sq(float x){ return x*x; }
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.03+vec2(17.1,9.2); a*=.5; } return s; }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
vec3 grain(vec3 c, vec2 fc, float k){ return c + (h21(fc + fract(uTime*7.13)*91.7) - .5) * k; }
`;
  const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

  const hex = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function compile(gl, type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('[stage] shader error\n' + gl.getShaderInfoLog(s)); return null; }
    return s;
  }
  function program(gl, fragBody, extraHead) {
    const v = compile(gl, gl.VERTEX_SHADER, VERT), f = compile(gl, gl.FRAGMENT_SHADER, HEAD + (extraHead || '') + fragBody);
    if (!v || !f) return null;
    const p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('[stage] link error ' + gl.getProgramInfoLog(p)); return null; }
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name); }
    return { p, u };
  }

  Stage.start = function start(opts) {
    const def = scenes[opts.scene], canvas = opts.canvas;
    const fail = () => { document.documentElement.classList.add('no-webgl'); return null; };
    if (!def || !canvas) return fail();
    let gl = null;
    try { gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'default', preserveDrawingBuffer: !!opts.keep }); } catch (e) { gl = null; }
    if (!gl) return fail();

    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const colors = (def.colors || []).concat(['#000', '#000', '#000', '#000', '#000']).slice(0, 5).map(hex);
    const st = {
      gl, canvas, def, time: def.still || 6, mouse: [0, 0], mouseT: [0, 0], mouseV: [0, 0], down: 0, downT: 0,
      scroll: 0, intro: opts.still ? 1 : 0, introT: opts.still ? 1 : 0, mode: def.mode || 0, modeT: def.mode || 0, p1: def.p1 || 0, p1T: def.p1 || 0,
      page: opts.page ? 1 : 0, reprise: 0, repriseT: 0, scale: opts.scale || def.scale || 1, w: 0, h: 0, running: false, visible: true, frames: 0, acc: 0, raf: 0,
      zones: opts.zones || [], still: !!opts.still, heroEl: (opts.zones || [])[0] || null, ctaEl: (opts.zones || [])[1] || null, labels: opts.labels || null,
    };
    const drawQuad = () => { gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    st.drawQuad = drawQuad; st.program = (src, head) => program(gl, src, head); st.HEAD = HEAD;

    let prog = null, custom = null;
    if (def.custom) { custom = def.custom(st); if (!custom) return fail(); }
    else { prog = program(gl, def.frag, def.head); if (!prog) return fail(); if (def.setup) def.setup(st, prog); }

    const isMobile = matchMedia('(max-width: 760px)').matches;
    if (isMobile) st.scale *= def.mobileScale || 0.7;
    st.baseScale = st.scale; st.born = performance.now();
    const maxDpr = opts.maxDpr || 1.5;

    function resize() {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr) * st.scale;
      const w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr));
      if (w === st.w && h === st.h) return;
      st.w = canvas.width = w; st.h = canvas.height = h;
      if (custom && custom.resize) custom.resize(w, h);
      draw(0);
    }

    function setU(p) {
      const u = p.u;
      gl.useProgram(p.p);
      u.uRes && gl.uniform2f(u.uRes, st.w, st.h);
      u.uTime && gl.uniform1f(u.uTime, st.time);
      u.uMouse && gl.uniform2f(u.uMouse, st.mouse[0], st.mouse[1]);
      u.uMouseV && gl.uniform2f(u.uMouseV, st.mouseV[0], st.mouseV[1]);
      u.uScroll && gl.uniform1f(u.uScroll, st.scroll);
      u.uIntro && gl.uniform1f(u.uIntro, st.intro);
      u.uMode && gl.uniform1f(u.uMode, st.mode);
      u.uP1 && gl.uniform1f(u.uP1, st.p1);
      u.uPage && gl.uniform1f(u.uPage, st.page);
      u.uReprise && gl.uniform1f(u.uReprise, st.reprise);
      u.uDown && gl.uniform1f(u.uDown, st.down);
      ['uC0', 'uC1', 'uC2', 'uC3', 'uC4'].forEach((k, i) => u[k] && gl.uniform3fv(u[k], colors[i]));
    }
    st.setU = setU;

    function draw(dt) {
      if (custom) { custom.frame(dt); }
      else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, st.w, st.h);
        setU(prog); if (def.bind) def.bind(st, prog);
        drawQuad();
      }
      if (def.onFrame) def.onFrame(st);
    }

    /* pointer: smoothed, in -1..1, y up */
    let lastX = 0, lastY = 0;
    const onMove = (e) => {
      const x = e.clientX / innerWidth * 2 - 1, y = -(e.clientY / innerHeight * 2 - 1);
      st.mouseT = [x, y]; st.mouseV = [x - lastX, y - lastY]; lastX = x; lastY = y; st.px = e.clientX; st.py = e.clientY;
    };
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('pointerdown', () => { st.downT = 1; }, { passive: true });
    addEventListener('pointerup', () => { st.downT = 0; }, { passive: true });

    function readScroll() {
      if (st.heroEl) { const r = st.heroEl.getBoundingClientRect(); st.scroll = clamp(-r.top / Math.max(1, r.height * 0.95), 0, 1); }
      if (st.ctaEl) { const r = st.ctaEl.getBoundingClientRect(); st.repriseT = r.top < innerHeight * 0.85 && r.bottom > 0 ? 1 : 0; }
    }

    let last = performance.now();
    function tick(now) {
      st.raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      st.time += dt;
      const k = 1 - Math.pow(0.0018, dt);
      st.mouse[0] += (st.mouseT[0] - st.mouse[0]) * k; st.mouse[1] += (st.mouseT[1] - st.mouse[1]) * k;
      st.mouseV[0] *= 0.9; st.mouseV[1] *= 0.9;
      st.down += (st.downT - st.down) * Math.min(1, dt * 6);
      st.mode += (st.modeT - st.mode) * Math.min(1, dt * (def.modeSpeed || 2.2));
      st.p1 += (st.p1T - st.p1) * Math.min(1, dt * 3);
      st.reprise += (st.repriseT - st.reprise) * Math.min(1, dt * 1.5);
      if (st.introT > st.intro) st.intro = Math.min(st.introT, st.intro + dt / (def.introDur || 2.4));
      readScroll();
      draw(dt);
      /* adaptive resolution. After a warm-up, a slow stretch triggers a trial step down. If the trial does not
         speed things up (a 30 fps cap from Low Power Mode or Energy Saver), it is undone and the scale is locked. */
      st.frames++; st.acc += dt;
      if (st.frames >= 40) {
        const avg = st.acc / st.frames; st.frames = 0; st.acc = 0;
        if (performance.now() - st.born > 2500) {
          st.best = Math.min(st.best || 1, avg);
          if (st.trial) {
            if (avg > st.trial.avg * 0.85) { st.scale = st.trial.scale; st.locked = true; resize(); }
            st.trial = null;
          } else {
            st.slow = avg > 0.024 ? (st.slow || 0) + 1 : 0;
            st.fast = avg < Math.max(0.0125, st.best * 1.1) ? (st.fast || 0) + 1 : 0;
            if (!st.locked && st.slow >= 2 && st.scale > 0.42) { st.trial = { avg, scale: st.scale }; st.scale *= 0.82; st.slow = 0; resize(); }
            else if (st.fast >= 4 && st.scale < st.baseScale && (avg < 0.0125 || st.locked)) { st.scale = Math.min(st.baseScale, st.scale * 1.12); st.fast = 0; resize(); }
          }
        }
      }
    }
    let dead = false;
    function play() { if (dead || st.running || opts.still) return; st.running = true; last = performance.now(); st.raf = requestAnimationFrame(tick); }
    function pause() { st.running = false; cancelAnimationFrame(st.raf); }
    function sync() { (st.visible && !document.hidden) ? play() : pause(); }

    if (st.zones.length && 'IntersectionObserver' in window) {
      const seen = new Set();
      const io = new IntersectionObserver((es) => {
        es.forEach((e) => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target));
        st.visible = seen.size > 0; document.documentElement.classList.toggle('stage-off', !st.visible); sync();
      }, { rootMargin: '10% 0px' });
      st.zones.forEach((z) => io.observe(z));
    }
    document.addEventListener('visibilitychange', sync);
    addEventListener('resize', () => { resize(); if (opts.still) draw(0); });
    gl.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); dead = true; pause(); document.documentElement.classList.add('no-webgl'); });

    resize();
    readScroll();
    if (opts.still) { st.intro = st.introT = 1; draw(0); }
    else { draw(0); play(); }
    document.documentElement.classList.add('stage-on');

    Stage.api = {
      intro() { st.introT = 1; },
      setMode(v) { st.modeT = v; if (!st.running) { st.mode = v; draw(0); } },
      setP1(v) { st.p1T = v; if (!st.running) { st.p1 = v; if (custom && custom.rewarm) custom.rewarm(); draw(0); } },
      state: st,
      redraw() { if (!st.running) draw(0); },
    };
    return Stage.api;
  };
})();
