/* Star Produce · "Sunlit field": warm morning light, drifting pollen and seed, and a soft halo
   where the photo globe sits (the globe itself is HTML, so it shows Star Produce's own photos). */
(() => {
  Stage.register('star', {
    colors: ['#fbfbf6', '#e7f0dc', '#5b7f4a', '#7cc242', '#f39a1e'],
    scale: 0.75, mobileScale: 0.6, still: 4.6, introDur: 2.4,
    frag: `
float aspect;
void main(){
  vec2 fc = gl_FragCoord.xy; vec2 p = (fc - .5*uRes)/uRes.y; aspect = uRes.x/uRes.y;
  bool narrow = aspect < 1.05;
  vec2 g = narrow ? vec2(0., .2) : vec2(aspect*.24, .0);
  if (uPage > .5) g = narrow ? vec2(aspect*.2, .2) : vec2(aspect*.3, 0.);
  float ie = 1. - pow(1. - uIntro, 3.);
  float sc = uScroll*(1. - uReprise);
  vec2 sun = vec2(-aspect*.42, .55) + uMouse*.03;
  vec3 col = mix(uC0, uC1, S(.1, 1.2, length((p - g)*vec2(.65, 1.))));
  col = mix(col, vec3(1.,.99,.94), S(1.05, .0, length(p - sun))*.45);
  vec2 d = p - sun; float a = atan(d.y, d.x), r = length(d);
  float rays = fbm(vec2(a*7. + uTime*.03, uTime*.05))*.8 + fbm(vec2(a*19. - uTime*.02, 3.))*.4;
  col += vec3(1.,.94,.74) * pow(rays, 2.4) * .2 * S(1.6, .1, r) * S(.0, .3, r) * (.4 + .6*ie);
  float hal = length(p - g);
  col = mix(col, uC1*.96, S(.62, .34, hal)*.5);
  col -= vec3(.06,.05,.03) * exp(-sq((hal - .36)*9.)) * .5 * ie;
  col = mix(col, col*.94 + uC2*.03, S(.5, .0, abs(p.y - g.y + .43))*S(.6, .2, abs(p.x - g.x))*.4);
  vec3 pol = vec3(0.);
  for (int i=0; i<3; i++){
    float s = 5. + float(i)*4.5; float dp = 1. + float(i)*.6;
    vec2 q = p*s + vec2(uTime*.06*dp, -uTime*.11*dp - sc*2.*dp) + uMouse*.15*dp + float(i)*13.1;
    vec2 id = floor(q), f = fract(q) - .5; vec2 o = h22(id) - .5; float rr = h21(id + 1.7);
    float sz = .05 + .12*rr*rr;
    float dd = length(f - o*.6);
    float b = S(sz, sz*.55, dd) * step(.78, rr) * (.55 + .45*sin(uTime*(.6 + rr) + rr*30.));
    vec3 pc = rr > .93 ? uC4 : (rr > .86 ? uC3 : vec3(1.,.97,.85));
    pol += pc * b * (.16 + .1*float(i)) * ie;
  }
  col = mix(col, col + pol, 1.);
  col *= mix(1., .96, uPage);
  outColor = vec4(grain(clamp(col, 0., 1.), fc, .012), 1.);
}`,
  });
})();
