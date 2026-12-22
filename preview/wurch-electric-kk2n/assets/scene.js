/* Wurch Electric · "Power for the places Manitoba works": Winnipeg after dark, seen from above the river.
   A real 3D city, ray cast block by block: offices, homes, glass towers and plants with stacks, streets with
   sodium lamps and moving traffic, two lit bridges, and the river reflecting all of it. The main breaker in the
   hero switches the power on: a surge spreads out from the breaker's corner of the screen and the city lights
   up block by block; switched off, it goes dark again. Traffic, aircraft lights and the plants' steam carry on. */
(() => {
  Stage.register('wurch', {
    colors: ['#050505', '#0d1220', '#ffcc00', '#fff1cf', '#ff9a2e'],
    scale: 0.9, mobileScale: 0.75, still: 7.0, introDur: 2.0, mode: 0, modeSpeed: 1.15, p1: -9,
    /* where the hero words end, so the city can sit back behind them (read by the shader as uP1) */
    bind(st, prog) {
      const hc = st.hc === undefined ? (st.hc = document.querySelector('.hero-copy')) : st.hc;
      const W = st.canvas.clientWidth, H = st.canvas.clientHeight;
      if (!hc || !H || !prog.u.uP1) return;
      st.p1 = st.p1T = (hc.getBoundingClientRect().right - W / 2) / H;
      st.gl.uniform1f(prog.u.uP1, st.p1);
    },
    frag: `
float aspect, pe, waveR, T, PA;
vec3 waveO, camPos;
bool narrow;
const float MAXH = 1.95;
const float RW = .68;                            /* half the river's width */
const vec3 STK0 = vec3(6.55, .95, 8.45);         /* plant stacks: x, height, z */
const vec3 STK1 = vec3(7.35, 1.12, 9.62);
const vec3 STK2 = vec3(8.25, .85, 7.42);
const float BR0 = 6.5, BR1 = 15.5;               /* bridges, at these z */

/* the river's centre line: it winds, like the Red and the Assiniboine */
float rc(float z){ return -1. + .9*sin((z - 2.)*.17) + .25*sin(z*.43 + 1.3); }
bool wet(vec2 q){ return abs(q.x - rc(q.y)) < RW; }

/* ---------- power: a surge spreading from the breaker's corner ---------- */
float power(vec2 xz, float j){ if (uPage > .5) return 1.; return S(0., .6, waveR - length(xz - waveO.xz) - j*3.); }
float surge(vec2 xz){
  if (uPage > .5) return 0.;
  float d = length(xz - waveO.xz);
  return exp(-sq((d - waveR + .9)*1.3)) * S(0., .04, pe) * S(1., .8, pe);
}

/* ---------- sky ---------- */
vec3 horizonCol(){ return mix(vec3(.016,.022,.042), vec3(.115,.072,.05), pe); }
vec3 skyCol(vec3 rd, bool full){
  float e = max(rd.y, 0.);
  vec3 col = mix(horizonCol(), mix(vec3(.018,.02,.042), vec3(.03,.026,.05), pe), S(0., .09, e));
  col = mix(col, vec3(.003,.005,.012), S(.05, .5, e));
  float tow = dot(normalize(rd.xz + 1e-5), normalize(vec2(5.8, 11.5)));
  col += vec3(.16,.085,.045)*pe*exp(-e*14.)*S(.55, 1., tow)*.8;          /* the glow over downtown */
  if (full && rd.y > .004) {
    float tc = (3.6 - camPos.y)/rd.y;
    vec2 cq = (camPos.xz + rd.xz*tc)*.2 + vec2(T*.012, T*.004);
    float cd = S(.5, .9, fbm(cq));
    float fade = exp(-tc*.03)*S(.004, .05, rd.y);
    col = mix(col, mix(vec3(.02,.024,.036), vec3(.2,.12,.075), pe), cd*fade*.8);
    vec2 g = vec2(atan(rd.z, rd.x), rd.y)*vec2(150., 260.);
    vec2 id = floor(g), f = fract(g) - .5;
    float s = step(.987, h21(id)) * S(.32, .0, length(f)) * (1. - cd) * S(.06, .2, rd.y);
    col += vec3(.8,.85,1.)*s*.5*(1. - .75*pe);
  }
  return col;
}
float fogAmt(vec3 ro, vec3 rd, float t){
  float a = .05, b = 1.1;
  float ry = abs(rd.y) < 1e-3 ? 1e-3 : rd.y;
  float f = (a/b)*exp(-ro.y*b)*(1. - exp(-t*ry*b))/ry;
  return 1. - exp(-max(f, 0.));
}

/* ---------- the city plan ---------- */
/* block at cell c: building height (0 = open ground), type and setbacks (west, east, south, north).
   types: 0 offices, 1 homes, 2 glass towers, 3 plants, 4 park, 5 open lot, 6 river, 7 bridge */
float block(vec2 c, out float typ, out vec4 sb, out float pod){
  float r1 = h21(c + 3.1), r2 = h21(c + 17.7), r3 = h21(c*1.37 + 5.3);
  sb = .085 + .07*vec4(r2, fract(r2*7.7), r3, fract(r3*5.3));
  typ = 5.; pod = 0.;
  float dx = c.x + .5 - rc(c.y + .5);
  if (abs(dx) < 1.3) { typ = 6.; return 0.; }             /* the river, its banks and the riverside drive */
  if (dx < -1.3 && dx > -3.8) { typ = 4.; return 0.; }     /* a park along the far bank */
  if (dx <= -3.8) { typ = 1.; return .045 + .12*r1*r1; }   /* houses beyond the park */
  if (c.x >= 6. && c.x <= 9. && c.y >= 7. && c.y <= 12.) {
    typ = 3.; sb = .05 + .04*vec4(r2, r3, fract(r2*3.1), fract(r3*2.9));
    return r3 < .08 ? 0. : .08 + .12*r1;
  }
  float d = length((c + .5 - vec2(4.8, 10.5))*vec2(1., .8));
  float tw = S(5.5, 1., d);
  if (r2 < tw*.85) { typ = r3 < .55 ? 2. : 0.; pod = .08 + .07*r3; return .45 + 1.25*r1*sqrt(tw); }
  if (r3 < .07) return 0.;
  typ = r3 < .62 ? 1. : 0.;
  return .045 + .16*r1*r1 + (r2 > .9 ? .22*r1 : 0.) + .18*tw*r1;
}
/* grid street lamps stand only on the city and housing streets, not in the river corridor or the park */
bool gridOK(vec2 q){ float dx = q.x - rc(q.y); return dx > 1.05 || dx < -3.6; }
vec3 lampCol(float id){ return h11(id*3.71 + 1.3) > .72 ? vec3(.95,.9,.8) : vec3(1.,.56,.22); }

/* ---------- ray casting through the blocks ---------- */
struct Hit { float t; vec3 n; vec2 c; float h; float typ; float kind; };   /* kind: 0 sky, 1 building, 2 stack, 3 bridge, 4 ground */

void boxT(vec3 ro, vec3 ird, vec3 b0, vec3 b1, float k, inout Hit H){
  vec3 t0 = (b0 - ro)*ird, t1 = (b1 - ro)*ird;
  vec3 tl = min(t0, t1), th = max(t0, t1);
  float tn = max(max(tl.x, tl.y), tl.z), tf = min(min(th.x, th.y), th.z);
  if (tn < tf && tn > 0. && tn < H.t) {
    H.t = tn; H.kind = k;
    H.n = tn == tl.x ? vec3(-sign(ird.x), 0., 0.) : (tn == tl.y ? vec3(0., -sign(ird.y), 0.) : vec3(0., 0., -sign(ird.z)));
  }
}
/* a point light seen near the ray: a hot core about a pixel wide and a soft halo, dimmed by the haze */
void glowPt(vec3 ro, vec3 rd, vec3 L, float tlim, vec3 lc, float k, inout vec3 g){
  vec3 v = L - ro; float tl = dot(v, rd);
  if (tl <= .05 || tl > tlim) return;
  float a = length(v - rd*tl)/tl;
  g += lc*k*exp(-tl*.05)*(exp(-sq(a/(PA*1.1)))*1.7 + exp(-a/(PA*5.5))*.11);
}
void stackT(vec3 ro, vec3 ird, vec2 c, vec3 s, inout Hit H){
  if (c != floor(s.xz)) return;
  float t0 = H.t;
  boxT(ro, ird, vec3(s.x - .022, 0., s.z - .022), vec3(s.x + .022, s.y, s.z + .022), 2., H);
  if (H.t < t0) { H.c = c; H.h = s.y; H.typ = 3.; }
}

Hit traceCity(vec3 ro, vec3 rd, float tmax, int maxS, bool glow, inout vec3 g){
  Hit H; H.t = tmax; H.kind = 0.; H.n = vec3(0., 1., 0.); H.c = vec2(0.); H.h = 0.; H.typ = 5.;
  vec3 rs = vec3(abs(rd.x) < 1e-5 ? 1e-5 : rd.x, abs(rd.y) < 1e-5 ? 1e-5 : rd.y, abs(rd.z) < 1e-5 ? 1e-5 : rd.z);
  vec3 ird = 1./rs;
  vec2 c = floor(ro.xz);
  vec2 sd = vec2(rd.x >= 0. ? 1. : -1., rd.z >= 0. ? 1. : -1.);
  vec2 tN = (c + max(sd, 0.) - ro.xz)*ird.xz;
  vec2 tD = abs(ird.xz);
  float tg = rd.y < 0. ? -ro.y*ird.y : 1e9;
  float tc = 0.;
  for (int i = 0; i < 120; i++) {
    if (i >= maxS) break;
    float tx = min(tN.x, tN.y);
    float typ, pod; vec4 sb;
    float h = block(c, typ, sb, pod);
    if (h > 0.) {
      float t0 = H.t;
      if (pod > 0.) {                                      /* a tower on a podium of shops */
        boxT(ro, ird, vec3(c.x + sb.x, 0., c.y + sb.z), vec3(c.x + 1. - sb.y, pod, c.y + 1. - sb.w), 1., H);
        if (H.t < t0) { H.c = c; H.h = pod; H.typ = 0.; t0 = H.t; }
        vec4 ti = sb + .09 + .1*vec4(h21(c + 1.1), h21(c + 2.2), h21(c + 3.3), h21(c + 4.4));
        boxT(ro, ird, vec3(c.x + ti.x, 0., c.y + ti.z), vec3(c.x + 1. - ti.y, h, c.y + 1. - ti.w), 1., H);
        if (H.t < t0) { H.c = c; H.h = h; H.typ = typ; t0 = H.t; }
        vec4 tp = ti + .07 + .05*h21(c + 5.5);              /* plant room on the roof */
        boxT(ro, ird, vec3(c.x + tp.x, h - .01, c.y + tp.z), vec3(c.x + 1. - tp.y, h + .035 + .04*h21(c + 6.6), c.y + 1. - tp.w), 1., H);
        if (H.t < t0) { H.c = c; H.h = h + .07; H.typ = 8.; }
      } else {
        boxT(ro, ird, vec3(c.x + sb.x, 0., c.y + sb.z), vec3(c.x + 1. - sb.y, h, c.y + 1. - sb.w), 1., H);
        if (H.t < t0) { H.c = c; H.h = h; H.typ = typ; }
      }
    }
    if (typ == 3.) { stackT(ro, ird, c, STK0, H); stackT(ro, ird, c, STK1, H); stackT(ro, ird, c, STK2, H); }
    bool bridge = typ == 6. && (c.y == floor(BR0) || c.y == floor(BR1));
    float zb = c.y == floor(BR0) ? BR0 : BR1;
    float bx0 = max(c.x, rc(zb) - RW - .35), bx1 = min(c.x + 1., rc(zb) + RW + .35);
    if (bridge && bx0 < bx1) {
      float t0 = H.t;
      boxT(ro, ird, vec3(bx0, .045, zb - .05), vec3(bx1, .072, zb + .05), 3., H);
      if (H.t < t0) { H.c = c; H.h = .072; H.typ = 7.; }
    }
    if (glow) {
      float yIn = ro.y + rd.y*tc, yOut = ro.y + rd.y*tx;
      if (min(yIn, yOut) < .42) {
        if (typ == 4.) {                                   /* park: a few path lamps */
          for (int k = 0; k < 2; k++) {
            vec2 o = h22(c + float(k)*7.7);
            vec3 L = vec3(c + .12 + .76*o, .05).xzy;
            glowPt(ro, rd, L, H.t, vec3(1.,.66,.33), .5*power(L.xz, o.x), g);
          }
        } else if (typ == 6.) {                           /* riverside drive lamps, and the trail lamps on the far bank */
          for (int k = 0; k < 3; k++) {
            float z = c.y + (float(k) + .5)/3.;
            float xa = rc(z) + RW + .17, xb = rc(z) - RW - .12;
            if (xa >= c.x && xa < c.x + 1.) glowPt(ro, rd, vec3(xa, .08, z), H.t, vec3(1.,.56,.22), power(vec2(xa, z), .3), g);
            if (k != 1 && xb >= c.x && xb < c.x + 1.) glowPt(ro, rd, vec3(xb, .05, z), H.t, vec3(1.,.7,.4), .45*power(vec2(xb, z), .6), g);
          }
        } else {
          for (int k = 0; k < 3; k++) {
            float s = (float(k) + .5)/3.;
            vec3 L = vec3(c.x + .065, .075, c.y + s);
            if (gridOK(L.xz)) glowPt(ro, rd, L, H.t, lampCol(c.x), power(L.xz, h21(L.xz*7.)*.5), g);
            vec3 L2 = vec3(c.x + s, .075, c.y + .065);
            if (gridOK(L2.xz)) glowPt(ro, rd, L2, H.t, lampCol(c.y + 50.), power(L2.xz, h21(L2.xz*7.)*.5), g);
          }
        }
        if (bridge && bx0 < bx1) {
          for (int k = 0; k < 4; k++) {
            float bx = c.x + (float(k) + .5)/4.;
            if (bx < bx0 || bx > bx1) continue;
            glowPt(ro, rd, vec3(bx, .12, zb - .055), H.t, vec3(.98,.88,.7), 1.2*power(vec2(bx, zb), .2), g);
            glowPt(ro, rd, vec3(bx, .12, zb + .055), H.t, vec3(.98,.88,.7), 1.2*power(vec2(bx, zb), .2), g);
          }
        }
      }
      if (h > 1.05) {                                     /* red aircraft lights on the towers */
        float bl = step(.45, fract(T*.5 + h21(c)*7.));
        glowPt(ro, rd, vec3(c.x + .5, h + .1, c.y + .5), H.t, vec3(1.,.07,.04), 1.4*bl, g);
      }
      if (typ == 3.) {
        for (int k = 0; k < 3; k++) {
          vec3 s = k == 0 ? STK0 : (k == 1 ? STK1 : STK2);
          if (c == floor(s.xz)) glowPt(ro, rd, vec3(s.x, s.y + .02, s.z), H.t, vec3(1.,.07,.04), 1.3*step(.5, fract(T*.42 + float(k)*.31)), g);
        }
      }
    }
    if (H.t < tmax) break;
    tc = tx;
    if (tN.x < tN.y) { tN.x += tD.x; c.x += sd.x; } else { tN.y += tD.y; c.y += sd.y; }
    if (tc > tmax || tc > tg) break;
    if (rd.y > 0. && ro.y + rd.y*tc > MAXH) break;
  }
  if (H.kind == 0. && rd.y < 0.) { H.t = tg; H.kind = 4.; H.n = vec3(0., 1., 0.); H.c = floor((ro + rd*tg).xz); }
  return H;
}

/* ---------- surfaces ---------- */
float boxAA(float f, float w, float fw){ float a = .5 - w*.5, e = .5*fw + .02; return S(a - e, a + e, f)*S(1. - a + e, 1. - a - e, f); }

vec3 facade(vec3 p, vec3 n, vec3 rd, float t, vec2 c, float h, float typ, float fpx){
  float bid = h21(c*1.71 + 9.2);
  bool xf = abs(n.x) > .5;
  float u = xf ? p.z : p.x, v = p.y;
  float fid = xf ? (n.x > 0. ? 1. : 2.) : (n.z > 0. ? 3. : 4.);
  float cosv = max(abs(dot(rd, n)), .06);
  vec3 wall, wc; vec2 win; float fh, cw, pl, pb, refl;
  if (typ < .5)       { wall = vec3(.050,.050,.056); win = vec2(.80,.52); fh = .036; cw = .034; pl = .1; pb = .05; wc = vec3(.86,.92,1.); refl = .35; }
  else if (typ < 1.5) { wall = vec3(.056,.040,.032); win = vec2(.46,.52); fh = .030; cw = .030; pl = .30; pb = .0;  wc = vec3(1.,.64,.34); refl = .25; }
  else if (typ < 2.5) { wall = vec3(.018,.026,.036); win = vec2(.94,.86); fh = .038; cw = .030; pl = .07; pb = .06; wc = vec3(.84,.92,1.); refl = .8; }
  else if (typ > 7.5) { wall = vec3(.03,.03,.034); win = vec2(0.); fh = .05; cw = .05; pl = 0.; pb = 0.; wc = vec3(0.); refl = .1; }
  else                { wall = vec3(.044,.046,.050); win = vec2(.72,.40); fh = .050; cw = .070; pl = .45; pb = .0;  wc = vec3(1.,.60,.28); refl = .3; }
  wall *= .8 + .4*h21(c + 4.4);
  float occ = .25 + 1.25*h21(c*2.3 + 1.9);             /* some buildings near empty, some busy */
  pl *= occ; pb *= occ;
  float pw = bid < .025 ? 1. : power(c + .5, bid);
  vec3 lit = wall*(horizonCol()*1.1 + vec3(.006,.007,.011) + vec3(.05,.06,.09)*(1. - .6*pe)*(.5 + .5*n.z*-.8));
  lit += wall*vec3(1.,.6,.3)*1.8*exp(-v*22.)*power(c + .5, .3)*S(0., .3, pe);
  float fy = v/fh, fx = u/cw;
  float fl = floor(fy), cl = floor(fx);
  float wx = fpx/(cw*cosv), wy = fpx/fh;
  float lu = S(.3, .9, wx), lv = S(.3, .9, wy);
  float mx = mix(boxAA(fract(fx), win.x, wx), win.x, lu);
  float my = mix(boxAA(fract(fy), win.y, wy), win.y, lv);
  float body = S(h - .006, h - .016, v)*S(.004, .012, v);
  if (typ > 2.5) body *= S(h - .075, h - .062, v);
  float band = step(h21(vec2(fl, bid*13.1)), pb)*step(.25, h21(vec2(cl*.37, fl) + bid));   /* a lit floor, with a few dark desks */
  float lw = step(h21(vec2(cl + fid*131., fl) + bid*7.3), pl);
  float on = mix(max(band, mix(lw, pl, lu)), pb + (1. - pb)*pl, lv);
  float wr = h21(vec2(cl*1.3 + fid*17., fl*.7) + bid*3.);
  float tt = h21(vec2(fl*1.7, cl*.11) + bid*5.);
  vec3 tint = tt < .3 ? wc : (tt < .75 ? vec3(1.,.88,.7) : vec3(1.,.68,.4));   /* fluorescent, neutral and warm rooms */
  float br = mix(.45 + .75*wr, .85, max(lu, lv));
  if (fl < .5 && typ < .5 && bid > .45) { on = mix(on, .7, .8); tint = vec3(1.,.8,.55); br = 1.; }   /* shops at street level */
  float wm = mx*my*body;
  vec3 glass = vec3(.010,.013,.02) + skyCol(reflect(rd, n), false)*refl*(.04 + .96*pow(1. - cosv, 5.));
  vec3 col = mix(lit, glass, wm);
  col += tint*br*wm*on*pw*1.35;
  col += wc*(pb + (1. - pb)*pl)*win.x*win.y*pw*.16*S(.0, .02, v)*body;   /* lit floors bloom softly into the facade */
  if (typ > 1.5 && typ < 2.5 && h > 1.) col += vec3(1.,.85,.6)*.35*S(h - .05, h - .01, v)*pw*step(.5, bid);
  if (typ > 7.5) col += vec3(.9,.95,1.)*.18*S(h - .03, h - .005, v)*pw*step(.6, bid);
  if (typ > 2.5) {
    float du = (fract(u/.12 + bid) - .5)*.12;
    float r = max(.004, fpx);
    col += vec3(1.,.6,.28)*exp(-sq(du/r) - sq((v - .022)/r))*pw*.9;
  }
  return col + vec3(1.,.86,.5)*surge(c + .5)*wm*(.9 + .8*step(.5, h11(floor(T*24.) + bid*9.)));   /* windows flicker as the surge passes */
}

/* light pooled on the ground under the nearest lamps */
vec3 pools(vec2 q){
  vec3 L = vec3(0.);
  float cz = (floor(q.y*3.) + .5)/3.;
  for (int k = 0; k < 2; k++) {
    float cx = floor(q.x) + float(k);
    vec2 l = vec2(cx + .065, cz);
    if (gridOK(l)) { vec2 d = q - l; L += lampCol(cx)*exp(-dot(d, d)*160.)*power(l, h21(l*7.)*.5); }
  }
  float ex = (floor(q.x*3.) + .5)/3.;
  for (int k = 0; k < 2; k++) {
    vec2 l = vec2(ex, floor(q.y) + float(k) + .065);
    if (gridOK(l)) { vec2 d = q - l; L += lampCol(l.y - .065 + 50.)*exp(-dot(d, d)*160.)*power(l, h21(l*7.)*.5); }
  }
  vec2 l = vec2(rc(cz) + RW + .17, cz);                    /* the riverside drive */
  vec2 d = q - l; L += vec3(1.,.56,.22)*exp(-dot(d, d)*160.)*power(l, .3);
  return L;
}
/* cars as short light streaks: s along the lane, speed, seed, pixel size along the lane */
float cars(float s, float spd, float seed, float fa){
  float z = s*2.4 - T*spd;
  float id = floor(z), f = fract(z);
  float e = max(.03, fa*2.4);
  return step(.42, h11(id*1.73 + seed))*S(0., e, f)*S(.24 + e, .24, f);
}
float lane(float dx, float fl){ float w = max(.0045, fl*.7); return exp(-sq(dx/w))*(.0045/w); }

vec3 traffic(vec2 q, vec3 rd, float fpx){
  vec2 vd = normalize(rd.xz + 1e-5);
  float k = 1./max(abs(rd.y), .02);
  float fX = fpx*length(vec2(vd.x*k, vd.y)), fZ = fpx*length(vec2(vd.y*k, vd.x));
  vec3 col = vec3(0.);
  bool ok = gridOK(q);
  /* the riverside drive follows the bank */
  float xd = rc(q.y) + RW + .3;
  col += vec3(1.,.92,.78)*lane(q.x - (xd - .022), fX)*cars(-q.y, .9, 2., fZ)*2.2;
  col += vec3(1.,.08,.04)*lane(q.x - (xd + .022), fX)*cars(q.y, .75, 11.1, fZ)*1.5;
  /* north-south avenues */
  float X = floor(q.x + .5);
  if (ok && h11(X*3.7 + 1.) > .55) {
    col += vec3(1.,.92,.78)*lane(q.x - (X - .022), fX)*cars(-q.y, .9, X, fZ)*2.2;
    col += vec3(1.,.08,.04)*lane(q.x - (X + .022), fX)*cars(q.y, .75, X + 9.1, fZ)*1.5;
  }
  /* east-west streets */
  float Z = floor(q.y + .5);
  if (ok && h11(Z*2.9 + 5.) > .6) {
    col += vec3(1.,.92,.78)*lane(q.y - (Z - .022), fZ)*cars(q.x, .8, Z + 3.3, fX)*2.;
    col += vec3(1.,.08,.04)*lane(q.y - (Z + .022), fZ)*cars(-q.x, .7, Z + 7.7, fX)*1.4;
  }
  return col;
}

vec3 groundCol(vec3 p, vec3 rd, float t, float fpx){
  vec2 q = p.xz, c = floor(q), f = q - c;
  float typ, pod; vec4 sb; float hb = block(c, typ, sb, pod);
  vec2 de = min(f, 1. - f);
  float street = 1. - S(.072, .088, min(de.x, de.y));
  vec3 g = mix(vec3(.040,.040,.043), vec3(.024,.024,.027), street);
  if (typ == 4.) g = vec3(.010,.014,.010)*(.6 + .8*vnoise(q*7.));
  if (typ == 6.) { float dr = abs(q.x - rc(q.y)) - RW; g = dr < .3 ? vec3(.009,.012,.009)*(.7 + .6*vnoise(q*9.)) : vec3(.024,.024,.027); }
  vec3 col = g*(horizonCol()*.9 + vec3(.006));
  col += g*pools(q)*9.;
  col += traffic(q, rd, fpx);
  return col + vec3(1.,.86,.5)*surge(q)*.6;
}

vec3 bridgeCol(vec3 p, vec3 n, vec3 rd, float fpx){
  vec3 col = vec3(.02,.02,.022)*(horizonCol()*1.5 + .02);
  if (n.y > .5) {
    float zb = abs(p.z - BR0) < 1.5 ? BR0 : BR1;
    vec2 vd = normalize(rd.xz + 1e-5);
    float k = 1./max(abs(rd.y), .02);
    float fZ = fpx*length(vec2(vd.y*k, vd.x)), fX = fpx*length(vec2(vd.x*k, vd.y));
    col += vec3(1.,.92,.78)*lane(p.z - (zb - .018), fZ)*cars(p.x, .8, zb, fX)*2.2;
    col += vec3(1.,.08,.04)*lane(p.z - (zb + .018), fZ)*cars(-p.x, .7, zb + 4., fX)*1.6;
    float lx = (fract(p.x*4.) - .5)/4.;
    col += vec3(.98,.88,.7)*.06*(exp(-sq(lx*30.) - sq((p.z - zb + .045)*40.)) + exp(-sq(lx*30.) - sq((p.z - zb - .045)*40.)))*power(p.xz, .2);
  } else {
    col += vec3(.98,.88,.7)*.03*power(p.xz, .2);
  }
  return col;
}

/* shade whatever a ray hit (no water reflections here) and add the haze */
vec3 shadeHit(Hit H, vec3 ro, vec3 rd, float blur){
  if (H.kind == 0.) return skyCol(rd, blur < 1.5);
  float fa = fogAmt(ro, rd, H.t);
  if (fa > .995) return horizonCol();
  vec3 p = ro + rd*H.t;
  float fpx = H.t*PA*blur;
  vec3 col;
  if (H.kind == 1. || H.kind == 2.) {
    if (H.n.y > .5) col = vec3(.012,.012,.014)*(.6 + .8*vnoise(p.xz*35.)) + horizonCol()*.06 + vec3(.004,.005,.008)*(1. - .6*pe);
    else if (H.kind == 2.) col = vec3(.03,.03,.033)*(horizonCol()*2. + .05) + vec3(1.,.55,.25)*.08*exp(-p.y*6.)*pe;
    else col = facade(p, H.n, rd, H.t, H.c, H.h, H.typ, fpx);
  } else if (H.kind == 3.) col = bridgeCol(p, H.n, rd, fpx);
  else if (wet(p.xz)) col = vec3(.004,.008,.011);
  else col = groundCol(p, rd, H.t, fpx);
  return mix(col, horizonCol(), fa);
}

vec3 waterCol(vec3 p, vec3 rd, float t){
  vec2 vd = normalize(rd.xz + 1e-5), pd = vec2(-vd.y, vd.x);
  float al = dot(p.xz, vd), ac = dot(p.xz, pd);
  float w1 = fbm(vec2(ac*9., al*24. + T*.8)) - .5;
  float w2 = vnoise(vec2(ac*23. + 3.3, al*61. - T*1.4)) - .5;
  vec3 nrm = normalize(vec3(0., 1., 0.) + vec3(vd.x, 0., vd.y)*(w1*.12 + w2*.05) + vec3(pd.x, 0., pd.y)*(w2*.02));
  vec3 rr = reflect(rd, nrm); rr.y = max(rr.y, .006);
  float fr = .02 + .98*pow(1. - max(dot(-rd, nrm), 0.), 5.);
  vec3 g = vec3(0.);
  vec3 ro2 = p + vec3(0., .002, 0.);
  Hit R = traceCity(ro2, rr, 40., 56, true, g);
  vec3 rcol = shadeHit(R, ro2, rr, 3.)*.7 + g*1.7;           /* dark sky in the water, bright lights */
  return mix(vec3(.004,.008,.011), rcol, fr);
}

/* steam from a plant stack, drifting downwind, lit from below by the city */
void plume(vec3 ro, vec3 rd, float tHit, vec3 s, inout vec3 col){
  vec3 a = vec3(s.x, s.y, s.z);
  vec3 u = normalize(vec3(.45, 1., .12));
  vec3 w0 = ro - a;
  float b = dot(rd, u), d = dot(rd, w0), e = dot(u, w0);
  float den = max(1. - b*b, 1e-4);
  float tr = (b*e - d)/den, sl = (e - b*d)/den;
  if (tr < 0. || tr > tHit || sl < -.05 || sl > 1.8) return;
  float dist = length((ro + rd*tr) - (a + u*max(sl, 0.)));
  float wdt = .028 + .17*max(sl, 0.);
  float nz = fbm(vec2(dist/wdt*.9 + s.x*3., sl*3.2 - T*.32) + s.z);
  float dens = S(.32, .72, nz)*exp(-sq(dist/wdt))*S(-.02, .06, sl)*S(1.8, .35, sl);
  vec3 sc = mix(vec3(.045,.05,.06), vec3(.5,.33,.2), pe*.85)*(1.15 - .55*S(0., 1.4, sl));
  col = mix(col, sc, clamp(dens*.85, 0., 1.)*(1. - fogAmt(ro, rd, tr)*.8));
}

void main(){
  vec2 fc = gl_FragCoord.xy; aspect = uRes.x/uRes.y;
  vec2 p = (fc - .5*uRes)/uRes.y;
  narrow = aspect < 1.05;
  T = uTime;
  float sc = uScroll*(1. - uReprise);
  float ie = 1. - pow(1. - uIntro, 3.);
  float pw = uPage > .5 ? 1. : clamp(max(uMode, uReprise), 0., 1.);
  pe = pw*pw*(3. - 2.*pw);

  float focal = narrow ? 1.25 : 1.55;
  float yaw = narrow ? .4 : .2, pitch = narrow ? -.06 : -.035;
  camPos = narrow ? vec3(-1., .7, -1.5 + T*.03) : vec3(-1., .62, -1. + T*.035);
  if (uPage > .5) { camPos.y += .55; pitch -= .06; }
  yaw += uMouse.x*.035 + .015*sin(T*.05);
  pitch += uMouse.y*.015 - sc*.12;
  vec3 fw = vec3(sin(yaw)*cos(pitch), sin(pitch), cos(yaw)*cos(pitch));
  vec3 rt = normalize(cross(vec3(0., 1., 0.), fw)), up = cross(fw, rt);
  vec3 rd = normalize(rt*p.x + up*p.y + fw*focal);
  PA = 1./(focal*uRes.y);

  vec3 rdO = normalize(rt*(narrow ? .2*aspect : .42*aspect) + up*(narrow ? -.12 : -.36) + fw*focal);
  waveO = camPos + rdO*(-camPos.y/min(rdO.y, -.05));
  waveR = pe*64.;

  vec3 g = vec3(0.);
  Hit H = traceCity(camPos, rd, 75., 120, true, g);
  vec3 col;
  vec3 hp = camPos + rd*H.t;
  if (H.kind == 4. && wet(hp.xz) && H.t < 75.) col = mix(waterCol(hp, rd, H.t), horizonCol(), fogAmt(camPos, rd, H.t));
  else col = shadeHit(H, camPos, rd, 1.);
  col += g;
  plume(camPos, rd, H.t, STK0, col);
  plume(camPos, rd, H.t, STK1, col);
  plume(camPos, rd, H.t, STK2, col);

  col *= ie;
  if (!narrow) col *= mix(.55, 1., S(uP1 - .12, uP1 + .12, p.x));     /* the city sits back behind the words */
  col *= mix(1., .72, uPage);
  col *= 1. - sc*.45;
  col *= mix(.55, 1., S(1.25, .3, length(p*vec2(.75, 1.))));
  col = aces(col*1.25);
  outColor = vec4(grain(col, fc, .022), 1.);
}`,
  });
})();
