/* Calas motion · scene "voice" (Quote Me): a voice note leaves the phone as rings of sound. Where a ring
   crosses the faint ruled lines of a page it writes a short bright stroke, so the night fills with
   lines the way a quote fills with priced items. Quiet behind the words. */
if (window.CalasStage) CalasStage.register('voice', {
  scale: 0.85, mobileScale: 0.85, introDur: 2.2, focus: [0.76, 0.5],
  frag: `
float env(float t){
  float a = S(.42, .72, vnoise(vec2(t*2.1, 3.1)));
  return a * (.55 + .45*vnoise(vec2(t*9.3, 1.7)));
}
void main(){
  vec2 fc = gl_FragCoord.xy, uv = fc/uRes;
  float asp = uRes.x/uRes.y, px = 1./uRes.y;
  vec2 p = (fc - .5*uRes)/uRes.y;
  vec2 F = (uFocus - .5)*vec2(asp, 1.) + uMouse*.015;
  vec2 d = (p - F)*vec2(.8, 1.);
  float r = length(d);
  vec2 dir = d/max(r, 1e-4);
  float wob = vnoise(dir*1.7 + uTime*.22) - .5;
  float rr = r*(1. + .1*wob);
  float c = .2 + .12*uScroll;
  float lam = .072;
  float te = uTime - rr/c;
  float e = env(te);
  float ph = (rr - uTime*c)/lam;
  float dd = min(fract(ph), 1.-fract(ph))*lam;
  float ring = 1. - S(0., px*1.6, dd);
  float band = 1. - S(0., lam*.28, dd);
  float fall = exp(-r*1.15) * S(.0, .06, r - .02);
  float reach = S(uIntro*2.6, uIntro*2.6 - .25, r);

  vec3 col = night(uv);
  col += BLUE*.16*exp(-r*2.4) + SKY*.05*exp(-r*5.)*(.4 + e);

  /* the page: faint ruled lines */
  float s = .052;
  float dy = abs(fract(p.y/s + .5) - .5)*s;
  float rl = 1. - S(0., px*1.15, dy);
  float dim = copyDim(uv, .22);
  float strokes = rl * band * e * fall * 2.1;
  col += SKY * dim * (rl*.045 + ring*e*fall*.42*reach + strokes*reach*.55);
  /* a gold tick where a loud ring meets a line: the priced item */
  float tick = rl * band * S(.62, .9, e) * fall * reach * step(.86, h11(floor(p.y/s + .5)*7.1 + floor(te*3.)));
  col += GOLD * dim * tick * .5;
  outColor = vec4(finish(col, uv, fc), 1.);
}`,
});
