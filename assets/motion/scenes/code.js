/* Calas motion · scene "code" (Dev Tools): five editor windows float in the night, one for each suite, turned
   toward the words. In each, an agent is writing code: lines appear token by token behind a blinking caret and
   the window scrolls as it fills. Agents travel between the windows as points of light with a trail; when one
   lands, a thin gold ring opens where it arrived (checked). A faint grid floor and soft pools of light sit
   underneath. Code is drawn like an editor's minimap (coloured bars, not letters), so it reads at any size. */
if (window.CalasStage) CalasStage.register('code', {
  scale: 0.8, mobileScale: 0.8, introDur: 2.6,
  frag: `
const vec3 PC[5] = vec3[5](vec3(1.55, .38, 7.2), vec3(3.75, 1.05, 9.6), vec3(2.75, -1.25, 8.4), vec3(5.35, -.55, 11.4), vec3(6.15, 1.75, 13.6));
const float PY[5] = float[5](-.36, -.52, -.44, -.66, -.78);
const vec2 PSZ = vec2(2.3, 1.55);
const float LH = .086, CW = .05, TAB = .16;
const float FLOOR_Y = -2.45;
vec3 tokCol(float k){
  if (k < .5) return SKY;
  if (k < 1.5) return ICE*.84;
  if (k < 2.5) return GOLD;
  if (k < 3.5) return BLUE*1.3 + NIGHT*.4;
  return ICE*.5;
}
vec3 paneC(int i){
  vec3 c = PC[i];
  c.y += .07*sin(uTime*.55 + float(i)*1.7);                    /* a slow float */
  c.z += (1. - S(0., 1., uIntro*1.15 - float(i)*.06))*7.;       /* they arrive from the dark */
  c.x -= uMobile*(2.4 + .1*float(i)); c.y -= uMobile*1.6; c.z += uMobile*2.5;
  c.z -= uScroll*2.;
  return c;
}
vec3 paneR(int i){ float y = PY[i] + uMouse.x*.05; return vec3(cos(y), 0., sin(y)); }
/* ray to pane i: distance along the ray, and the point in the pane (x right, y up, centred) */
vec3 hitPane(int i, vec3 rd){
  vec3 c = paneC(i), R = paneR(i), U = vec3(0., 1., 0.);
  vec3 N = cross(R, U);
  float den = dot(rd, N);
  den = abs(den) < 1e-4 ? 1e-4 : den;
  float t = dot(c, N)/den;
  vec3 h = rd*t - c;
  return vec3(dot(h, R), dot(h, U), t);
}
vec2 proj(vec3 w, float f, vec2 off){ return w.xy/max(w.z, .1)*f + off; }
void main(){
  vec2 fc = gl_FragCoord.xy, uv = fc/uRes;
  vec2 p = (fc - .5*uRes)/uRes.y;
  float dim = copyDim(uv, .34);
  dim = mix(dim, dim*.5, uMobile);
  float F = 1.6;
  vec2 off = vec2(-.06 + uMouse.x*.01, -.02 + uMouse.y*.01);
  vec3 rd = normalize(vec3(p - off, F));
  vec3 col = night(uv);

  /* the nearest window under this pixel */
  float best = 1e9; int sel = -1; vec2 lp = vec2(0.);
  for (int i = 0; i < 5; i++) {
    vec3 h = hitPane(i, rd);
    if (h.z > 0. && h.z < best && abs(h.x) < PSZ.x*.5 && abs(h.y) < PSZ.y*.5) { best = h.z; sel = i; lp = h.xy; }
  }
  float inPane = sel >= 0 ? 1. : 0.;
  float si = float(max(sel, 0));
  /* window coordinates: ux from the left edge, vy down from the top edge */
  float ux = lp.x + PSZ.x*.5, vy = PSZ.y*.5 - lp.y;
  float speed = 1.15 + .5*h11(si*7.3 + 1.);
  float head = uTime*speed + 40.*h11(si*3.1 + 2.) + 10.;
  float rows = (PSZ.y - TAB - .05)/LH;
  float scroll = max(0., head - rows + 2.);
  float q = (vy - TAB - .04)/LH + scroll;
  float L = floor(q), fy = fract(q);
  float cx = (ux - .2)/CW;
  /* derivatives at top level only (they jump at window edges, which the frame covers) */
  float fwC = max(fwidth(cx), 1e-4), fwQ = max(fwidth(q), 1e-4);
  float lod = S(.9, .35, fwC);

  /* the floor: a faint grid and pools of light under the windows */
  float tf = (FLOOR_Y)/min(rd.y, -1e-4);
  vec3 fp = rd*tf;
  float onFloor = step(rd.y, -1e-3)*step(tf, best)*step(0., tf);
  vec2 g = fp.xz;
  vec2 gw = fwidth(g);
  vec2 gd = abs(fract(g + .5) - .5);
  float grid = (1. - S(0., 1.2, gd.x/max(gw.x, 1e-4)))*S(1.2, .3, gw.x) + (1. - S(0., 1.2, gd.y/max(gw.y, 1e-4)))*S(1.2, .3, gw.y);
  float area = exp(-sq((g.x - 3.8)/5.5) - sq((g.y - 11.)/7.));
  float pools = 0.;
  for (int i = 0; i < 5; i++) { vec3 c = paneC(i); pools += exp(-(sq(g.x - c.x) + sq(g.y - c.z))/2.2); }
  col += onFloor*(SKY*.07*min(grid, 1.)*area + BLUE*.16*pools*area)*exp(-max(tf - 8., 0.)*.05);

  if (sel >= 0) {
    vec3 pc = NIGHT*1.3 + BLUE*.08;
    /* tab bar, the active tab underlined in gold */
    float bar = step(vy, TAB);
    float ti = floor((ux - .08)/.62);
    float tin = step(.0, ux - .08 - ti*.62)*step(ux - .08 - ti*.62, .56)*step(ti, 2.5);
    pc = mix(pc, DEEP*1.2, bar);
    pc += ICE*.06*bar*tin*(1. - step(.5, ti));
    pc += GOLD*.85*bar*tin*(1. - step(.5, ti))*(1. - S(0., .012, abs(vy - TAB + .006)));
    pc += ICE*.3*bar*tin*step(abs(vy - TAB*.5), .018)*step(ux - .08 - ti*.62, .12 + .3*h11(ti + si*5.))*step(.1, ux - .08 - ti*.62);
    /* the code */
    float body = 1. - bar;
    float lineSeed = h21(vec2(L, si*17.3 + 3.));
    float blank = step(lineSeed, .13);
    float isComment = step(.13, lineSeed)*step(lineSeed, .21);
    float indent = floor(vnoise(vec2(L*.23, si*4.7 + 1.3))*4.2)*2.;
    float ink = 0.; vec3 inkC = vec3(0.);
    float pos = indent, lineEnd = indent;
    for (int i = 0; i < 7; i++) {
      float hi = h21(vec2(L*1.7 + float(i)*13.1, si + 7.7));
      float len = isComment > .5 ? 12. + 14.*hi : 2. + floor(hi*7.);
      float kind = isComment > .5 ? 3. : (i == 0 && hi < .55 ? 0. : (hi > .9 ? 2. : (hi < .12 ? 4. : 1.)));
      if (i > 0 && h21(vec2(L, float(i) + si*3.)) < .2 + .1*float(i)) break;
      float a = pos, b = min(pos + len, 38.);
      float inside = S(a - fwC, a + fwC, cx)*(1. - S(b - fwC, b + fwC, cx));
      if (inside > 0.) { ink = max(ink, inside); inkC = tokCol(kind); }
      pos = b + 1.; lineEnd = b;
      if (isComment > .5 || pos > 37.) break;
    }
    ink *= 1. - blank;
    float yb = 1. - S(.24 - fwQ, .24 + fwQ, abs(fy - .52));
    float typed = step(L, floor(head) - 1.);
    float isHead = step(abs(L - floor(head)), .5);
    float edgeX = indent + fract(head)*(lineEnd + 1. - indent);
    float shown = typed + isHead*step(cx, edgeX);
    float vis = step(L, floor(head));
    pc = mix(pc, inkC, ink*yb*shown*vis*body*mix(.5, 1., lod));
    pc += ICE*.12*body*vis*step(.06, ux)*step(ux, .15)*(1. - S(.2 - fwQ, .2 + fwQ, abs(fy - .52)));
    pc += SKY*.07*isHead*body;
    float caret = isHead*body*(1. - S(0., fwC*1.5 + .12, abs(cx - edgeX)))*(1. - S(.38 - fwQ, .38 + fwQ, abs(fy - .52)));
    pc += SKY*caret*(.6 + .4*step(.5, fract(uTime*1.6)))*1.3;
    float age = floor(head) - L;
    float check = step(.21, lineSeed)*step(lineSeed, .29)*step(3., age);
    pc += GOLD*.6*(1. - S(0., fwQ*1.4 + .01, abs(fy - .9)))*step(indent, cx)*step(cx, lineEnd)*check*body;
    /* glass edge: a cool rim, brighter along the top */
    float e = min(min(ux, PSZ.x - ux), min(vy, PSZ.y - vy));
    float rim = 1. - S(0., .018, e);
    pc += SKY*rim*(.35 + .35*S(.4, 0., vy));
    float fog = exp(-max(best - 8., 0.)*.07);
    col = mix(col, mix(DEEP, pc, fog), inPane);
  }

  /* agents: points of light travelling between windows, each with a short trail */
  for (int k = 0; k < 6; k++) {
    float fk = float(k);
    int a = int(mod(fk*2., 5.)), b = int(mod(fk*2. + 1. + floor(fk/2.), 5.));
    if (a == b) b = int(mod(float(b) + 1., 5.));
    float per = 2.8 + .9*h11(fk*5.7);
    float ph = uTime/per + h11(fk*9.1);
    float cyc = floor(ph), s = fract(ph);
    bool back = mod(cyc, 2.) > .5;
    vec3 A = paneC(back ? b : a), B = paneC(back ? a : b);
    vec3 M = (A + B)*.5 + vec3(0., 1.3 + .4*h11(fk), -.6);
    vec2 hd = proj(mix(mix(A, M, s), mix(M, B, s), s), F, off);
    if (length(p - hd) > .5) continue;
    float tr = 0.;
    vec2 prev = hd;
    for (int j = 1; j <= 8; j++) {
      float sj = max(s - float(j)*.04, 0.);
      vec2 cur = proj(mix(mix(A, M, sj), mix(M, B, sj), sj), F, off);
      float dseg = segD(p, prev, cur);
      tr = max(tr, (1. - float(j)/9.)*((1. - S(0., .0032, dseg)) + .35*exp(-dseg*dseg/.00006)));
      prev = cur;
    }
    float live = S(0., .06, s)*S(1., .9, s)*S(.4, 1., uIntro);
    float dh = length(p - hd);
    col += (ICE*exp(-dh*dh/.000025) + SKY*.4*exp(-dh*dh/.001) + SKY*.7*tr)*live*dim;
    /* where it landed last: a gold ring opening on the window */
    vec2 land = proj(A, F, off);
    float r = s*.22;
    col += GOLD*(1. - S(0., .0028, abs(length(p - land) - r)))*S(.3, 0., s)*S(.4, 1., uIntro)*.7*dim;
  }
  col = mix(night(uv)*.92, col, dim);
  outColor = vec4(finish(col, uv, fc), 1.);
}`,
});
