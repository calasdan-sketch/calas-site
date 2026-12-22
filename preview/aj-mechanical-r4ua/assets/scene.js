/* A&J Mechanical · "Heat, moving": a real-time fluid simulation of hot and cold water in a hydronic loop.
   The hero thermostat sets the mix. Drag through it to stir. Rendered with a chrome sheen like the A&J badge. */
(() => {
  Stage.register('aj', {
    colors: ['#17181b', '#212327', '#c8102e', '#2b6fd6', '#f2f2f2'],
    scale: 1, mobileScale: 0.8, still: 3, introDur: 2.0, p1: 0.5,
    custom(st) {
      const gl = st.gl;
      if (!gl.getExtension('EXT_color_buffer_float')) return null;
      gl.getExtension('OES_texture_float_linear');
      const VS = `#version 300 es
in vec2 p; out vec2 vUv; out vec2 vL; out vec2 vR; out vec2 vT; out vec2 vB; uniform vec2 texel;
void main(){ vUv = p*.5 + .5; vL = vUv - vec2(texel.x, 0.); vR = vUv + vec2(texel.x, 0.); vT = vUv + vec2(0., texel.y); vB = vUv - vec2(0., texel.y); gl_Position = vec4(p, 0., 1.); }`;
      const FH = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 vUv; in vec2 vL; in vec2 vR; in vec2 vT; in vec2 vB; out vec4 o;
`;
      const mk = (fs) => {
        const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) { console.warn('[aj] ' + gl.getShaderInfoLog(x)); return null; } return x; };
        const v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FH + fs); if (!v || !f) return null;
        const p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
        const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
        for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
        return { p, u };
      };
      const P = {
        splat: mk(`uniform sampler2D uT; uniform float aspect; uniform vec3 color; uniform vec2 point; uniform float radius;
void main(){ vec2 d = vUv - point; d.x *= aspect; vec3 s = exp(-dot(d,d)/radius)*color; o = vec4(texture(uT, vUv).xyz + s, 1.); }`),
        advect: mk(`uniform sampler2D uV; uniform sampler2D uS; uniform vec2 vtexel; uniform float dt; uniform float diss;
void main(){ vec2 c = vUv - dt*texture(uV, vUv).xy*vtexel; o = texture(uS, c)/(1. + diss*dt); }`),
        div: mk(`uniform sampler2D uV;
void main(){ float L = texture(uV, vL).x, R = texture(uV, vR).x, T = texture(uV, vT).y, B = texture(uV, vB).y; vec2 C = texture(uV, vUv).xy;
 if (vL.x < 0.) L = -C.x; if (vR.x > 1.) R = -C.x; if (vT.y > 1.) T = -C.y; if (vB.y < 0.) B = -C.y; o = vec4(.5*(R - L + T - B), 0., 0., 1.); }`),
        curl: mk(`uniform sampler2D uV;
void main(){ float L = texture(uV, vL).y, R = texture(uV, vR).y, T = texture(uV, vT).x, B = texture(uV, vB).x; o = vec4(.5*(R - L - T + B), 0., 0., 1.); }`),
        vort: mk(`uniform sampler2D uV; uniform sampler2D uC; uniform float curl; uniform float dt;
void main(){ float L = texture(uC, vL).x, R = texture(uC, vR).x, T = texture(uC, vT).x, B = texture(uC, vB).x, C = texture(uC, vUv).x;
 vec2 f = .5*vec2(abs(T) - abs(B), abs(R) - abs(L)); f /= length(f) + 1e-4; f *= curl*C; f.y *= -1.;
 vec2 v = texture(uV, vUv).xy + f*dt; o = vec4(clamp(v, -1000., 1000.), 0., 1.); }`),
        press: mk(`uniform sampler2D uP; uniform sampler2D uD;
void main(){ float L = texture(uP, vL).x, R = texture(uP, vR).x, T = texture(uP, vT).x, B = texture(uP, vB).x, d = texture(uD, vUv).x; o = vec4((L + R + B + T - d)*.25, 0., 0., 1.); }`),
        grad: mk(`uniform sampler2D uP; uniform sampler2D uV;
void main(){ float L = texture(uP, vL).x, R = texture(uP, vR).x, T = texture(uP, vT).x, B = texture(uP, vB).x; vec2 v = texture(uV, vUv).xy - vec2(R - L, T - B); o = vec4(v, 0., 1.); }`),
        fade: mk(`uniform sampler2D uT; uniform float k; void main(){ o = k*texture(uT, vUv); }`),
        show: mk(`uniform sampler2D uD; uniform vec2 res; uniform float time; uniform float warm; uniform float page; uniform float intro;
uniform vec3 c0; uniform vec3 c1;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
float lum(vec2 u){ vec3 c = texture(uD, u).rgb; return dot(c, vec3(.35,.4,.25)); }
vec3 ramp(vec3 d){
  float h = d.r*1.15, c = d.b*1.1;
  vec3 hotc = mix(vec3(.55,.02,.08), vec3(.86,.08,.16), smoothstep(0., .35, h));
  hotc = mix(hotc, vec3(1.,.42,.16), smoothstep(.3, .75, h)); hotc = mix(hotc, vec3(1.,.82,.55), smoothstep(.75, 1.3, h));
  vec3 coldc = mix(vec3(.04,.12,.42), vec3(.13,.4,.92), smoothstep(0., .35, c));
  coldc = mix(coldc, vec3(.42,.8,1.), smoothstep(.35, .85, c)); coldc = mix(coldc, vec3(.85,.96,1.), smoothstep(.85, 1.4, c));
  return hotc*smoothstep(0., .5, h)*min(h*2.2, 1.) + coldc*smoothstep(0., .5, c)*min(c*2.2, 1.);
}
void main(){
  vec2 px = 4./res;
  vec3 d = texture(uD, vUv).rgb;
  float l = dot(d, vec3(.35,.4,.25));
  float lx = lum(vUv + vec2(px.x,0.)) - lum(vUv - vec2(px.x,0.)), ly = lum(vUv + vec2(0.,px.y)) - lum(vUv - vec2(0.,px.y));
  vec3 n = normalize(vec3(-lx*2.2, -ly*2.2, .5));
  vec3 L = normalize(vec3(-.4, .55, .75));
  float spec = pow(max(dot(reflect(-L, n), vec3(0.,0.,1.)), 0.), 40.);
  float rim = pow(1. - n.z, 2.);
  vec2 p = vUv - .5; p.x *= res.x/res.y;
  vec3 bg = mix(c0, c1, smoothstep(-.6, .7, p.y + p.x*.3));
  vec3 g = vec3(0.);
  for (int i=0; i<8; i++){ float a = float(i)*.785 + time*.1; g += texture(uD, vUv + vec2(cos(a), sin(a))*.04).rgb; }
  g /= 8.;
  vec3 col = bg + ramp(d) + ramp(g)*.28;
  col += mix(vec3(.9,.95,1.), vec3(1.,.88,.78), warm) * spec * smoothstep(.04, .3, l) * .75;
  col += vec3(.75,.8,.9) * rim * smoothstep(.04, .35, l) * .25;
  float left = smoothstep(.05, .62, vUv.x);
  col = mix(bg*.92, col, mix(.35, 1., left));
  col *= mix(.55, 1., smoothstep(1.25, .25, length(p*vec2(.8,1.))));
  col *= mix(1., .7, page);
  col = aces(col*1.05);
  col += (h21(gl_FragCoord.xy + fract(time*7.)*91.) - .5)*.022;
  o = vec4(col, 1.);
}`),
      };
      for (const k in P) if (!P[k]) return null;
      const H = gl.HALF_FLOAT, RGBA16F = gl.RGBA16F;
      const make = (w, h, filter) => {
        const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, RGBA16F, w, h, 0, gl.RGBA, H, null);
        const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
        return { tex, fb, w, h, tx: [1 / w, 1 / h] };
      };
      const dbl = (w, h, f) => { let a = make(w, h, f), b = make(w, h, f); return { get r() { return a; }, get w() { return b; }, swap() { const t = a; a = b; b = t; } }; };
      let vel, dye, prs, dv, cu, aspect = 1;
      const mobile = matchMedia('(max-width: 760px)').matches;
      const kill = (t) => { if (!t) return; gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); };
      const killD = (t) => { if (!t) return; kill(t.r); kill(t.w); };
      let simAspect = 0;
      const carry = (from, to) => { gl.useProgram(P.fade.p); bindTex(P.fade.u.uT, from.r, 0); gl.uniform1f(P.fade.u.k, 1); run(P.fade, to.w, to.r.tx); to.swap(); };
      const build = (W, Hh) => {
        aspect = W / Hh;
        const qa = Math.round(aspect * 8) / 8;
        if (vel && qa === simAspect) return false;
        simAspect = qa;
        const oldVel = vel, oldDye = dye; killD(prs); kill(dv); kill(cu);
        const simS = mobile ? 96 : 128, dyeS = mobile ? 320 : 640;
        const sw = Math.round(qa >= 1 ? simS * qa : simS), sh = Math.round(qa >= 1 ? simS : simS / qa);
        const dw = Math.round(qa >= 1 ? dyeS * qa : dyeS), dh = Math.round(qa >= 1 ? dyeS : dyeS / qa);
        vel = dbl(sw, sh, gl.LINEAR); dye = dbl(Math.min(dw, 2048), Math.min(dh, 2048), gl.LINEAR); prs = dbl(sw, sh, gl.NEAREST);
        dv = make(sw, sh, gl.NEAREST); cu = make(sw, sh, gl.NEAREST);
        if (oldVel) { carry(oldVel, vel); carry(oldDye, dye); }
        killD(oldVel); killD(oldDye);
        return !oldVel;
      };
      const bindTex = (u, t, unit) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.uniform1i(u, unit); };
      const run = (prog, target, texel) => {
        gl.useProgram(prog.p); gl.uniform2f(prog.u.texel, texel[0], texel[1]);
        if (target) { gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb); gl.viewport(0, 0, target.w, target.h); }
        else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, st.w, st.h); }
        st.drawQuad();
      };
      const splat = (x, y, dx, dy, c, r) => {
        const s = P.splat; gl.useProgram(s.p);
        gl.uniform1f(s.u.aspect, aspect); gl.uniform2f(s.u.point, x, y); gl.uniform1f(s.u.radius, r);
        bindTex(s.u.uT, vel.r, 0); gl.uniform3f(s.u.color, dx, dy, 0); run(s, vel.w, vel.r.tx); vel.swap();
        gl.useProgram(s.p); bindTex(s.u.uT, dye.r, 0); gl.uniform3f(s.u.color, c[0], c[1], c[2]); run(s, dye.w, dye.r.tx); dye.swap();
      };
      const hot = (k) => [0.78 * k, 0.07 * k + 0.12 * k * k, 0.12 * k], cold = (k) => [0.08 * k, 0.32 * k, 0.9 * k];
      const step = (dt) => {
        const v = vel.r.tx;
        gl.useProgram(P.curl.p); bindTex(P.curl.u.uV, vel.r, 0); run(P.curl, cu, v);
        gl.useProgram(P.vort.p); bindTex(P.vort.u.uV, vel.r, 0); bindTex(P.vort.u.uC, cu, 1); gl.uniform1f(P.vort.u.curl, 26); gl.uniform1f(P.vort.u.dt, dt); run(P.vort, vel.w, v); vel.swap();
        gl.useProgram(P.div.p); bindTex(P.div.u.uV, vel.r, 0); run(P.div, dv, v);
        gl.useProgram(P.fade.p); bindTex(P.fade.u.uT, prs.r, 0); gl.uniform1f(P.fade.u.k, 0.8); run(P.fade, prs.w, v); prs.swap();
        for (let i = 0; i < 20; i++) { gl.useProgram(P.press.p); bindTex(P.press.u.uP, prs.r, 0); bindTex(P.press.u.uD, dv, 1); run(P.press, prs.w, v); prs.swap(); }
        gl.useProgram(P.grad.p); bindTex(P.grad.u.uP, prs.r, 0); bindTex(P.grad.u.uV, vel.r, 1); run(P.grad, vel.w, v); vel.swap();
        gl.useProgram(P.advect.p); bindTex(P.advect.u.uV, vel.r, 0); bindTex(P.advect.u.uS, vel.r, 1); gl.uniform2f(P.advect.u.vtexel, v[0], v[1]); gl.uniform1f(P.advect.u.dt, dt); gl.uniform1f(P.advect.u.diss, 0.2); run(P.advect, vel.w, v); vel.swap();
        gl.useProgram(P.advect.p); bindTex(P.advect.u.uV, vel.r, 0); bindTex(P.advect.u.uS, dye.r, 1); gl.uniform2f(P.advect.u.vtexel, v[0], v[1]); gl.uniform1f(P.advect.u.dt, dt); gl.uniform1f(P.advect.u.diss, 0.95 + st.scroll * 1.6); run(P.advect, dye.w, dye.r.tx); dye.swap();
      };
      let t = 0, lastPX = null, lastPY = null;
      const emit = (dt) => {
        const warm = st.p1, ie = st.intro, calm = (st.page ? 0.55 : 1) * (1 - st.scroll * 0.7) * Math.min(1, ie * 1.4);
        if (calm <= 0.01) return;
        const r = 0.0022 * (mobile ? 1.6 : 1);
        const a1 = 1.2 + 0.55 * Math.sin(t * 0.55), a2 = 4.3 + 0.5 * Math.sin(t * 0.47 + 1.3);
        const x1 = (aspect < 1.05 ? 0.2 : 0.56) + 0.05 * Math.sin(t * 0.7), y1 = 0.12 + 0.05 * Math.cos(t * 0.9);
        const x2 = (aspect < 1.05 ? 0.82 : 0.93) + 0.03 * Math.sin(t * 0.8 + 2), y2 = 0.86 + 0.05 * Math.cos(t * 0.6);
        const fh = 620 * calm * (0.55 + warm * 0.9), fc = 620 * calm * (1.45 - warm * 0.9);
        splat(x1, y1, Math.cos(a1) * fh, Math.sin(a1) * fh, hot(0.34 * calm * (0.4 + warm)), r);
        splat(x2, y2, Math.cos(a2) * fc, Math.sin(a2) * fc, cold(0.3 * calm * (1.4 - warm)), r);
        if (st.px != null && !st.page) {
          const ux = st.px / innerWidth, uy = 1 - st.py / innerHeight;
          if (lastPX != null) {
            const dx = (ux - lastPX), dy = (uy - lastPY);
            if (Math.abs(dx) + Math.abs(dy) > 0.0004) {
              const k = Math.min(1, Math.hypot(dx, dy) * 30);
              splat(ux, uy, dx * 5200, dy * 5200, (Math.sin(t * 0.8) > 0 ? hot : cold)(0.5 * k), 0.0018);
            }
          }
          lastPX = ux; lastPY = uy;
        }
      };
      const warm = (n) => { t = 0; for (let i = 0; i < n; i++) { t += 0.016; emit(0.016); step(0.016); } };
      const show = () => {
        const s = P.show; gl.useProgram(s.p);
        bindTex(s.u.uD, dye.r, 0); gl.uniform2f(s.u.res, st.w, st.h); gl.uniform1f(s.u.time, st.time); gl.uniform1f(s.u.warm, st.p1);
        gl.uniform1f(s.u.page, st.page); gl.uniform1f(s.u.intro, st.intro);
        gl.uniform3f(s.u.c0, 0.075, 0.08, 0.095); gl.uniform3f(s.u.c1, 0.14, 0.15, 0.17);
        run(s, null, [1 / st.w, 1 / st.h]);
      };
      return {
        resize(w, h) { if (build(w, h) && !st.running) warm(st.still ? 180 : 110); },
        rewarm() { warm(90); },
        frame(dt) { if (dt > 0) { const d = Math.min(dt, 0.033); t += d; emit(d); step(d); } show(); },
      };
    },
  });
})();
