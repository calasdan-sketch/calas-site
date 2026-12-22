/* Steingarten & Company · "Two partners, one firm": two orbs of liquid gold in a slow orbit,
   drawn together into one as you scroll. The four practice areas orbit as labels. */
(() => {
  Stage.register('steingarten', {
    colors: ['#141416', '#2a2a2f', '#e5b620', '#f4f2ec', '#9b7414'],
    scale: 0.8, mobileScale: 0.72, still: 5.2, introDur: 2.8, p1: -9,
    /* where the hero words end, so the gold can dim as it passes behind them (read by the shader as uP1) */
    bind(st, prog) {
      const hc = st.hc === undefined ? (st.hc = document.querySelector('.hero-copy')) : st.hc;
      const W = st.canvas.clientWidth, H = st.canvas.clientHeight;
      if (!hc || !H || !prog.u.uP1) return;
      st.p1 = st.p1T = (hc.getBoundingClientRect().right - W / 2) / H;
      st.gl.uniform1f(prog.u.uP1, st.p1);
    },
    onFrame(st) {
      const labels = st.labels; if (!labels || !labels.length) return;
      const W = st.canvas.clientWidth, H = st.canvas.clientHeight, aspect = W / H, narrow = aspect < 1.05;
      const lp = narrow ? [0, 0.2] : [aspect * 0.22, 0.0];
      const camZ = (narrow ? Math.max(6.2, 5.4 / aspect) : 5.0) + (st.page ? 1.8 : 0);
      const sc = st.scroll * (1 - st.reprise), ie = 1 - Math.pow(1 - st.intro, 3);
      labels.forEach((el, i) => {
        const a = i / labels.length * Math.PI * 2 + st.time * 0.16;
        const R = 2.05 - sc * 0.4, x = Math.cos(a) * R, y = Math.sin(a) * R * 0.28 + 0.05, z = Math.sin(a) * R * 0.8;
        const k = 1.55 / (camZ - z);
        const px = (x * k + lp[0]) * H + W / 2, py = H / 2 - (y * k + lp[1]) * H;
        const front = z > -0.2;
        el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%) scale(${(0.82 + 0.25 * (z / R + 1) / 2).toFixed(3)})`;
        el.style.opacity = (ie * (front ? 1 : 0.32) * (1 - sc * 0.8) * (1 - st.reprise)).toFixed(3);
        el.style.zIndex = front ? 2 : 0;
      });
    },
    frag: `
float aspect; vec2 lpos;
vec3 c1, c2; float rad, kk;
float smin(float a, float b, float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float map(vec3 p){
  float w = .016*sin(p.x*4.1+uTime*1.1)*sin(p.y*3.7-uTime*.9)*sin(p.z*4.3+uTime*.7);
  float a = length(p-c1)-rad, b = length(p-c2)-rad;
  return smin(a, b, kk) + w;
}
vec3 nrm(vec3 p){ const vec2 e=vec2(1,-1)*.0012; return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx)); }
float sdBox2(vec2 p, vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
vec3 env(vec3 d){
  vec3 c = mix(uC0*.25, uC1*.55, S(-.4, .8, d.y));
  c += vec3(1.,.96,.88) * S(.22, 0., sdBox2(d.xy - vec2(-.35,.62), vec2(.42,.07))) * 3.2;
  c += vec3(1.,.9,.7) * S(.3, 0., sdBox2(d.xy - vec2(.78,.05), vec2(.05,.5))) * 1.6;
  c += vec3(.9,.92,1.) * S(.35, 0., sdBox2(d.xy - vec2(-.8,-.2), vec2(.04,.35))) * .7;
  c += vec3(.42,.3,.12) * .35 * S(.0, -.7, d.y);
  float sw = fract(uTime*.045)*3.4-1.7; c += vec3(1.,.95,.85) * exp(-sq((d.x+d.y*.3-sw)*6.)) * .9 * S(.3,-.3,d.z);
  return c;
}
float sphHit(vec3 ro, vec3 rd, vec3 c, float r){ vec3 oc=ro-c; float b=dot(oc,rd), q=dot(oc,oc)-r*r, h=b*b-q; return h<0.?-1.:-b-sqrt(h); }
vec3 backdrop(vec2 p){
  vec3 c = mix(uC0*.8, uC1*.7, S(-.8, 1.1, p.y + .25));
  c += uC2 * .09 * exp(-1.8*length((p - lpos)*vec2(.7,1.)));
  float pin = abs(fract((p.x + uMouse.x*.01)*42.) - .5);
  c += uC3 * S(.045, .0, pin) * .022 * S(.7, -.4, p.y);
  return c;
}
void main(){
  vec2 fc = gl_FragCoord.xy; vec2 p = (fc - .5*uRes) / uRes.y; aspect = uRes.x/uRes.y;
  bool narrow = aspect < 1.05;
  lpos = narrow ? vec2(0., .2) : vec2(aspect*.22, 0.);
  if (uPage > .5) lpos = narrow ? vec2(aspect*.15, .18) : vec2(aspect*.3, 0.);
  float camZ = narrow ? max(6.2, 5.4/aspect) : 5.; if (uPage > .5) camZ += 1.8;
  float ie = 1. - pow(1. - uIntro, 3.);
  float sc = uScroll * (1. - uReprise);
  float merge = clamp(sc*1.25 + uReprise*.35, 0., 1.);
  float ang = uTime*.32 + uMouse.x*.6;
  float orb = mix(1.02, .12, merge) * mix(1.6, 1., ie);
  c1 = vec3(cos(ang)*orb, sin(ang)*orb*.42 + uMouse.y*.1, sin(ang)*orb*.6);
  c2 = -c1;
  rad = mix(.56, .78, merge) * S(0., .7, ie);
  kk = mix(.45, 1.1, merge);
  vec2 sp = p - lpos;
  float dimK = (narrow || uPage > .5) ? 1. : mix(.38, 1., S(uP1 - .02, uP1 + .2, p.x));   /* gold sits in shadow behind the words */
  vec3 ro = vec3(0., 0., camZ), rd = normalize(vec3(sp, -1.55));
  vec3 bgc = backdrop(p), col = bgc;
  float b = sphHit(ro, rd, vec3(0.), 2.3);
  float minD = 9.;
  if (b > 0. || length(ro) < 2.3) {
    float t = max(b, 0.); bool hit = false;
    for (int i=0; i<96; i++) { float d = map(ro+rd*t); minD = min(minD, d); if (d < .0012) { hit = true; break; } t += d*.85; if (t > camZ + 2.5) break; }
    if (hit) {
      vec3 pos = ro+rd*t, n = nrm(pos), r = reflect(rd, n);
      float cosi = clamp(dot(-rd,n),0.,1.);
      vec3 F0 = vec3(1., .76, .33);
      vec3 F = F0 + (1.-F0)*pow(1.-cosi, 5.);
      vec3 e = env(r);
      vec3 oc = (length(pos-c1) < length(pos-c2)) ? c2 : c1;
      float hb = sphHit(pos + n*.01, r, oc, rad);
      if (hb > 0.) e = mix(e, uC4*.55 + uC2*.15, .85);
      vec3 sh = e * F;
      sh += uC2 * .05 * max(dot(n, normalize(vec3(.3,.8,.5))), 0.);
      sh += vec3(1.,.95,.85) * pow(max(dot(r, normalize(vec3(-.35,.75,.55))),0.), 120.) * 2.;
      col = mix(bgc, sh*dimK, S(0., .5, ie));
    } else {
      col += uC2 * exp(-max(minD,0.)*6.) * .12 * ie * dimK;
    }
  }
  float ring = abs(length((p - lpos)*vec2(1., 3.2)) - .62*(1.-sc*.3));
  col += uC2 * S(.006, 0., ring) * .18 * ie * (1. - merge*.6);
  col *= mix(1., .75, uPage);
  col *= mix(.5, 1., S(1.4, .25, length(p*vec2(.8,1.))));
  col = aces(col*1.12);
  outColor = vec4(grain(col, fc, .02), 1.);
}`,
  });
})();
