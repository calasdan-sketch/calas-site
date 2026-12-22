/* Sykes Electric · "Live Wire": a wiring plan that flips from old knob and tube to a clean new service.
   The hero breaker switches it back and forth. Move near a wire and it arcs to the pointer. */
(() => {
  Stage.register('sykes', {
    colors: ['#002633', '#00141b', '#fdd023', '#f3f1ec', '#c9852f'],
    scale: 1, mobileScale: 0.8, still: 4.0, introDur: 2.2, mode: 0, modeSpeed: 1.6,
    frag: `
float aspect, px;
const int NP = 7;
float segD(vec2 p, vec2 a, vec2 b, out float h){ vec2 pa=p-a, ba=b-a; h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
vec2 P(int i, int j){
  if (i==0){ vec2 v[4]=vec2[4](vec2(-2.2,.44),vec2(-.62,.44),vec2(-.62,.13),vec2(-.13,.13)); return v[j]; }
  if (i==1){ vec2 v[4]=vec2[4](vec2(-2.2,-.02),vec2(-1.05,-.02),vec2(-1.05,.0),vec2(-.13,.0)); return v[j]; }
  if (i==2){ vec2 v[4]=vec2[4](vec2(-2.,-.6),vec2(-.78,-.6),vec2(-.78,-.14),vec2(-.13,-.14)); return v[j]; }
  if (i==3){ vec2 v[4]=vec2[4](vec2(-.05,1.2),vec2(-.05,.7),vec2(-.05,.45),vec2(-.05,.26)); return v[j]; }
  if (i==4){ vec2 v[4]=vec2[4](vec2(.05,-1.2),vec2(.05,-.7),vec2(.05,-.5),vec2(.05,-.26)); return v[j]; }
  if (i==5){ vec2 v[4]=vec2[4](vec2(1.9,.36),vec2(.52,.36),vec2(.52,.07),vec2(.13,.07)); return v[j]; }
  vec2 v[4]=vec2[4](vec2(1.9,-.42),vec2(.36,-.42),vec2(.36,-.07),vec2(.13,-.07)); return v[j];
}
float sdRB(vec2 p, vec2 b, float r){ vec2 d=abs(p)-b+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
void main(){
  vec2 fc = gl_FragCoord.xy; px = 1.6/uRes.y; aspect = uRes.x/uRes.y;
  vec2 p = (fc - .5*uRes)/uRes.y;
  bool narrow = aspect < 1.05;
  float sc = uScroll*(1.-uReprise);
  vec2 pan = narrow ? vec2(0., .26) : vec2(aspect*.27, .0);
  if (uPage > .5) pan = narrow ? vec2(aspect*.2, .2) : vec2(aspect*.32, 0.);
  float zoom = (narrow ? 1.45 : 1.) * (1. + sc*.35) * (uPage > .5 ? 1.25 : 1.);
  vec2 q = (p - pan) * zoom + vec2(0., sc*.25) - uMouse*.02;
  vec2 m = (vec2(uMouse.x*aspect*.5, uMouse.y*.5) - pan) * zoom + vec2(0., sc*.25) - uMouse*.02;
  float mode = clamp(uMode, 0., 1.), oldk = 1. - mode;
  float flash = 4.*mode*oldk;
  float ie = 1. - pow(1. - uIntro, 3.);

  vec3 col = mix(uC1, uC0, S(-1., .8, p.y + .2));
  vec2 g = q*12.5; vec2 gl = abs(fract(g - .5) - .5)/12.5; vec2 gm = abs(fract(q*2.5 - .5) - .5)/2.5;
  float grid = S(px*.9, 0., min(gl.x, gl.y))*.05 + S(px*1.2, 0., min(gm.x, gm.y))*.09;
  col += mix(vec3(.4,.75,.85), uC3, .3) * grid * (.35 + .65*mode);
  col = mix(col, vec3(.075,.058,.045) + col*.25, oldk*.75);
  float joist = S(.02, .0, abs(fract(q.x*1.7 + .25) - .5) - .17);
  col = mix(col, vec3(.19,.12,.07), joist*oldk*.85);
  col += vec3(.3,.19,.09) * (fbm(q*vec2(1.5,26.)) - .4) * .22 * oldk * joist;

  float dmin = 9., best = 0., near = 9.; vec2 qn = vec2(0.); float total = 0.;
  vec3 wires = vec3(0.);
  for (int i=0; i<NP; i++){
    float s = 0., dp = 9., sp = 0.;
    for (int j=0; j<3; j++){
      vec2 a = P(i,j), b = P(i,j+1); float h; float d = segD(q, a, b, h); float L = length(b-a);
      if (d < dp){ dp = d; sp = s + h*L; }
      float hm; float dm = segD(m, a, b, hm); if (dm < near){ near = dm; qn = mix(a, b, hm); }
      s += L;
    }
    float len = s;
    float drawn = S(0., .02, ie*(len + .4) - (len - sp));
    float lane = float(i);
    /* old: twin conductors on porcelain knobs, dim and flickering */
    float flick = .65 + .35*vnoise(vec2(uTime*7. + lane*3.1, lane));
    float tw = S(.0045, .0, abs(dp - .013) - .0015);
    vec3 cloth = uC4 * (.55 + .45*flick);
    float kn = length(vec2(dp, (fract(sp/.22 + .5) - .5)*.22)) - .019;
    float knob = S(px, -px, kn);
    float knobSh = S(.02, -.01, kn + .006);
    vec3 por = mix(uC3*.82, uC3*1.05, S(.01,-.01, length(vec2(dp - .006, (fract(sp/.22 + .5) - .5)*.22 + .006)) - .01));
    /* new: one clean cable carrying a yellow current toward the panel */
    float core = S(.006, .0, dp - .0025);
    float halo = exp(-dp*60.);
    float pulse = 0.; float ph = sp*3.2 - uTime*(1.2 + 2.2*mode) + lane*.37;
    pulse = pow(S(.0, .5, fract(ph)) * S(1., .5, fract(ph)), 6.) * 2.;
    vec3 newc = mix(vec3(.82,.88,.9)*.5, uC2, .35)*core + uC2*halo*(.25 + pulse*.9) + uC2*core*pulse*1.4;
    vec3 oldc = cloth*tw*.75 + uC4*exp(-dp*45.)*.12*flick;
    vec3 w = mix(oldc, newc, mode) * drawn;
    w = mix(w, mix(w, por*(.5 + .5*knobSh), knob), oldk*drawn);
    float fade = narrow ? S(-.1, .45, p.y)*.8 + .2 : S(-aspect*.5, aspect*.12, p.x)*.86 + .14;
    wires += w * fade;
  }
  col += wires;
  /* service panel */
  vec2 pp = q;
  float panel = sdRB(pp, vec2(.13, .25), .018);
  float pin = S(px, -px, panel);
  vec3 steel = mix(vec3(.2,.25,.27), vec3(.36,.42,.44), S(-.25, .25, pp.y))*.9;
  col = mix(col, steel*(.55 + .45*ie), pin*ie);
  col += uC3 * S(.004, .0, abs(panel)) * .35 * ie;
  vec2 bc = vec2(abs(pp.x) - .055, pp.y);
  float row = floor((bc.y + .2)/.05);
  vec2 cell = vec2(bc.x, mod(bc.y + .2, .05) - .025);
  float brk = sdRB(cell, vec2(.032, .014), .004);
  float bon = step(0., row) * step(row, 7.) * step(abs(bc.x), .045);
  float lit = S(.0, .2, mode*9. - row - (pp.x > 0. ? .5 : 0.));
  vec3 bcol = mix(vec3(.12,.14,.15), mix(vec3(.75,.42,.15), uC2, mode), lit*.9);
  col = mix(col, bcol, S(px, -px, brk)*bon*pin*ie);
  col += uC2 * exp(-abs(brk)*120.)*bon*pin*lit*mode*.15;
  /* arc from the nearest wire to the pointer */
  float md = length(q - m);
  if (near < .2 && uPage < .5) {
    vec2 ab = m - qn; float L = length(ab); vec2 dir = L > 1e-4 ? ab/L : vec2(1.,0.), nr = vec2(-dir.y, dir.x);
    float h = clamp(dot(q - qn, dir)/max(L,1e-4), 0., 1.);
    float jag = (fbm(vec2(h*9., uTime*18.)) - .5) * .06 * sin(h*PI);
    float ad = abs(dot(q - qn, nr) - jag);
    float amp = S(.2, .05, near) * (.5 + .5*mode) * S(.015, .05, L);
    col += mix(uC2, vec3(1.), .5) * (S(.003, .0, ad)*1.2 + exp(-ad*90.)*.5) * amp * step(dot(q-qn,dir), L) * step(0., dot(q-qn,dir));
    col += uC2 * exp(-md*30.) * .25 * amp;
  }
  col += uC2 * flash * .12;
  col *= mix(1., .7, uPage);
  col *= mix(.55, 1., S(1.5, .3, length(p*vec2(.75,1.))));
  col = aces(col*1.05);
  outColor = vec4(grain(col, fc, .02), 1.);
}`,
  });
})();
