/* Calas motion · scene "blueprint" (Watchpost): the floor plan of a small business in thin blueprint lines.
   A few doors are decoys, marked with a small gold diamond. Every few seconds one is tried: a gold ring
   opens around it and a quiet signal runs to the alert on the sample card. Quiet behind the words. */
if (window.CalasStage) CalasStage.register('blueprint', {
  scale: 0.85, mobileScale: 0.85, introDur: 2.4, focus: [0.76, 0.5],
  frag: `
const float Z = 4.2;
const float EV = 3.4;
mat2 R;
vec2 OFF;
vec2 toPlan(vec2 p){ return R*(p*Z) + OFF; }
vec2 toScreen(vec2 P){ return (transpose(R)*(P - OFF))/Z; }
/* one wall edge: returns wall line, door leaf/arc and decoy marker coverage */
void edge(vec2 e, bool vert, vec2 f, vec2 cellSide, vec2 forced, float px, inout float wl, inout float dr, inout float dc){
  float seed = vert ? 1.3 : 2.9;
  bool isF = all(equal(e, forced)) && vert;
  float wall = (h21(e*seed + .1) < .7 || isF) ? 1. : 0.;
  if (wall < .5) return;
  bool door = h21(e*seed*2.1 + .4) < .36 || isF;
  /* along: position along the edge (0..1); across: signed distance from the edge, + into this cell */
  float along = vert ? f.y : f.x;
  float across = vert ? (cellSide.x > 0. ? f.x : 1. - f.x) : (cellSide.y > 0. ? f.y : 1. - f.y);
  float gap = door ? (1. - step(along, .3))*(1. - step(.7, along)) : 0.;
  float dl = abs(across - .035);
  wl = max(wl, (1. - S(0., px*1.3, min(dl, abs(across + .035))))*(1. - gap));
  if (!door) return;
  /* the leaf swings into one side only */
  float side = h21(e*seed*3.3 + .7) < .5 ? 1. : -1.;
  float into = vert ? cellSide.x : cellSide.y;
  if (side == into) {
    vec2 hinge = vec2(.3, 0.);
    vec2 q = vec2(along, across) - hinge;
    float leaf = 1. - S(0., px*1.4, abs(q.x))*1.;
    leaf *= step(0., q.y)*step(q.y, .4);
    float arc = (1. - S(0., px*1.2, abs(length(q) - .4)))*step(0., q.x)*step(0., q.y);
    dr = max(dr, max(leaf*.9, arc*.5));
  }
  if (h21(e*seed*4.7 + .2) < .2 || isF) {
    vec2 m = vec2(along - .5, across);
    float dia = abs(abs(m.x) + abs(m.y) - .055);
    dc = max(dc, 1. - S(0., px*1.4, dia));
  }
}
void main(){
  vec2 fc = gl_FragCoord.xy, uv = fc/uRes;
  float asp = uRes.x/uRes.y;
  vec2 p = (fc - .5*uRes)/uRes.y;
  R = rot(.16);
  OFF = vec2(uTime*.045, uTime*.018 + uScroll*1.2) + uMouse*.06;
  vec2 P = toPlan(p);
  float px = Z/uRes.y*1.05;
  vec2 c = floor(P), f = fract(P);
  float dim = copyDim(uv, .28);
  float reach = S(0., .35, uIntro*1.25 - (1. - uv.x)*.45);

  /* the event: which decoy is tried now */
  float k = floor(uTime/EV);
  float te = uTime - k*EV;
  vec2 cen = toPlan((uFocus - .5)*vec2(asp, 1.) - vec2(.35*asp*.5, 0.));
  vec2 forced = floor(cen + (h22(vec2(k, 3.1)) - .5)*vec2(3., 2.2));

  vec3 col = night(uv);
  /* graph paper */
  vec2 g4 = abs(fract(P*4.) - .5)/4.;
  float grid = 1. - S(0., px*1., min(g4.x, g4.y));
  col += SKY*.025*grid*dim*reach;

  float wl = 0., dr = 0., dc = 0.;
  edge(c, true, f, vec2(1., 0.), forced, px, wl, dr, dc);
  edge(c + vec2(1., 0.), true, f, vec2(-1., 0.), forced, px, wl, dr, dc);
  edge(c, false, f, vec2(0., 1.), forced, px, wl, dr, dc);
  edge(c + vec2(0., 1.), false, f, vec2(0., -1.), forced, px, wl, dr, dc);
  col += SKY*dim*reach*(wl*.3 + dr*.2);
  col += GOLD*dim*reach*dc*.55;

  /* the alarm: rings in the plan around the tried door, and a signal to the card */
  vec2 Pd = forced + vec2(0., .5);
  float dist = length(P - Pd);
  float rr = te*1.15;
  float fade = exp(-te*.75)*S(0., .15, te);
  float ring = (1. - S(0., px*1.4, abs(dist - rr))) + .6*(1. - S(0., px*1.4, abs(dist - rr*.62)));
  col += GOLD*ring*fade*.6*reach*dim;
  col += GOLD*.08*exp(-dist*3.)*fade*reach;
  vec2 sd = toScreen(Pd);
  vec2 sf = (uFocus - .5)*vec2(asp, 1.);
  float sl = segD(p, sd, sf);
  vec2 ab = sf - sd;
  float tt = clamp(dot(p - sd, ab)/dot(ab, ab), 0., 1.);
  float run = S(.0, .9, te) ;
  float pulse = exp(-sq((tt - run)*9.))*step(tt, run + .05);
  float line = (1. - S(0., 1.3/uRes.y, sl))*(.18 + .9*pulse)*step(tt, run)*exp(-max(te - 1.2, 0.)*1.4);
  col += GOLD*line*.55*reach;
  outColor = vec4(finish(col, uv, fc), 1.);
}`,
});
