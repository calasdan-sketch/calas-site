/* papers.js — calasautomations.com home: a night of loose paperwork.
   Sheets drift and tumble in the dark; as you scroll they are dealt down onto a table, each landing
   with a soft contact shadow, and checked off one by one. WebGL2, two instanced draws, no libraries.
   The motion runs on the CPU (under 100 sheets) so the sheets can be sorted back to front, which lets
   near and far sheets fall softly out of focus. Nothing is allocated per frame. */
(() => {
  'use strict';
  const VS = `#version 300 es
in vec2 aP;
in vec3 iPos; in vec4 iRot; in vec4 iData; in float iLand;
uniform mat4 uProj, uView;
uniform vec2 uSize;
uniform float uTime, uShadow, uTableY;
out vec2 vUv; out vec3 vN; out vec3 vW; out vec4 vD; out float vLand;
vec3 qrot(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
void main(){
  vUv = aP + .5; vD = iData; vLand = iLand;
  if (uShadow > .5) {                                   /* the sheet's shadow, flat on the table */
    float spread = 1. + .55*(1. - iLand);
    vec3 wp = vec3(iPos.x + aP.x*uSize.x*spread + .05, uTableY, iPos.z - aP.y*uSize.y*spread + .07);
    vN = vec3(0., 1., 0.); vW = wp;
    gl_Position = uProj*(uView*vec4(wp, 1.));
    return;
  }
  float b = iData.z;
  vec3 p = vec3(aP*uSize, 0.);
  p.z += b*(aP.x*aP.x - .25)*.42 + b*.05*sin(aP.y*3.1 + uTime*1.4 + iData.x*30.)*aP.x;
  vec3 n = normalize(vec3(-b*2.*aP.x*.42/uSize.x, 0., 1.));
  vec3 wp = qrot(iRot, p) + iPos;
  vN = qrot(iRot, n); vW = wp;
  gl_Position = uProj*(uView*vec4(wp, 1.));
}`;
  const FS = `#version 300 es
precision highp float;
in vec2 vUv; in vec3 vN; in vec3 vW; in vec4 vD; in float vLand;
uniform vec3 uCam; uniform vec2 uSize; uniform float uTime, uDim, uShadow, uSafeK, uKind; uniform vec4 uSafe;
out vec4 o;
float h(float n){ return fract(sin(n*12.9898)*43758.5453); }
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3. - 2.*f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), u.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), u.x), u.y); }
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba*clamp(dot(pa, ba)/dot(ba, ba), 0., 1.)); }
float rbox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main(){
  vec2 p = (vUv - .5)*uSize;
  if (uShadow > .5) {
    float d = rbox(p, uSize*.5, .06);
    float soft = .07 + .3*(1. - vLand);
    float a = (1. - smoothstep(-soft, soft*.6, d))*.5*vLand*vLand;
    float depth = length(uCam - vW);
    a *= 1. - smoothstep(9., 26., depth);
    o = vec4(0., 0., 0., a*uDim);
    return;
  }
  float seed = vD.x, check = vD.y, blur = vD.w;
  float d = rbox(p, uSize*.5, .035);
  if (uKind > .5) {                                     /* a receipt: torn, zigzag top and bottom edges */
    float zz = abs(fract(p.x/.05 + seed*7.) - .5)*.05;
    d = max(abs(p.x) - uSize.x*.5, abs(p.y) - (uSize.y*.5 - .03 + zz));
  }
  float aa = fwidth(d)*1.2 + blur*.16;
  float a = 1. - smoothstep(-aa, aa*.4 + 1e-4, d);
  if (a < .004) discard;
  bool front = gl_FrontFacing;
  vec2 uv = vUv;
  float cv = (1. - blur*.9)*(front ? 1. : 0.);
  float kind = floor(h(seed*7.3)*3.);
  float mx = .11;
  float hdW = .22 + .3*h(seed*3.1);
  float hb = step(.845, uv.y)*step(uv.y, .885)*step(mx, uv.x)*step(uv.x, mx + hdW);
  float t2 = step(.8, uv.y)*step(uv.y, .815)*step(mx, uv.x)*step(uv.x, mx + .16);
  float rows = kind == 1. ? 9. : 13.;
  float y0 = .14, y1 = .74;
  float ry = (uv.y - y0)/(y1 - y0)*rows, ri = floor(ry), rf = fract(ry);
  float inBody = step(y0, uv.y)*step(uv.y, y1);
  float len = (ri == 0. && kind != 1.) ? .4 : .5 + .45*h(seed*5. + ri*3.7);
  float line = inBody*step(.38, rf)*step(rf, .62)*step(mx, uv.x)*step(uv.x, mx + len*(1. - 2.*mx));
  float lod = smoothstep(.22, .6, fwidth(ry));
  if (kind == 1.) {
    float rule = inBody*step(.94, rf)*step(mx, uv.x)*step(uv.x, 1. - mx);
    float c2 = inBody*step(.38, rf)*step(rf, .62)*step(.7, uv.x)*step(uv.x, .89);
    line = max(line*step(uv.x, .55), max(rule*.6, c2));
  }
  if (kind == 2.) {
    line *= step(.32, uv.y);
    line = max(line, step(.2, uv.y)*step(uv.y, .21)*step(mx, uv.x)*step(uv.x, .55));
  }
  float rInk = 0., rDark = 0.;
  if (uKind > .5) {
    float cx = .14;
    float title = step(.875, uv.y)*step(uv.y, .905)*step(.3, uv.x)*step(uv.x, .7);
    float addr = step(.848, uv.y)*step(uv.y, .86)*step(.36, uv.x)*step(uv.x, .64);
    float dash = step(.5, fract(uv.x*26.))*step(cx, uv.x)*step(uv.x, 1. - cx);
    float sep = (step(.818, uv.y)*step(uv.y, .823) + step(.318, uv.y)*step(uv.y, .323))*dash;
    float ry = (uv.y - .35)/(.79 - .35)*9., ri = floor(ry), rf = fract(ry);
    float inB = step(.35, uv.y)*step(uv.y, .79);
    float ll = .22 + .3*h(seed*5. + ri*3.7);
    float item = inB*step(.38, rf)*step(rf, .64)*step(cx, uv.x)*step(uv.x, cx + ll);
    float price = inB*step(.38, rf)*step(rf, .64)*step(.7, uv.x)*step(uv.x, 1. - cx);
    float tot = step(.255, uv.y)*step(uv.y, .29)*(step(cx, uv.x)*step(uv.x, .36) + step(.6, uv.x)*step(uv.x, 1. - cx));
    float bars = step(.085, uv.y)*step(uv.y, .165)*step(.22, uv.x)*step(uv.x, .78)*step(.42, h(floor(uv.x*80.) + seed*3.));
    float rl = smoothstep(.2, .55, fwidth(ry));
    rInk = max(max(item, price)*(1. - rl), max(addr, sep));
    rDark = max(max(title, tot), bars);
    hb = 0.; line = 0.; t2 = 0.; inBody = 0.;
  }
  vec3 N = normalize(front ? vN : -vN);
  vec3 L = normalize(vec3(-.45, .75, .55));
  vec3 V = normalize(uCam - vW);
  float lam = max(dot(N, L), 0.);
  float spec = pow(max(dot(reflect(-L, N), V), 0.), 24.)*.16;
  float rim = pow(1. - max(dot(N, V), 0.), 3.);
  /* paper: fibres and a little tooth, under a warm key light and a cool fill */
  float fib = vn(uv*vec2(140., 34.) + seed*40.)*.55 + vn(uv*vec2(36., 290.) + seed*13.)*.45;
  vec3 paper = vec3(.95, .955, .962)*(.93 + .07*h(seed*11.))*(.965 + .05*fib);
  vec3 col = paper*(vec3(.52, .56, .62) + vec3(.5, .46, .4)*lam);
  col = mix(col, vec3(.083, .373, .529), hb*cv*.95);
  col = mix(col, vec3(.42, .47, .52), max(line*.5*(1. - lod), t2*.6)*cv);
  col = mix(col, vec3(.42, .47, .52), inBody*step(mx, uv.x)*step(uv.x, 1. - mx)*lod*.13*cv);
  col = mix(col, vec3(.45, .49, .53), rInk*.6*cv);
  col = mix(col, vec3(.16, .2, .25), rDark*.85*cv);
  vec2 cp = (uv - (uKind > .5 ? vec2(.74, .43) : vec2(.79, .16)))*vec2(uSize.x/uSize.y, 1.);
  float r = length(cp);
  float ring = smoothstep(.01, .0, abs(r - .07) - .004);
  float tk = min(seg(cp, vec2(-.032, .002), vec2(-.008, -.024)), seg(cp, vec2(-.008, -.024), vec2(.036, .03)));
  float stamp = max(ring, smoothstep(.009, .0, tk - .004))*smoothstep(0., .6, check)*cv;
  col = mix(col, vec3(.37, .70, .87), stamp);
  col = mix(col, col*vec3(.93, .97, 1.), check*.5*cv);
  col += spec + vec3(.37, .70, .87)*rim*.26;
  if (!front) col *= vec3(.72, .78, .85);
  float depth = length(uCam - vW);
  col = mix(col, vec3(.035, .14, .215), smoothstep(9., 28., depth)*.88);
  col *= uDim;
  /* behind the hero words the sheets sink back into the night, so the text keeps its contrast */
  vec2 fc = gl_FragCoord.xy;
  float inX = smoothstep(uSafe.x - 70., uSafe.x + 10., fc.x)*(1. - smoothstep(uSafe.z - 10., uSafe.z + 90., fc.x));
  float inY = smoothstep(uSafe.y - 70., uSafe.y + 10., fc.y)*(1. - smoothstep(uSafe.w - 10., uSafe.w + 70., fc.y));
  float safe = inX*inY*uSafeK;
  a *= 1. - .62*safe; col *= 1. - .5*safe;
  o = vec4(col*a, a);
}`;

  function compile(gl, type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('[papers]', gl.getShaderInfoLog(s)); return null; }
    return s;
  }
  /* quaternion helpers write into the array they are given */
  function qAxis(o, ax, ay, az, ang) { const l = Math.hypot(ax, ay, az) || 1, s = Math.sin(ang / 2); o[0] = ax / l * s; o[1] = ay / l * s; o[2] = az / l * s; o[3] = Math.cos(ang / 2); return o; }
  function qMul(o, a, b) {
    const x = a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], y = a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      z = a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], w = a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2];
    o[0] = x; o[1] = y; o[2] = z; o[3] = w; return o;
  }
  function qSlerp(o, a, b, t) {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], sg = 1;
    if (d < 0) { d = -d; sg = -1; }
    let wa, wb;
    if (d > 0.9995) { wa = 1 - t; wb = t * sg; }
    else { const th = Math.acos(d), s = Math.sin(th); wa = Math.sin((1 - t) * th) / s; wb = Math.sin(t * th) / s * sg; }
    for (let i = 0; i < 4; i++) o[i] = a[i] * wa + b[i] * wb;
    const l = Math.hypot(o[0], o[1], o[2], o[3]) || 1; for (let i = 0; i < 4; i++) o[i] /= l;
    return o;
  }
  const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function perspective(m, fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2); m.fill(0);
    m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f); return m;
  }
  function lookAt(m, e, c) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2]; let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = zz, xz = -zx; l = Math.hypot(xx, xz) || 1; xx /= l; xz /= l;
    const yx = zy * xz, yy = zz * xx - zx * xz, yz = -zy * xx;
    m[0] = xx; m[1] = yx; m[2] = zx; m[3] = 0; m[4] = 0; m[5] = yy; m[6] = zy; m[7] = 0; m[8] = xz; m[9] = yz; m[10] = zz; m[11] = 0;
    m[12] = -(xx * e[0] + xz * e[2]); m[13] = -(yx * e[0] + yy * e[1] + yz * e[2]); m[14] = -(zx * e[0] + zy * e[1] + zz * e[2]); m[15] = 1;
    return m;
  }

  function start(canvas, opts) {
    opts = opts || {};
    let gl = null;
    try { gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, depth: false, stencil: false, powerPreference: 'default', failIfMajorPerformanceCaveat: !window.CM_FORCE_GL }); } catch (e) { gl = null; }
    if (!gl) return null;
    const vs = compile(gl, gl.VERTEX_SHADER, VS), fs = compile(gl, gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return null;
    const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs);
    gl.bindAttribLocation(pr, 0, 'aP'); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn('[papers]', gl.getProgramInfoLog(pr)); return null; }
    gl.useProgram(pr);
    const U = {}; ['uProj', 'uView', 'uSize', 'uTime', 'uCam', 'uDim', 'uShadow', 'uTableY', 'uSafe', 'uSafeK', 'uKind'].forEach((k) => { U[k] = gl.getUniformLocation(pr, k); });

    const SX = 10, SY = 14, verts = [], idx = [];
    for (let j = 0; j <= SY; j++) for (let i = 0; i <= SX; i++) verts.push(i / SX - 0.5, j / SY - 0.5);
    for (let j = 0; j < SY; j++) for (let i = 0; i < SX; i++) { const a = j * (SX + 1) + i, b = a + 1, c = a + SX + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);

    const mobile = !!opts.mobile;
    const N = mobile ? 56 : 96;
    const STRIDE = 12;
    const inst = new Float32Array(N * STRIDE), sorted = new Float32Array(N * STRIDE);
    const ibuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ibuf); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
    [['iPos', 3, 0], ['iRot', 4, 3], ['iData', 4, 7], ['iLand', 1, 11]].forEach(([name, size, off]) => {
      const l = gl.getAttribLocation(pr, name); if (l < 0) return;
      gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, STRIDE * 4, off * 4); gl.vertexAttribDivisor(l, 1);
    });
    gl.bindVertexArray(null);

    let rs = 7;
    const rnd = () => { rs = (rs * 16807) % 2147483647; return (rs - 1) / 2147483646; };
    const receipt = opts.kind === 'receipt';
    const W = receipt ? 0.5 : 0.86, H = receipt ? 1.3 : 1.12, TABLE_Y = -1.43;
    const COLS = receipt ? (mobile ? 12 : 18) : (mobile ? 8 : 12);
    const sheets = [];
    for (let i = 0; i < N; i++) {
      const s = { r: [rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd()], qa: [0, 0, 0, 1], q: [0, 0, 0, 1], spinQ: [0, 0, 0, 1] };
      s.axis = [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5];
      s.spin = (0.08 + 0.22 * rnd()) * (rnd() < 0.5 ? -1 : 1);
      s.q0 = qAxis([0, 0, 0, 1], rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, rnd() * Math.PI * 2);
      s.bend = 0.25 + 0.5 * rnd();
      const c = i % COLS, rw = Math.floor(i / COLS), rowsN = Math.ceil(N / COLS);
      const gapX = receipt ? 0.12 : 0.2, gapZ = receipt ? 0.3 : 0.24;
      s.gx = (c - (COLS - 1) / 2) * (W + gapX) + (rnd() - 0.5) * 0.06;
      s.gz = -rw * (H + gapZ) + (rowsN - 1) * (H + gapZ) * 0.22;
      s.gr = rw / Math.max(1, rowsN - 1);
      s.gc = c / Math.max(1, COLS - 1);
      s.delay = 0.45 * rnd() + 0.25 * s.gr;
      s.px = 0; s.py = 0;
      sheets.push(s);
    }
    const flatQ = qAxis([0, 0, 0, 1], 1, 0, 0, -Math.PI / 2);
    const order = new Array(N).fill(0).map((_, i) => i);
    const depth = new Float32Array(N);
    const proj = new Float32Array(16), view = new Float32Array(16);
    const cam = [0, 0, 10], tgt = [0, 0, 0];

    const st = { order: 0, exit: 0, reprise: 0, intro: opts.still ? 1 : 0, mx: 0, my: 0, tmx: 0, tmy: 0, t: opts.still ? 9 : 0, dim: 1, safe: null, safeK: 0,
      running: false, visible: true, lost: false, raf: 0, w: 0, h: 0, q: 1 };
    function resize() {
      const cw = canvas.clientWidth || innerWidth, ch = canvas.clientHeight || innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 2 : 1.75) * st.q;
      const w = Math.max(2, Math.round(cw * dpr)), h = Math.max(2, Math.round(ch * dpr));
      if (w !== st.w || h !== st.h) { st.w = canvas.width = w; st.h = canvas.height = h; }
    }
    function frame(dt) {
      if (st.lost) return;
      resize();
      const asp = st.w / st.h, fov = (mobile ? 50 : 35) * Math.PI / 180, th = Math.tan(fov / 2);
      st.mx += (st.tmx - st.mx) * Math.min(1, dt * 3); st.my += (st.tmy - st.my) * Math.min(1, dt * 3);
      const ex = st.exit, oo = Math.max(st.order, st.reprise), ce = smooth(oo), ie = smooth(st.intro);
      /* camera: pulls in through the storm on arrival, then rises to look down on the table */
      cam[0] = st.mx * 0.5 * (1 - ce * 0.6); cam[1] = -st.my * 0.35 + ce * 4.4 + ex * 2.2 + (1 - ie) * 1.2; cam[2] = 10 - ce * 1.6 + ex * 1.5 + (1 - ie) * 7;
      tgt[0] = st.mx * 0.2; tgt[1] = ce * (mobile ? -0.2 : 0.9) - ex * 1.2; tgt[2] = ce * -3.4;
      lookAt(view, cam, tgt); perspective(proj, fov, asp, 0.1, 80);
      let fx = tgt[0] - cam[0], fy = tgt[1] - cam[1], fz = tgt[2] - cam[2]; const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
      const focus = 10.5 - ce * 0.5 + (1 - ie) * 7;
      const t = st.t;
      const px = st.mx * th * 10 * asp, py = st.my * th * 10;
      for (let i = 0; i < N; i++) {
        const s = sheets[i], r = s.r;
        const z = 2.5 - r[2] * 15;
        const hw = (10 - z) * th * asp, hh = (10 - z) * th;
        let x, y;
        if (mobile) {                                         /* phone: the storm lives above the words */
          x = (r[0] - 0.5) * 2.1 * hw;
          y = (0.12 + 0.6 * r[1]) * hh;
        } else if (z < -7) {                                  /* only the far, hazy ones drift behind the words */
          x = (r[0] * 2 - 1) * hw * 1.05; y = (r[1] - 0.5) * 1.9 * hh;
        } else {                                              /* the rest stay right of the headline and below the menu */
          x = (0.16 + r[0] * 1.08) * hw; y = (r[1] - 0.55) * 1.7 * hh;
        }
        x += Math.sin(t * 0.11 * (0.5 + r[3]) + r[4] * 6.283) * 0.7;
        y += Math.cos(t * 0.09 * (0.5 + r[4]) + r[5] * 6.283) * 0.55 + Math.sin(t * 0.21 + r[6] * 9) * 0.12;
        const dx = x - px, dy = y - py, dd = dx * dx + dy * dy;
        const near = clamp(1 - Math.abs(z) / 6, 0, 1);
        const f = Math.exp(-dd / 3.2) * 1.6 * near * (1 - oo);
        const pl = Math.sqrt(dd) || 1;
        s.px += ((dx / pl) * f - s.px) * Math.min(1, dt * 4);
        s.py += ((dy / pl) * f - s.py) * Math.min(1, dt * 4);
        x += s.px; y += s.py;
        qMul(s.qa, qAxis(s.spinQ, s.axis[0], s.axis[1], s.axis[2], t * s.spin + r[7] * 6.283), s.q0);
        const k = smooth(clamp((oo * 1.55 - s.delay) / 0.62, 0, 1));
        const lift = Math.sin(k * Math.PI) * 1.3;
        const gx = s.gx, gy = TABLE_Y + 0.03 + lift * 0.6, gz = s.gz - 2.2;
        const P0 = x + (gx - x) * k, P1 = y + (gy - y) * k + lift * (1 - k) * 0.4, P2 = z + (gz - z) * k;
        qSlerp(s.q, s.qa, flatQ, k);
        let chk = clamp((oo * 1.8 - 1.0 - s.gr * 0.45 - s.gc * 0.2) * 3, 0, 1);
        if (k < 0.98) chk = 0;
        const dep = (P0 - cam[0]) * fx + (P1 - cam[1]) * fy + (P2 - cam[2]) * fz;
        depth[i] = dep;
        const blur = clamp((Math.abs(dep - focus) - 1.8) / (dep < focus ? 2.8 : 9), 0, 1) * (1 - k * 0.7);
        const b = i * STRIDE;
        inst[b] = P0; inst[b + 1] = P1; inst[b + 2] = P2;
        inst[b + 3] = s.q[0]; inst[b + 4] = s.q[1]; inst[b + 5] = s.q[2]; inst[b + 6] = s.q[3];
        inst[b + 7] = r[0] + i * 0.013; inst[b + 8] = chk; inst[b + 9] = s.bend * (1 - k * 0.85); inst[b + 10] = blur;
        inst[b + 11] = k > 0.35 ? smooth((k - 0.35) / 0.65) : 0;
      }
      order.sort((a, b) => depth[b] - depth[a]);
      for (let i = 0; i < N; i++) sorted.set(inst.subarray(order[i] * STRIDE, order[i] * STRIDE + STRIDE), i * STRIDE);
      gl.viewport(0, 0, st.w, st.h);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(pr);
      gl.uniformMatrix4fv(U.uProj, false, proj); gl.uniformMatrix4fv(U.uView, false, view);
      gl.uniform2f(U.uSize, W, H); gl.uniform1f(U.uTime, t); gl.uniform3f(U.uCam, cam[0], cam[1], cam[2]);
      gl.uniform1f(U.uDim, st.dim); gl.uniform1f(U.uTableY, TABLE_Y); gl.uniform1f(U.uKind, receipt ? 1 : 0);
      if (st.safe) {                                          /* the words' box, in canvas pixels, y from the bottom */
        const k = st.w / (canvas.clientWidth || innerWidth), sf = st.safe;
        gl.uniform4f(U.uSafe, sf[0] * k, st.h - sf[3] * k, sf[2] * k, st.h - sf[1] * k); gl.uniform1f(U.uSafeK, st.safeK);
      } else gl.uniform1f(U.uSafeK, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, ibuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sorted);
      gl.bindVertexArray(vao);
      if (oo > 0.02) { gl.uniform1f(U.uShadow, 1); gl.drawElementsInstanced(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0, N); }
      gl.uniform1f(U.uShadow, 0); gl.drawElementsInstanced(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0, N);
      gl.bindVertexArray(null);
    }
    /* pacing: at most about 60 frames a second whatever the screen's rate, with an even cadence; load is judged
       from the browser's own frame callbacks against the screen's interval, so a 75 or 90 Hz screen is not mistaken for a slow one */
    let last = 0, lastDraw = 0, cbLast = 0, cbAvg = 16.7, minIv = 100, judged = 0, warm = 0;
    function tick(now) {
      st.raf = requestAnimationFrame(tick);
      const iv = cbLast ? now - cbLast : 16.7; cbLast = now;
      if (iv > 2 && iv < 250) { cbAvg += (iv - cbAvg) * 0.08; minIv = Math.min(minIv * 1.002, iv); }
      const since = now - lastDraw;
      if (since < 15.5) return;
      lastDraw = now - (since < 33 ? since % 16.67 : 0);
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      st.t += dt;
      frame(dt);
      if (++warm < 60) return;                                /* ignore the first second: fonts and layout still settling */
      if (++judged >= 45) {                                   /* frames arriving late: fewer pixels; room again: back up */
        judged = 0;
        if (cbAvg > Math.max(minIv * 1.5, 21) && st.q > 0.55) st.q *= 0.85;
        else if (cbAvg < minIv * 1.12 && st.q < 1) st.q = Math.min(1, st.q * 1.1);
      }
    }
    const api = {
      set(v) { Object.assign(st, v); if (!st.running && st.visible) frame(0); },
      pointer(x, y) { st.tmx = x; st.tmy = y; },
      visible(on) { st.visible = !!on; if (!on) api.pause(); },
      play() { if (window.CM_MOTION_OFF || st.running || opts.still || st.lost || !st.visible) return; st.running = true; last = 0; lastDraw = 0; cbLast = 0; st.raf = requestAnimationFrame(tick); },
      pause() { st.running = false; cancelAnimationFrame(st.raf); },
      draw() { frame(0); },
      destroy() {
        api.pause(); st.lost = true;
        removeEventListener('resize', onResize);
        const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
      },
      state: st,
    };
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); st.lost = true; api.pause(); document.documentElement.classList.add('no-webgl'); });
    const onResize = () => { if (!st.running && st.visible && !st.lost) frame(0); };
    addEventListener('resize', onResize);
    frame(0);
    return api;
  }
  window.CalasPapers = { start };
})();
