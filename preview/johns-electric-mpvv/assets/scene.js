/* John's Electric · "Wiring Westman": a winter night on the prairie under the northern lights.
   A power line runs from Neepawa out to Dauphin, and current travels it. Scroll walks you down the line. */
(() => {
  const POLES = 10, F = 1.0, CAMH = 0.9;
  const layout = (st) => {
    const W = st.canvas.clientWidth, H = st.canvas.clientHeight, aspect = W / H, narrow = aspect < 1.05;
    return { W, H, aspect, narrow, yh: narrow ? 0.02 : -0.13 };
  };
  Stage.register('johns', {
    colors: ['#020b1f', '#0a1c3d', '#01d2d4', '#eaf4f7', '#3fe3a8'],
    scale: 0.9, mobileScale: 0.75, still: 6.0, introDur: 3.0,
    onFrame(st) {
      const labels = st.labels; if (!labels || labels.length < 2) return;
      const L = layout(st), sc = st.scroll * (1 - st.reprise), cz = sc * 3.6 + (st.page ? 1.2 : 0);
      const camX = st.mouse[0] * 0.25;
      const proj = (X, Y, Z) => { const z = Z - cz; const x = (X - camX) / z * F, y = L.yh + (Y - CAMH) / z * F; return [x * L.H + L.W / 2, L.H / 2 - y * L.H, z]; };
      const poleX = (Z) => (L.narrow ? 1.05 : 1.55) - 0.2 * Z;
      const near = proj(poleX(3.55), 1.95, 3.55), far = proj(poleX(1.7 + (POLES - 1) * 1.85), 1.75, 1.7 + (POLES - 1) * 1.85);
      const ie = 1 - Math.pow(1 - st.intro, 3);
      [[labels[0], near], [labels[1], far]].forEach(([el, q], i) => {
        el.style.transform = `translate3d(${q[0].toFixed(1)}px, ${q[1].toFixed(1)}px, 0) translate(-50%, -130%)`;
        el.style.opacity = (q[2] > 0.3 ? ie * (i ? 0.85 : 1) * (1 - sc * (i ? 0.2 : 0.9)) * (1 - st.reprise) : 0).toFixed(3);
      });
    },
    frag: `
float aspect, px, yh;
vec2 sdBez(vec2 pos, vec2 A, vec2 B, vec2 C){
  vec2 a = B - A, b = A - 2.*B + C, c = a*2., d = A - pos;
  if (dot(b,b) < 1e-7) b += vec2(1e-4, 1e-4);
  float kk = 1./dot(b,b), kx = kk*dot(a,b), ky = kk*(2.*dot(a,a)+dot(d,b))/3., kz = kk*dot(d,a);
  float res, t; float p = ky - kx*kx, p3 = p*p*p, q = kx*(2.*kx*kx - 3.*ky) + kz, h = q*q + 4.*p3;
  if (h >= 0.) { h = sqrt(h); vec2 x = (vec2(h,-h) - q)/2.; vec2 uv = sign(x)*pow(abs(x), vec2(1./3.)); t = clamp(uv.x + uv.y - kx, 0., 1.); vec2 qq = d + (c + b*t)*t; res = dot(qq,qq); }
  else { float z = sqrt(-p), v = acos(q/(p*z*2.))/3., m = cos(v), n = sin(v)*1.732050808; vec3 tt = clamp(vec3(m+m, -n-m, n-m)*z - kx, 0., 1.);
    vec2 qx = d + (c + b*tt.x)*tt.x, qy = d + (c + b*tt.y)*tt.y; float dx = dot(qx,qx), dy = dot(qy,qy); if (dx < dy) { res = dx; t = tt.x; } else { res = dy; t = tt.y; } }
  return vec2(sqrt(res), t);
}
vec3 sky(vec2 p, float ie){
  float h = p.y - yh;
  vec3 c = mix(vec3(.03,.08,.18), uC0, S(0., .55, h));
  c += uC2 * .05 * exp(-h*9.);
  vec2 sp = p*vec2(1., 1.) + vec2(uMouse.x*.01, 0.);
  for (int i=0; i<3; i++) {
    float s = 60. + float(i)*55.; vec2 g = sp*s + float(i)*17.3; vec2 id = floor(g), f = fract(g) - .5;
    vec2 o = h22(id) - .5; float r = h21(id + 3.1);
    float star = S(.06 + .02*float(i), 0., length(f - o*.7)) * step(.86, r);
    float tw = .55 + .45*sin(uTime*(1.5 + r*3.) + r*40.);
    c += mix(uC3, vec3(.7,.85,1.), r) * star * tw * (.85 - .22*float(i)) * S(.02, .3, h);
  }
  float x = p.x*1.1 + uTime*.018;
  float band = .2 + .13*fbm(vec2(x*.9, uTime*.035)) + .06*sin(x*2.3 + uTime*.12);
  float curtain = exp(-sq((h - band)*5.5)) + .55*exp(-sq((h - band - .17)*3.2));
  float rays = .45 + .55*fbm(vec2(x*16., uTime*.25 + h*.6));
  float ripple = .6 + .4*sin(x*6. - uTime*.5 + fbm(vec2(x*3., uTime*.1))*4.);
  float a = curtain * rays * ripple * S(.0, .1, h) * (.35 + .65*ie);
  vec3 ac = mix(uC4, uC2, S(band - .05, band + .12, h));
  ac = mix(ac, vec3(.35,.3,.95), S(band + .1, band + .32, h)*.6);
  c += ac * a * .55;
  return c;
}
void main(){
  vec2 fc = gl_FragCoord.xy; px = 1.5/uRes.y; aspect = uRes.x/uRes.y;
  vec2 p = (fc - .5*uRes)/uRes.y;
  bool narrow = aspect < 1.05;
  yh = narrow ? .02 : -.13;
  float ie = 1. - pow(1. - uIntro, 3.);
  float sc = uScroll*(1. - uReprise);
  float cz = sc*3.6 + (uPage > .5 ? 1.2 : 0.);
  float camX = uMouse.x*.25;
  vec3 col;
  float tree = yh + .006 + .018*fbm(vec2(p.x*7. + camX*2., 3.)) * S(.0, .4, fbm(vec2(p.x*2.1, 7.)));
  float ex = narrow ? -.28 : -aspect*.18; ex -= camX*.06;
  vec2 e = p - vec2(ex, yh);
  float elev = step(abs(e.x), .028) * step(e.y, .135 - abs(e.x)*.9) ;
  elev = max(elev, step(abs(e.x - .002), .012) * step(e.y, .165));
  elev = max(elev, step(abs(e.x + .052), .03) * step(e.y, .05 - (e.x + .052)*.25));
  float house1 = step(abs(p.x - ex - .2), .022) * step(p.y - yh, .02 - abs(p.x - ex - .2)*.5);
  tree = max(tree, yh + max(elev*.2, house1*.035) * step(0., p.y - yh + .001));
  if (p.y > tree) col = sky(p, ie);
  else {
    float h = yh - p.y;
    float depth = 1./max(h, .004);
    vec2 g = vec2((p.x + camX*.4)*depth, depth + cz*3.);
    vec3 snow = mix(vec3(.06,.12,.24), vec3(.02,.05,.12), S(.0, .45, h));
    float fur = S(.47, .5, abs(fract(g.x*.35) - .5)) * S(.0, .08, h) * .35;
    snow += vec3(.12,.2,.3) * fur * .07;
    snow += mix(uC2, uC4, .4) * .09 * exp(-h*7.) * (.4 + .6*ie);
    snow *= .8 + .2*fbm(g*vec2(.4, .6));
    col = p.y > tree - .0035 && p.y < yh + .03 ? vec3(.008,.02,.045) : snow;
    if (p.y > yh - .004) col = vec3(.008,.02,.045);
  }
  col += vec3(1.,.82,.55) * exp(-length((p - vec2(ex + .2, yh + .008))*vec2(1.,1.4))*500.) * 1.2;
  col += vec3(1.,.82,.55) * exp(-length(p - vec2(ex + .2, yh + .008))*70.) * .06;
  for (int i=0; i<9; i++) {
    float r = h21(vec2(float(i), 5.)); float lx = (float(i)/9. - .5)*aspect*1.1 + (r - .5)*.12;
    vec2 lp = vec2(lx - camX*.05, yh + .004);
    float tw = .6 + .4*sin(uTime*(2. + r*3.) + r*20.);
    col += mix(vec3(1.,.85,.6), uC3, step(.5, r)) * exp(-length((p - lp)*vec2(1., 1.6))*420.) * 1.4 * tw;
    col += vec3(1.,.8,.5) * exp(-length(p - lp)*60.) * .05 * tw;
  }
  vec3 line = vec3(0.); float poleMask = 0.;
  vec2 prevTop[3]; vec3 prevW = vec3(0.); bool hasPrev = false; float prevZ = 0.;
  for (int i=0; i<10; i++) {
    float Zw = 1.7 + float(i)*1.85; float z = Zw - cz;
    float X = (narrow ? 1.05 : 1.55) - .2*Zw;
    vec2 base = vec2((X - camX)/z, yh + (0. - .9)/z);
    vec2 top = vec2((X - camX)/z, yh + (1.75 - .9)/z);
    vec2 tops[3];
    for (int k=0; k<3; k++) { float ox = (float(k) - 1.)*.32; tops[k] = vec2((X + ox - camX)/z, yh + (1.7 - .9 + (k==1 ? .1 : 0.))/z); }
    if (z > .25) {
      float w = .045/z;
      float pole = S(px, 0., abs(p.x - base.x) - w*.5) * step(base.y, p.y) * step(p.y, top.y + .012/z);
      float arm = S(px, 0., abs(p.y - (top.y - .035/z)) - .012/z) * step(abs(p.x - top.x), .4/z);
      float m = max(pole, arm) * S(-.2, .2, ie*10. - float(i));
      col = mix(col, vec3(.01,.025,.05), m);
      col += uC2 * S(px*2., 0., abs(p.x - base.x - w*.5)) * pole * .12;
      if (hasPrev) {
        for (int k=0; k<3; k++) {
          vec2 A = prevTop[k], B = tops[k];
          vec2 mid = (A + B)*.5; float sag = .2/((z + prevZ)*.5);
          vec2 C = mid - vec2(0., sag*2.) ;
          vec2 bb = sdBez(p, A, C, B);
          float span = float(i) - 1. + bb.y;
          float th = max(px*.6, .006/((z + prevZ)*.5));
          float wire = S(th + px, th - px*.5, bb.x);
          float drawn = S(0., .3, ie*12. - span);
          float ph = span*.55 - uTime*.9 + float(k)*.13;
          float pulse = exp(-sq((fract(ph) - .5)*9.));
          vec3 wc = mix(vec3(.03,.07,.12), mix(uC2, uC3, pulse*.4), .5 + .5*pulse);
          line += wc * wire * drawn;
          line += uC2 * exp(-bb.x/th*1.4) * (.05 + pulse*.55) * drawn * S(.2, 2., z);
        }
      }
      hasPrev = true;
    } else hasPrev = false;
    prevTop[0] = tops[0]; prevTop[1] = tops[1]; prevTop[2] = tops[2]; prevZ = z;
  }
  col += line;
  col *= mix(1., .72, uPage);
  col *= mix(.6, 1., S(1.5, .25, length(p*vec2(.7,1.))));
  col = aces(col*1.15);
  outColor = vec4(grain(col, fc, .02), 1.);
}`,
  });
})();
