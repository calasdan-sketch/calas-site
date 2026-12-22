/* Calas motion · scene "snow" (Dispatch Me): a big parking lot on a snowy Winnipeg night, seen low from
   its edge. Light poles pool light on the snow, a plow crosses with its headlights and amber beacon and
   leaves a dark cleared lane behind it, another works far off, and snow falls past the camera in three
   layers. Quiet behind the words. */
if (window.CalasStage) CalasStage.register('snow', {
  scale: 0.8, mobileScale: 0.8, introDur: 2.6,
  frag: `
const float CAMH = 2.2;
float flakes(vec2 p, float cellS, float sp, float rad, float stretch, float seed){
  vec2 q = p/cellS;
  q.y += uTime*sp/cellS;
  q.x += sin(uTime*.35 + seed)*.25 + uTime*.1;
  vec2 c = floor(q), f = fract(q);
  float v = 0.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(i, j);
    vec2 h = h22(c + o + seed);
    if (h.x > .5) continue;
    vec2 pt = o + .15 + .7*h + vec2(sin(uTime*1.1 + h.y*30.)*.08, 0.);
    vec2 d = (f - pt)*cellS; d.y /= stretch;
    v += S(rad, rad*.2, length(d))*(.45 + .55*h.y);
  }
  return v;
}
float rbox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main(){
  vec2 fc = gl_FragCoord.xy, uv = fc/uRes;
  float asp = uRes.x/uRes.y;
  vec2 p = (fc - .5*uRes)/uRes.y;
  float mob = uMobile;
  vec2 vp = vec2(mix(.3*asp*.5*1.6, .06, mob) + uMouse.x*.015, mix(.1, .16, mob) + uMouse.y*.008);
  float hy = vp.y, above = p.y - hy;
  float dim = copyDim(uv, .24);
  float camX = -6.;

  /* sky: low cloud lit from below by the city */
  vec3 col = mix(NIGHT*1.25 + BLUE*.08, DEEP*.85, S(0., .45, above));
  col += BLUE*.12*fbm3(vec2(p.x*2.5 + uTime*.01, p.y*7.))*S(.35, 0., above);
  col += (BLUE*.3 + SKY*.05)*exp(-max(above, 0.)*10.)*exp(-sq((p.x - vp.x)*1.4));

  /* poles on the far edge: lamps glowing through the snow */
  for (int k = 0; k < 7; k++) {
    float Xp = -60. + float(k)*24.;
    float Zp = 150. + 25.*h11(float(k)*3.7);
    float sx = vp.x + (Xp - camX)/Zp, sy0 = hy - CAMH/Zp, sy1 = hy + (11. - CAMH)/Zp;
    float pole = (1. - S(.0, .0012, abs(p.x - sx)))*step(sy0, p.y)*step(p.y, sy1);
    col = mix(col, DEEP*.7, pole*.6);
    vec2 lh = p - vec2(sx, sy1);
    col += mix(ICE, GOLD, .15)*(exp(-dot(lh, lh)/(.00002))*.9 + exp(-dot(lh, lh)/.0009)*.16);
  }

  if (above < 0.) {
    float dy = -above;
    float z = CAMH/dy;
    float X = camX + (p.x - vp.x)*z;
    vec2 g = vec2(X, z);
    float fwX = fwidth(X), fwZ = fwidth(z);
    vec3 snowC = mix(NIGHT*1.5, ICE*.26, .28);
    vec3 asph = DEEP*.95 + BLUE*.03;
    vec3 gcol = snowC*(.9 + .14*vnoise(g*vec2(.6, .25)) + .05*vnoise(g*3.));
    /* lanes cleared earlier, already dusted again */
    float lane1 = 1. - S(1.6, 1.6 + fwX*1.5, abs(X - 10.));
    gcol = mix(gcol, mix(asph, snowC, .35), lane1*.85);
    gcol += ICE*.05*(1. - S(0., .9 + fwX, abs(abs(X - 10.) - 2.4)));
    /* the near plow: crossing left to right, clearing as it goes */
    float zA = 19.;
    float cyc = fract(uTime/15.);
    float xA = mix(-24., 8., cyc);
    float inA = 1. - S(1.7, 1.7 + fwZ*1.5, abs(z - zA));
    float clearedA = inA*(1. - S(xA - 3., xA - 2.2, X))*step(-24., X);
    gcol = mix(gcol, asph, clearedA);
    gcol += ICE*.06*inA*(1. - S(.0, .5 + fwZ, abs(abs(z - zA) - 2.1)));
    /* light: the plow's headlights spill ahead of it, the poles pool light on the snow */
    float ahead = step(xA, X);
    gcol += mix(ICE, SKY, .2)*.32*exp(-sq((X - xA - 6.)/5.) - sq((z - zA)/2.2))*ahead;
    for (int k = 0; k < 3; k++) {
      vec2 lp = vec2(-30. + float(k)*30., 44. + float(k)*9.);
      vec2 dl = g - lp;
      gcol += mix(ICE, GOLD, .1)*.14*exp(-dot(dl, dl)/80.);
    }
    /* the far plow, small and working the other way */
    float zB = 92.;
    float xB = mix(52., -38., fract(uTime/22. + .3));
    float inB = 1. - S(1.6, 1.6 + fwZ*1.5, abs(z - zB));
    gcol = mix(gcol, asph, inB*S(xB + 2.2, xB + 3., X)*step(X, 52.)*.9);
    float fog = exp(-z*.012);
    col = mix(col, gcol, fog);

    /* the near plow: cab, box and blade in silhouette, a light bar on the roof, headlights ahead */
    vec2 sA = vec2(vp.x + (xA - camX)/zA, hy - CAMH/zA);
    float k1 = 1./zA;
    vec2 q = (p - sA)/k1;
    float fq = fwidth(q.x);
    float cab = rbox(q - vec2(1.25, 1.55), vec2(.85, .95), .18);
    float box = rbox(q - vec2(-1.35, 1.25), vec2(1.65, .9), .12);
    vec2 bq = q - vec2(2.55, .5); bq.x -= bq.y*.35;
    float blade = rbox(bq, vec2(.28, .48), .05);
    float truck = min(min(cab, box), blade);
    float tm = 1. - S(-fq, fq, truck);
    float rim = (1. - S(0., fq*2.5, abs(truck + fq*1.2)))*S(.8, 2.4, q.y);
    col = mix(col, DEEP*.62 + BLUE*.04, tm*.96);
    col += ICE*.16*rim*tm;
    float blink = .3 + .7*S(-.2, .6, sin(uTime*7.5));
    vec2 bA = sA + vec2(1.25*k1, 2.62*k1);
    vec2 hA = sA + vec2(2.05*k1, 1.15*k1);
    col += GOLD*(exp(-dot(p - bA, p - bA)/(k1*k1*.05))*1.4 + exp(-dot(p - bA, p - bA)/(k1*k1*3.5))*.25)*blink;
    col += ICE*(exp(-dot(p - hA, p - hA)/(k1*k1*.03))*1.2 + exp(-dot(p - hA, p - hA)/(k1*k1*2.))*.22);
    vec2 sB = vec2(vp.x + (xB - camX)/zB, hy - CAMH/zB);
    float k2 = 1./zB;
    vec2 bB = sB + vec2(0., 2.7*k2);
    col += GOLD*(exp(-dot(p - bB, p - bB)/(k2*k2*.12))*.9)*(.5 + .5*sin(uTime*7.5 + 2.));
    vec2 hB = p - sB - vec2(-1.2*k2, .9*k2);
    col += ICE*.6*exp(-dot(hB, hB)/(k2*k2*.05));
  }
  col *= mix(.35, 1., dim);
  /* falling snow, three layers; the nearest are large, soft and streaked by the shutter */
  vec2 sp = fc/uRes.y;
  float fl = flakes(sp, .045, .05, .0028, 1., 1.)*.45 + flakes(sp, .085, .09, .0055, 1.3, 7.)*.55 + flakes(sp, .22, .22, .016, 2.2, 13.)*.42;
  col += ICE*fl*mix(.45, 1., dim)*.55;
  col *= mix(.2, 1., S(0., .8, uIntro));
  outColor = vec4(finish(col, uv, fc), 1.);
}`,
});
