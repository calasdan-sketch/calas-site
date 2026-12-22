/* Calas motion · scene "highway" (Haul Me): a prairie highway at night, seen low from the cab. Lane
   paint streams past, oncoming headlights and taillights ahead are drawn as long-exposure trails, power
   poles tick by on the right, and the city glows on the horizon. Quiet behind the words. */
if (window.CalasStage) CalasStage.register('highway', {
  scale: 0.8, mobileScale: 0.8, introDur: 2.6,
  frag: `
const float CAMH = 1.7;
float curveX(float z){ return -.0021*z*z; }
float lanePaint(float X, float fwX, float at, float w){ float d = abs(X - at); return 1. - S(w*.5, w*.5 + fwX, d); }
void main(){
  vec2 fc = gl_FragCoord.xy, uv = fc/uRes;
  float asp = uRes.x/uRes.y;
  vec2 p = (fc - .5*uRes)/uRes.y;
  float mob = uMobile;
  vec2 vp = vec2(mix(.36*asp*.5*1.6, .08, mob) + uMouse.x*.02, mix(.07, .12, mob) + uMouse.y*.01);
  float hy = vp.y;
  float speed = 24. + 30.*uScroll;
  float T = uTime*speed;
  float dim = copyDim(uv, .38);
  float intro = uIntro;

  /* sky */
  float above = p.y - hy;
  vec3 horizon = mix(NIGHT*1.5, BLUE*.55, .35);
  vec3 col = mix(horizon, DEEP*.9, S(0., .42, above));
  float cg = exp(-sq((p.x - vp.x)*2.2) - max(above, 0.)*9.);
  col += (BLUE*.35 + SKY*.08)*cg;
  vec2 sp = floor(fc/2.);
  col += SKY*.5*step(.9975, h21(sp))*S(.04, .3, above)*(.5 + .5*sin(uTime*2. + h21(sp)*40.));
  /* the city on the horizon: a low line of towers with a few lit windows */
  float bx = (p.x - vp.x)*90.;
  float bi = floor(bx);
  float bh = (.25 + 1.6*sq(h11(bi*3.1)))*exp(-sq((p.x - vp.x - .04)*7.))*.012;
  float tower = step(0., above)*step(above, bh)*step(.25, h11(bi*7.7));
  vec3 tc = DEEP*1.2 + SKY*.25*step(.93, h21(floor(vec2(bx*3., above*900.))))*step(above, bh - .001);
  col = mix(col, tc, tower);

  if (above < 0.) {
    float dy = -above;
    float z = CAMH/dy;
    float X = 1.8 + (p.x - vp.x)*z - curveX(z);
    float fwX = fwidth(X);
    float fog = exp(-z*.011);
    vec3 ground = mix(DEEP*1.25, NIGHT*.85, S(-.2, 0., -dy));
    /* prairie: furrows and the odd section road */
    float side = S(7.4, 8.4, abs(X - 0.));
    float fur = abs(fract((X + z*.0)*.55) - .5);
    ground += BLUE*.06*side*(1. - S(0., .25 + fwX, fur))*fog;
    float sec = abs(fract((z + T*0. + 400.)/160.) - .5)*160.;
    ground += SKY*.035*side*(1. - S(0., 1. + fwidth(z)*1.5, sec))*fog;
    /* asphalt */
    float onRoad = 1. - S(7.2, 7.2 + fwX*2., abs(X));
    vec3 asph = DEEP*1.05 + NIGHT*.18;
    col = mix(ground, asph, onRoad);
    /* paint */
    float zz = z + T;
    float dash = step(fract(zz/12.), .26);
    float paint = lanePaint(X, fwX, 3.6, .14)*dash + lanePaint(X, fwX, -3.6, .14)*dash + lanePaint(X, fwX, 7.1, .16) + lanePaint(X, fwX, -7.1, .16);
    float med = lanePaint(X, fwX, -.14, .1) + lanePaint(X, fwX, .14, .1);
    float sub = S(.6, .15, fwX);
    col += ICE*.22*paint*fog*sub + GOLD*.5*med*fog*sub;

    /* light trails: taillights ahead in our lanes, headlights coming at us */
    float glow = 0.; vec3 lc = vec3(0.);
    for (int L = 0; L < 4; L++) {
      float lx = (L < 2) ? 1.8 + 3.6*float(L) : -1.8 - 3.6*float(L - 2);
      bool ours = L < 2;
      float rel = ours ? 4. + 3.*float(L) : 52. + 6.*float(L);
      float per = ours ? 70. + 25.*float(L) : 90. + 20.*float(L);
      float pos = (ours ? z - uTime*rel : z + uTime*rel) + float(L)*37.;
      float k = floor(pos/per);
      float u = fract(pos/per)*per;
      float len = ours ? 22. + 30.*h11(k*1.3 + float(L)) : 60. + 50.*h11(k*1.7 + float(L));
      float has = step(ours ? .15 : .3, h11(k*5.1 + float(L)*11.));
      float inside = has*S(0., 2., u)*(1. - S(len - 2., len, u))*S(ours ? 12. : 3., ours ? 22. : 8., z);
      float head = ours ? 1. - u/len : u/len;
      float bright = inside*(.25 + .75*sq(clamp(head, 0., 1.)));
      for (int s = -1; s <= 1; s += 2) {
        float d = abs(X - lx - float(s)*.75);
        float core = 1. - S(.08, .08 + fwX*1.2, d);
        float halo = exp(-sq(d/max(fwX*5., .25)));
        float v = bright*(core*.9 + halo*.35)*fog;
        lc += (ours ? GOLD : mix(ICE, SKY, .35))*v;
      }
    }
    col += lc*dim;
    /* wet road: a soft sheen of the trails and the city */
    col += (BLUE*.22 + SKY*.05)*onRoad*exp(-sq((p.x - vp.x)*2.6))*S(.5, 0., dy)*fog;
    col = mix(horizon*.9, col, fog*.92 + .08);
  }

  /* power poles and wires on the right shoulder */
  float sx = p.x - vp.x;
  if (sx > .002) {
    float zp = (11.5 - 1.8)/sx;
    zp = zp; float Xd = zp;
    float yw = CAMH + (p.y - hy)*zp;
    float uz = (zp + T)/55.;
    float fu = fract(uz);
    float poleW = .22/zp*1.;
    float pole = (1. - S(.0, .0018 + .25/zp, abs(fu - .5)*55./zp))*step(yw, 9.5)*step(0., yw);
    float sag = 8.6 - 1.1*4.*fu*(1. - fu);
    float wire = 0.;
    for (int w = 0; w < 2; w++) { float hw = sag - float(w)*.55; wire += 1. - S(0., .0012*zp + .03, abs(yw - hw)); }
    float pf = exp(-zp*.012)*S(.0, .03, sx);
    col = mix(col, DEEP*.8, clamp(pole*pf*1.2, 0., 1.)*.9);
    col += SKY*.05*wire*pf;
  }
  col *= mix(.25, 1., S(0., .8, intro));
  outColor = vec4(finish(col, uv, fc), 1.);
}`,
});
