/* Calas motion · scene "neural" (Dev Tools): a deep neural network floats to the right of the words, seen from the
   side so its six layers read as columns. Each layer is a ring of neurons that turns slowly, wired to the two
   nearest neurons of the next layer. Signals fire from input to output as points of light with a trail; the neuron
   a signal leaves flares, and at the output a ring opens (gold for one signal in three: checked). A scanner ring
   turns around the output layer, over a faint grid floor.
   The network's geometry is worked out once per frame here in JavaScript (update) and handed to the shader as
   uniforms, so each pixel only measures distances: cheap enough for an ordinary laptop. */
(() => {
  if (!window.CalasStage) return;
  const NC = [5, 8, 10, 10, 7, 4], OFS = [0, 5, 13, 23, 33, 40], RAD = [0.5, 0.8, 0.95, 0.9, 0.68, 0.42];
  const NL = 6, NN = 44, NS = 10, F = 1.6, TAU = Math.PI * 2;
  const N = new Float32Array(NN * 4), Z = new Float32Array(NN);
  const LA = new Float32Array(NL * 4), LM = new Float32Array(NL * 4), LZ = new Float32Array(NL * 4);
  const SA = new Float32Array(NS * 4), SB = new Float32Array(NS * 4), SC = new Float32Array(NS * 4), SD = new Float32Array(NS * 4);
  const OUT = new Float32Array(4), BB = new Float32Array(4), POOL = new Float32Array(2);
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const fr = (x) => x - Math.floor(x);
  const h11 = (p) => { p = fr(p * 0.1031); p *= p + 33.33; p *= p + p; return fr(p); };

  function update(gl, u, st) {
    const t = st.time, mob = st.mobile ? 1 : 0, aspect = st.w / st.h;
    const mx = st.mouse[0], my = st.mouse[1];
    const off = [-0.075 + mx * 0.012, -0.02 + my * 0.012];
    /* fit the network between the words and the right edge: the input layer starts just past the words, the
       scanner ends just inside the edge, and the depth is chosen so the whole span fits (within limits) */
    const hasBox = st.box[2] > 0;
    const left = hasBox ? (st.box[2] - 0.5) * aspect + 0.13 : 0.05, right = 0.5 * aspect - 0.045;
    const zc = Math.min(18, Math.max(8.6, 4.47 * F / Math.max(0.3, right - left)));
    const width = 4.47 * F / zc;
    const L0 = Math.min(left, right - width);
    const zA = zc + 0.35, zB = zc - 0.35;
    const push = 2.4 * st.scroll + 4 * (1 - ss(0, 1, st.intro * 1.1));      /* scroll and the arrival move it back */
    const Ax = (L0 + 0.075) * zA / F, ly = 0.5 * st.scroll + 1.7 * mob;
    const A = [Ax, 0.18 + ly, zA + push], B = [Ax + 3.63, -0.06 + ly, zB + push];
    let D = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
    const dl = Math.hypot(D[0], D[1], D[2]); D = [D[0] / dl, D[1] / dl, D[2] / dl];
    const ul = Math.hypot(D[2], D[0]);
    const U = [-D[2] / ul, 0, D[0] / ul];
    const V = [U[1] * D[2] - U[2] * D[1], U[2] * D[0] - U[0] * D[2], U[0] * D[1] - U[1] * D[0]];
    const C = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2];
    const yaw = mx * 0.14 + 0.06 * Math.sin(t * 0.11), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const xf = (x, y, z) => { const qx = x - C[0], qz = z - C[2]; return [C[0] + cy * qx + sy * qz, y, C[2] - sy * qx + cy * qz]; };
    const proj = (w) => { const z = Math.max(w[2], 0.2); return [w[0] / z * F + off[0], w[1] / z * F + off[1]]; };

    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, w5 = null, lv5 = 0;
    for (let i = 0; i < NL; i++) {
      const f = i / (NL - 1), R = RAD[i];
      const Ci = [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f];
      const lv = ss(0.08 * i, 0.08 * i + 0.4, st.intro * 1.2);
      const sp = t * 0.07 * (i % 2 === 0 ? 1 : -1) + 0.3 * Math.sin(t * 0.05 + i * 1.3) + i * 0.61;
      const w0 = xf(Ci[0], Ci[1], Ci[2]);
      const wu = xf(Ci[0] + R * U[0], Ci[1] + R * U[1], Ci[2] + R * U[2]);
      const wv = xf(Ci[0] + R * V[0], Ci[1] + R * V[1], Ci[2] + R * V[2]);
      const c0 = proj(w0), pu = proj(wu), pv = proj(wv);
      const ax = pu[0] - c0[0], ay = pu[1] - c0[1], bx = pv[0] - c0[0], by = pv[1] - c0[1];
      const det = ax * by - bx * ay;
      LA.set([c0[0], c0[1], sp, lv], i * 4);
      if (Math.abs(det) > 1e-7) { LM.set([by / det, -ay / det, -bx / det, ax / det], i * 4); LZ.set([(wu[2] - w0[2]) / R, (wv[2] - w0[2]) / R, 1, 0], i * 4); }
      else LZ.set([0, 0, 0, 0], i * 4);
      for (let k = 0; k < NC[i]; k++) {
        const th = TAU * k / NC[i] + sp, r = R * (1 + 0.035 * Math.sin(t * 0.9 + i * 1.9 + k));
        const c = Math.cos(th), s = Math.sin(th);
        const w = xf(Ci[0] + r * (c * U[0] + s * V[0]), Ci[1] + r * (c * U[1] + s * V[1]), Ci[2] + r * (c * U[2] + s * V[2]));
        const q = proj(w), z = Math.max(w[2], 0.2), n = OFS[i] + k;
        const front = ss(-0.9, 0.9, -(w[2] - w0[2]) / R);
        N.set([q[0], q[1], 0.06 / z * F * (0.4 + 0.6 * lv), (0.4 + 0.6 * front) * lv], n * 4);
        Z[n] = z;
        if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1];
      }
      if (i === NL - 1) { w5 = w0; lv5 = lv; }
    }
    BB.set([x0 - 0.1, y0 - 0.1, x1 + 0.1, y1 + 0.1]);
    const oc = proj(w5);
    OUT.set([oc[0], oc[1], RAD[NL - 1] / Math.max(w5[2], 0.2) * F * 1.6, lv5]);
    POOL.set([C[0], C[2]]);

    /* signals: one hop at a time along the synapses the shader draws (each neuron to j0 and j0 + 1) */
    const live = ss(0.5, 1, st.intro);
    for (let s = 0; s < NS; s++) {
      const per = 3.3 + 1.4 * h11(s * 3.7 + 0.3), ph = t / per + h11(s * 7.1 + 0.9), cyc = Math.floor(ph), u0 = ph - cyc;
      const segf = u0 * (NL - 1), si = Math.min(NL - 2, Math.floor(segf)), lu = segf - si;
      let k = Math.floor(h11(s * 1.3 + cyc * 5.17) * NC[0]), kp = k;
      for (let i = 0; i <= si; i++) {
        const n0 = NC[i], n1 = NC[i + 1], j0 = Math.floor(k * n1 / n0 + 0.5) % n1;
        kp = k; k = (j0 + (h11(s * 11.3 + cyc * 3.31 + i * 1.73) < 0.5 ? 0 : 1)) % n1;
      }
      const ia = OFS[si] + kp, ib = OFS[si + 1] + k;
      const ax = N[ia * 4], ay = N[ia * 4 + 1], bx = N[ib * 4], by = N[ib * 4 + 1];
      const t0 = Math.max(lu - 0.5, 0);
      const fade = Math.exp(-Math.max(Z[ia] + (Z[ib] - Z[ia]) * lu - 7, 0) * 0.1) * live;
      SA.set([ax, ay, bx, by], s * 4);
      SB.set([ax + (bx - ax) * lu, ay + (by - ay) * lu, ax + (bx - ax) * t0, ay + (by - ay) * t0], s * 4);
      SC.set([lu, fade, s % 3 === 0 ? 1 : 0, si === NL - 2 ? 1 : 0], s * 4);
      SD.set([N[ia * 4 + 2], N[ib * 4 + 2], 0, 0], s * 4);
    }
    const v4 = (name, a) => { const l = u[name + '[0]'] || u[name]; if (l) gl.uniform4fv(l, a); };
    v4('uN', N); v4('uLA', LA); v4('uLM', LM); v4('uLZ', LZ); v4('uSA', SA); v4('uSB', SB); v4('uSC', SC); v4('uSD', SD);
    if (u.uOut) gl.uniform4fv(u.uOut, OUT);
    if (u.uBB) gl.uniform4fv(u.uBB, BB);
    if (u.uPool) gl.uniform2fv(u.uPool, POOL);
  }

  window.CalasStage.register('neural', {
    scale: 0.8, mobileScale: 0.75, introDur: 2.8, update,
    frag: `
const int NL = 6;
const int NC[6] = int[6](5, 8, 10, 10, 7, 4);
const int OFS[6] = int[6](0, 5, 13, 23, 33, 40);
const float FLOOR_Y = -2.3;
uniform vec4 uN[44];   /* neurons: screen x, y, radius, brightness */
uniform vec4 uLA[6];   /* layers: centre x, y, spin, reveal */
uniform vec4 uLM[6];   /* layers: inverse of the projected ring frame, two columns */
uniform vec4 uLZ[6];   /* layers: depth slope of the ring along its two axes; z = 1 when usable */
uniform vec4 uSA[10];  /* signals: from x, y; to x, y */
uniform vec4 uSB[10];  /* signals: head x, y; tail x, y */
uniform vec4 uSC[10];  /* signals: progress on this hop, strength, gold, last hop */
uniform vec4 uSD[10];  /* signals: radius of the from and to neurons */
uniform vec4 uOut;     /* scanner: centre x, y, radius, reveal */
uniform vec4 uBB;      /* the box around the network */
uniform vec2 uPool;    /* the pool of light on the floor (x, z) */
float lineA(float d, float w){ return 1. - S(0., w, d); }
void main(){
  vec2 fc = gl_FragCoord.xy, uv = fc/uRes;
  vec2 p = (fc - .5*uRes)/uRes.y;
  float dim = copyDim(uv, .3);
  float F = 1.6;
  vec2 off = vec2(-.075 + uMouse.x*.012, -.02 + uMouse.y*.012);
  vec3 rd = normalize(vec3(p - off, F));
  vec3 col = night(uv);
  float px = 1.4/uRes.y;

  /* the floor: a faint grid and a pool of light under the network (derivatives stay at the top level) */
  float tf = FLOOR_Y/min(rd.y, -1e-4);
  vec3 fp = rd*tf;
  float onFloor = step(rd.y, -1e-3)*step(0., tf);
  vec2 g = fp.xz*.9;
  vec2 gw = fwidth(g);
  vec2 gd = abs(fract(g + .5) - .5);
  float grid = (1. - S(0., 1.2, gd.x/max(gw.x, 1e-4)))*(1. - S(.3, 1.2, gw.x)) + (1. - S(0., 1.2, gd.y/max(gw.y, 1e-4)))*(1. - S(.3, 1.2, gw.y));
  float area = exp(-sq((fp.x - 2.)/6.) - sq((fp.z - 9.)/7.));
  float pool = exp(-(sq(fp.x - uPool.x) + sq(fp.z - uPool.y))/5.);
  col += onFloor*(SKY*.06*min(grid, 1.) + BLUE*.2*pool)*area*exp(-max(tf - 8., 0.)*.05);

  vec3 net = vec3(0.);
  if (p.x > uBB.x && p.x < uBB.z && p.y > uBB.y && p.y < uBB.w) {
    /* synapses */
    float lines = 0.;
    for (int i = 0; i < NL - 1; i++) {
      int n0 = NC[i], n1 = NC[i + 1];
      float lv = min(uLA[i].w, uLA[i + 1].w);
      if (lv <= 0.) continue;
      for (int k = 0; k < n0; k++) {
        vec4 a = uN[OFS[i] + k];
        int j0 = int(floor(float(k)*float(n1)/float(n0) + .5)) % n1;
        for (int e = 0; e < 2; e++) {
          vec4 b = uN[OFS[i + 1] + (j0 + e) % n1];
          vec2 lo = min(a.xy, b.xy) - .012, hi = max(a.xy, b.xy) + .012;
          if (p.x < lo.x || p.x > hi.x || p.y < lo.y || p.y > hi.y) continue;
          float d = segD(p, a.xy, mix(a.xy, b.xy, lv));
          lines += (lineA(d, px*1.3)*.5 + exp(-d*d/(px*px*10.))*.14)*(.35 + .325*(a.w + b.w));
        }
      }
    }
    net += SKY*.3*min(lines, 2.5);
    /* each layer as a glass plate: its ring as a projected ellipse, brighter on the near side, dashes turning */
    for (int i = 0; i < NL; i++) {
      if (uLZ[i].z < .5) continue;
      mat2 Mi = mat2(uLM[i].xy, uLM[i].zw);
      vec2 q = Mi*(p - uLA[i].xy);
      float r = length(q);
      if (r > 1.35) continue;
      vec2 gq = transpose(Mi)*(q/max(r, 1e-4));
      float d = abs(r - 1.)/max(length(gq), 1e-4);
      float an = atan(q.y, q.x);
      float fr = -(cos(an)*uLZ[i].x + sin(an)*uLZ[i].y);
      float ring = lineA(d, px*1.2)*(.3 + .7*S(-1., 1., fr));
      float dash = step(.55, fract((an - uLA[i].z)/TAU*30.));
      net += SKY*(.1*ring + .12*ring*dash)*uLA[i].w;
      net += SKY*.022*(1. - S(.2, 1., r))*(.5 + .5*r*r)*uLA[i].w;
    }
    /* neurons: a bright core, a soft halo and a fine ring */
    for (int n = 0; n < 44; n++) {
      vec4 c = uN[n];
      float d = length(p - c.xy);
      if (d > c.z*7. || c.w <= 0.) continue;
      float r = c.z;
      net += (ICE*exp(-d*d/(r*r*.3)) + SKY*.34*exp(-d*d/(r*r*3.)))*c.w;
      net += SKY*.16*lineA(abs(d - r*1.9), px*1.2)*c.w;
    }
    /* signals */
    for (int s = 0; s < 10; s++) {
      vec4 A = uSA[s], B = uSB[s], C = uSC[s], D = uSD[s];
      if (C.y <= 0. || segD(p, A.xy, A.zw) > .08) continue;
      vec3 pc = (C.z > .5 && C.w > .5) ? mix(SKY, GOLD, S(.2, .9, C.x)) : SKY;
      float dh = length(p - B.xy);
      vec2 ba = B.xy - B.zw;
      float hh = clamp(dot(p - B.zw, ba)/max(dot(ba, ba), 1e-8), 0., 1.);
      float trail = lineA(length(p - B.zw - ba*hh), px*2.)*hh*hh;
      net += (ICE*exp(-dh*dh/(px*px*10.)) + pc*.55*exp(-dh*dh/(px*px*90.)) + pc*1.1*trail)*C.y;
      float da = length(p - A.xy);
      net += SKY*.9*exp(-da*da/(D.x*D.x*3.))*exp(-C.x*5.)*C.y;
      if (C.w > .5) {
        float rr = D.y*2. + S(.55, 1., C.x)*.03;
        net += (C.z > .5 ? GOLD : SKY)*lineA(abs(length(p - A.zw) - rr), px*1.5)*S(.55, .8, C.x)*(1. - S(.93, 1., C.x))*C.y;
      }
    }
  }
  /* the scanner around the output layer */
  vec2 dv = p - uOut.xy;
  float dl = length(dv), oR = uOut.z;
  if (oR > 0. && abs(dl - oR*1.1) < oR*.3) {
    float ang = atan(dv.y, dv.x)/TAU + .5;
    float c1 = lineA(abs(dl - oR), px*1.1)*step(fract(ang*72.), .45);
    float c2 = lineA(abs(dl - oR*1.2), px*1.1);
    float sweep = step(fract(ang - uTime*.045), .14);
    float ticks = step(fract(ang*12. + .5), .006 + px/(oR*TAU)*12.)*step(abs(dl - oR*1.25), oR*.06);
    net += SKY*(.12*c1 + c2*(.06 + .4*sweep) + .3*ticks)*uOut.w;
  }
  net /= 1. + .5*net;
  col += net;
  col = mix(night(uv)*.92, col, dim);
  outColor = vec4(finish(col, uv, fc), 1.);
}`,
  });
})();
