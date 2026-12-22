/* Calas motion · Stage (2026-12-21)
   One WebGL2 canvas inside a page's hero. A scene registers a fragment shader; the stage owns timing,
   pointer, scroll, the focus point (the hero's sample card), the text column edge, adaptive resolution,
   a 60 fps cap, pausing when the hero is off screen or the tab is hidden, and a still frame for reduced motion. */
(() => {
  'use strict';
  const scenes = {};
  const Stage = { register(name, def) { scenes[name] = def; }, api: null };
  window.CalasStage = Stage;

  const HEAD = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform float uScroll; uniform float uIntro;
uniform vec2 uFocus; uniform vec4 uBox; uniform float uMobile;
out vec4 outColor;
#define PI 3.14159265
#define TAU 6.2831853
#define S(a,b,x) smoothstep(a,b,x)
const vec3 DEEP = vec3(.024,.094,.165);
const vec3 NIGHT = vec3(.043,.180,.271);
const vec3 BLUE = vec3(.082,.373,.529);
const vec3 SKY = vec3(.486,.769,.918);
const vec3 GOLD = vec3(.941,.757,.443);
const vec3 ICE = vec3(.788,.863,.910);
float sq(float x){ return x*x; }
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.03+vec2(17.1,9.2); a*=.5; } return s; }
float fbm3(vec2 p){ float a=.5, s=0.; for(int i=0;i<3;i++){ s+=a*vnoise(p); p=p*2.03+vec2(17.1,9.2); a*=.5; } return s; }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float segD(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
/* the night every scene sits on: deep at the top, a little lift toward the lower right */
vec3 night(vec2 uv){
  vec3 c = mix(NIGHT*1.05, DEEP, S(.0,1.,uv.y));
  c += BLUE*.10*exp(-3.2*length((uv-vec2(.78,.38))*vec2(1.6,1.)));
  return c;
}
/* how much the scene may show at this pixel: quieter behind the hero's words (uBox: their box in uv, y up) */
float copyDim(vec2 uv, float k){
  k = mix(k, 1., uMobile*.3);
  float inX = S(uBox.x - .2, uBox.x + .02, uv.x)*(1. - S(uBox.z - .06, uBox.z + .22, uv.x));
  float inY = S(uBox.y - .18, uBox.y + .04, uv.y)*(1. - S(uBox.w - .04, uBox.w + .16, uv.y));
  return mix(1., k, inX*inY);
}
vec3 finish(vec3 c, vec2 uv, vec2 fc){
  c *= mix(.78, 1., 1. - S(.45, 1.25, length((uv-.5)*vec2(1.25,1.))));
  c += (h21(fc + fract(uTime*7.13)*91.7) - .5) * .022;
  return max(c, 0.);
}
`;
  const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* start compiling and linking without asking for the result, so a driver that compiles in the background
     (KHR_parallel_shader_compile) never blocks the page; finish() asks once the work is done */
  function link(gl, frag) {
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const v = mk(gl.VERTEX_SHADER, VERT), f = mk(gl.FRAGMENT_SHADER, HEAD + frag);
    const p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    return { p, v, f };
  }
  function finish(gl, k) {
    if (!gl.getProgramParameter(k.p, gl.LINK_STATUS)) {
      if (!gl.getShaderParameter(k.f, gl.COMPILE_STATUS)) console.warn('[stage] shader error\n' + gl.getShaderInfoLog(k.f));
      else console.warn('[stage] link error ' + gl.getProgramInfoLog(k.p));
      return null;
    }
    const u = {}; const n = gl.getProgramParameter(k.p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(k.p, i); u[info.name] = gl.getUniformLocation(k.p, info.name); }
    return { p: k.p, u };
  }

  /* opts: canvas, scene, zone (element whose visibility runs the loop), focusEl, textBox() -> [l,t,r,b] in client px, still, keep, scale */
  Stage.start = function start(opts) {
    const def = scenes[opts.scene], canvas = opts.canvas;
    if (!def || !canvas) return null;
    let gl = null;
    try { gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'default', preserveDrawingBuffer: !!opts.keep, failIfMajorPerformanceCaveat: !window.CM_FORCE_GL }); } catch (e) { gl = null; }
    if (!gl) return null;
    const pending = link(gl, def.frag);
    let prog = null;
    canvas.style.opacity = '0';                    /* shown with its first frame, so it never flashes black */

    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const mobile = matchMedia('(max-width: 760px)').matches;
    const st = {
      time: def.still || 7, mouse: [0, 0], mouseT: [0, 0], scroll: 0, intro: opts.still ? 1 : 0, introT: opts.still ? 1 : 0,
      focus: def.focus ? def.focus.slice() : [0.72, 0.5], box: [0, 0, 0, 0], w: 0, h: 0, running: false, visible: true, lost: false,
      scale: (opts.scale || def.scale || 1) * (mobile ? (def.mobileScale || 0.8) : 1), frames: 0, acc: 0, raf: 0, n: 0,
      mobile, gaveUp: false,
    };
    st.base = st.scale;
    const maxDpr = mobile ? 2 : 1.5;

    function measure() {
      const r = canvas.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      if (opts.focusEl) {
        const f = opts.focusEl.getBoundingClientRect();
        if (f.width > 0) st.focus = [clamp((f.left + f.width / 2 - r.left) / r.width, -0.2, 1.2), clamp(1 - (f.top + f.height / 2 - r.top) / r.height, -0.2, 1.2)];
      }
      const b = opts.textBox ? opts.textBox() : null;
      st.box = b ? [(b[0] - r.left) / r.width, 1 - (b[3] - r.top) / r.height, (b[2] - r.left) / r.width, 1 - (b[1] - r.top) / r.height] : [0, 0, 0, 0];
    }
    function resize() {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr) * st.scale;
      const w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr));
      measure();
      if (w === st.w && h === st.h) return;
      st.w = canvas.width = w; st.h = canvas.height = h;
      draw();
    }
    function draw() {
      if (!prog) return;
      const u = prog.u;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, st.w, st.h); gl.useProgram(prog.p);
      u.uRes && gl.uniform2f(u.uRes, st.w, st.h);
      u.uTime && gl.uniform1f(u.uTime, st.time);
      u.uMouse && gl.uniform2f(u.uMouse, st.mouse[0], st.mouse[1]);
      u.uScroll && gl.uniform1f(u.uScroll, st.scroll);
      u.uIntro && gl.uniform1f(u.uIntro, st.intro);
      u.uFocus && gl.uniform2f(u.uFocus, st.focus[0], st.focus[1]);
      u.uBox && gl.uniform4f(u.uBox, st.box[0], st.box[1], st.box[2], st.box[3]);
      u.uMobile && gl.uniform1f(u.uMobile, mobile ? 1 : 0);
      if (def.update) def.update(gl, u, st);
      gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    /* pacing: at most about 60 frames a second whatever the screen's rate (75, 90, 120 Hz...), keeping an even cadence.
       Load is judged from the browser's own frame callbacks against the screen's interval, not from the capped rate. */
    let last = 0, lastDraw = 0, cbLast = 0, cbAvg = 16.7, minIv = 100, judged = 0, slowMs = 0;
    function tick(now) {
      st.raf = requestAnimationFrame(tick);
      const iv = cbLast ? now - cbLast : 16.7; cbLast = now;
      if (iv > 2 && iv < 250) { cbAvg += (iv - cbAvg) * 0.08; minIv = Math.min(minIv * 1.002, iv); }
      if (st.scale <= 0.46 && cbAvg > 33) slowMs += Math.min(iv, 250); else slowMs = 0;
      if (slowMs > 3000) { pause(); st.gaveUp = true; st.intro = st.introT = 1; draw(); return; }
      const since = now - lastDraw;
      if (since < 15.5) return;
      lastDraw = now - (since < 33 ? since % 16.67 : 0);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now;
      st.time += dt;
      const k = 1 - Math.pow(0.002, dt);
      st.mouse[0] += (st.mouseT[0] - st.mouse[0]) * k; st.mouse[1] += (st.mouseT[1] - st.mouse[1]) * k;
      if (st.introT > st.intro) st.intro = Math.min(st.introT, st.intro + dt / (def.introDur || 2.4));
      if (++st.n % 30 === 0) measure();
      draw();
      /* adaptive resolution: fewer pixels when frames arrive late, more again when there is room */
      if (++judged >= 45) {
        judged = 0;
        const slow = cbAvg > Math.max(minIv * 1.5, 21), roomy = cbAvg < minIv * 1.12;
        if (slow && st.scale > 0.45) { st.scale *= 0.85; resize(); }
        else if (roomy && st.scale < st.base) { st.scale = Math.min(st.base, st.scale * 1.08); resize(); }
      }
    }
    function play() { if (!prog || st.lost || st.gaveUp || window.CM_MOTION_OFF || st.running || opts.still || !st.visible || document.hidden) return; st.running = true; last = 0; lastDraw = 0; cbLast = 0; st.raf = requestAnimationFrame(tick); }
    function pause() { st.running = false; cancelAnimationFrame(st.raf); }
    const sync = () => (st.visible && !document.hidden) ? play() : pause();

    let io = null;
    if (opts.zone && 'IntersectionObserver' in window) {
      io = new IntersectionObserver((es) => { st.visible = es[es.length - 1].isIntersecting; sync(); }, { rootMargin: '8% 0px' });
      io.observe(opts.zone);
    }
    document.addEventListener('visibilitychange', sync);
    let rt = 0;
    const onResize = () => { clearTimeout(rt); rt = setTimeout(() => { resize(); if (!st.running && !st.lost) draw(); }, 120); };
    addEventListener('resize', onResize);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); st.lost = true; pause(); document.documentElement.classList.add('no-webgl'); });

    resize();

    Stage.api = {
      state: st,
      set(v) { Object.assign(st, v); if (!st.running && !st.lost) draw(); },
      pointer(x, y) { st.mouseT = [x, y]; },
      intro() { st.introT = 1; if (!st.running && !st.lost) { st.intro = 1; draw(); } },
      play, pause, draw, resize, measure, ready: () => !!prog,
      destroy() {
        pause(); st.lost = true;
        if (io) io.disconnect();
        document.removeEventListener('visibilitychange', sync);
        removeEventListener('resize', onResize);
        const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
      },
    };
    /* the program is ready: first frame, then run (or report failure so the page keeps its still hero) */
    function ready() {
      if (st.lost) return;
      prog = finish(gl, pending);
      if (!prog) { st.lost = true; if (opts.onFail) opts.onFail(); return; }
      resize(); draw(); canvas.style.opacity = ''; play();
    }
    const par = gl.getExtension('KHR_parallel_shader_compile');
    if (par) { const poll = () => { if (st.lost) return; if (gl.getProgramParameter(pending.p, par.COMPLETION_STATUS_KHR)) ready(); else requestAnimationFrame(poll); }; requestAnimationFrame(poll); }
    else ready();
    return Stage.api;
  };
})();
