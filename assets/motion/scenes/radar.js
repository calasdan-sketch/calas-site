/* Calas motion · scene "radar" (Lead Me): a slow sweep turns around the sample card. Each small light is a
   business on the map; it brightens as the beam passes and fades. A few fit what you sell: they keep a thin
   gold ring for a moment, the way Lead Me marks a good fit. Quiet behind the words. */
if (window.CalasStage) CalasStage.register('radar', {
  scale: 0.85, mobileScale: 0.85, introDur: 2.4, focus: [0.76, 0.5],
  frag: `
float angGap(float a, float b){ return mod(a - b, TAU); }
void main(){
  vec2 fc = gl_FragCoord.xy, uv = fc/uRes;
  float asp = uRes.x/uRes.y, px = 1./uRes.y;
  vec2 p = (fc - .5*uRes)/uRes.y;
  vec2 F = (uFocus - .5)*vec2(asp, 1.) + uMouse*.012;
  vec2 d = p - F;
  float r = length(d);
  float a = atan(d.y, d.x);
  float sw = uTime*.55 + uScroll*2.;
  float behind = angGap(sw, a);                 /* how far the beam has already passed this angle */
  float dim = copyDim(uv, .25);
  float reach = S(uIntro*2.2, uIntro*2.2 - .3, r);

  vec3 col = night(uv);
  /* range rings and bearing lines */
  float rs = .16;
  float rd = abs(fract(r/rs + .5) - .5)*rs;
  float rings = (1. - S(0., px*1.2, rd)) * S(.02, .1, r) * exp(-r*.9);
  float spokes = 0.;
  for (int i = 0; i < 6; i++) { float th = float(i)*PI/6.; spokes += 1. - S(0., px*1.1, abs(dot(d, vec2(-sin(th), cos(th))))); }
  col += SKY*dim*reach*(rings*.1 + spokes*.03*exp(-r*1.6));
  col += BLUE*.12*exp(-r*3.)*reach;
  /* the sweep: a bright edge and a fading wake */
  float wake = exp(-behind*2.2) * S(.03, .12, r) * exp(-r*.75);
  float edge = (1. - S(0., px*1.6 + .002, abs(sin(behind)*r))) * step(behind, PI*.5) * S(.03, .1, r) * exp(-r*.9);
  col += SKY*dim*reach*(wake*.32 + edge*.65);

  /* businesses: one jittered light per cell, denser where the map says towns */
  float g = .055;
  vec2 cell = floor(p/g);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = cell + vec2(i, j);
    float hh = h21(c);
    float town = S(.42, .62, fbm3(c*g*2.2 + 7.3));
    if (hh > .18 + .55*town) continue;
    vec2 pt = (c + .2 + .6*h22(c*1.7))*g;
    vec2 dv = pt - F;
    float pr = length(dv);
    if (pr < .03) continue;
    float pa = atan(dv.y, dv.x);
    float since = angGap(sw, pa)/.55;           /* seconds since the beam passed it */
    float flash = exp(-since*1.1);
    float dist = length(p - pt);
    float base = .13 + .08*h11(hh*91.);
    float dotv = exp(-sq(dist/(px*1.9))) * (base + 1.3*flash);
    float halo = exp(-dist*dist/(px*px*40.)) * flash * .35;
    col += SKY*dim*reach*(dotv + halo)*exp(-pr*.5);
    /* a good fit: a gold ring that opens and fades after the beam */
    if (h11(hh*313.) < .09) {
      float rad = px*5. + since*.022;
      float ringv = (1. - S(0., px*1.3, abs(dist - rad))) * exp(-since*.9) * step(since, 3.2);
      col += GOLD*dim*reach*ringv*.75;
    }
  }
  outColor = vec4(finish(col, uv, fc), 1.);
}`,
});
