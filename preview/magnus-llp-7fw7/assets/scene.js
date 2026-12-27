/* Magnus LLP · "Glass Ledger": a living ledger. The glass mark is switched off: Magnus has no published logo. */
(() => {
  const digitsAtlas = () => {
    const c = document.createElement('canvas'); c.width = 640; c.height = 96;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '600 76px "Cormorant Garamond", Georgia, serif';
    for (let i = 0; i < 10; i++) x.fillText(String(i), i * 64 + 32, 52);
    return c;
  };
  Stage.register('magnus', {
    colors: ['#00002c', '#003f82', '#1f3f97', '#f5f1e6', '#7d8085'],
    scale: 0.85, mobileScale: 0.75, still: 7.5, introDur: 2.6,
    setup(st, prog) {
      const gl = st.gl, tex = gl.createTexture();
      const upload = () => {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, digitsAtlas());
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (Stage.api) Stage.api.redraw();
      };
      upload(); if (document.fonts) document.fonts.ready.then(upload);
      st.digits = tex;
    },
    bind(st, prog) { const gl = st.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, st.digits); gl.uniform1i(prog.u.uDigits, 0); },
    frag: `
uniform sampler2D uDigits;
const float DEP = .2, RAD = .035;
float aspect; vec2 logoPos; float px;
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
float sdQuad(vec2 p, vec2 v0, vec2 v1, vec2 v2, vec2 v3){
  vec2 v[4]; v[0]=v0; v[1]=v1; v[2]=v2; v[3]=v3;
  float d = dot(p-v[0],p-v[0]); float s = 1.;
  for(int i=0,j=3;i<4;j=i,i++){
    vec2 e=v[j]-v[i], w=p-v[i]; vec2 b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.); d=min(d,dot(b,b));
    bvec3 c=bvec3(p.y>=v[i].y, p.y<v[j].y, e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s*=-1.;
  }
  return s*sqrt(d);
}
float sdTri(vec2 p, vec2 a, vec2 b, vec2 c){
  vec2 v[3]; v[0]=a; v[1]=b; v[2]=c;
  float d = dot(p-v[0],p-v[0]); float s = 1.;
  for(int i=0,j=2;i<3;j=i,i++){
    vec2 e=v[j]-v[i], w=p-v[i]; vec2 bb=w-e*clamp(dot(w,e)/dot(e,e),0.,1.); d=min(d,dot(bb,bb));
    bvec3 cc=bvec3(p.y>=v[i].y, p.y<v[j].y, e.x*w.y>e.y*w.x); if(all(cc)||all(not(cc))) s*=-1.;
  }
  return s*sqrt(d);
}
float sdBox2(vec2 p, vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
float extrude(float d2, float z, float h, float r){ vec2 w=vec2(d2, abs(z)-h); return min(max(w.x,w.y),0.)+length(max(w,0.)) - r; }
vec2 map(vec3 p){
  vec2 q = p.xy;
  float L = sdQuad(q, vec2(-.54,.65), vec2(-.42,.65), vec2(-.42,-.67), vec2(-.84,-.67));
  float R = sdQuad(q, vec2(.42,.65), vec2(.54,.65), vec2(.84,-.67), vec2(.42,-.67));
  float T = sdTri(q, vec2(-.18,.65), vec2(.18,.65), vec2(0.,-.51));
  float F = max(sdBox2(q, vec2(1.,.85)), -sdBox2(q, vec2(.925,.775)));
  vec2 res = vec2(extrude(L, p.z, DEP, RAD), 1.);
  float r = extrude(R, p.z, DEP, RAD); if (r < res.x) res = vec2(r, 1.);
  float t = extrude(T, p.z, DEP*.85, RAD); if (t < res.x) res = vec2(t, 2.);
  float f = extrude(F, p.z, DEP*.55, RAD*.6); if (f < res.x) res = vec2(f, 3.);
  return res;
}
vec3 nrm(vec3 p){ const vec2 k=vec2(1,-1)*.0009; return normalize(k.xyy*map(p+k.xyy).x+k.yyx*map(p+k.yyx).x+k.yxy*map(p+k.yxy).x+k.xxx*map(p+k.xxx).x); }
float digit(vec2 uv, float d){ if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) return 0.; return texture(uDigits, vec2((d+uv.x*.84+.08)/10., uv.y)).a; }
vec3 ledger(vec2 p, float intro){
  vec2 q = p + vec2(uMouse.x*.012, uTime*.011 + uScroll*.12);
  vec3 c = mix(uC0*.55, uC1*.32, S(-.9, 1.1, p.y*.8 - p.x*.3));
  c += uC2 * .34 * exp(-2.2*length((p - logoPos)*vec2(.75,1.)));
  float rowH = .052, colW = .036;
  float reveal = S(0., .25, intro*1.4*aspect - (p.x + aspect*.5));
  float ly = abs(fract(q.y/rowH + .5) - .5) * rowH;
  float lines = S(px*1.3, 0., ly) * (.06 + .05*step(.8, fract(floor(q.y/rowH)/5.)));
  float cx = q.x / (colW*7.);
  float cl = abs(fract(cx + .5) - .5) * colW * 7.;
  float vr = S(px*1.2, 0., cl) * .07 + S(px*1.2, 0., abs(cl - .006)) * .05;
  vec2 cell = floor(vec2(q.x/colW, q.y/rowH));
  float group = floor(cell.x/7.); float slot = mod(cell.x, 7.);
  float rowSeed = h21(vec2(group, cell.y));
  float len = 2. + floor(h21(vec2(group*3.1, cell.y*1.7))*5.);
  float on = step(6.-len, slot) * step(.42, rowSeed) * step(slot, 5.5) * step(.35, h21(vec2(group, 7.)));
  float tick = floor(uTime*.55 + h21(cell)*9.);
  float dg = floor(h21(cell + tick*.17)*10.);
  vec2 luv = vec2(fract(q.x/colW), fract(q.y/rowH)); luv = (luv - vec2(.18,.12)) / vec2(.64,.76);
  float dig = digit(luv, dg) * on;
  float near = exp(-1.6*length((p - logoPos)*vec2(.7,1.)));
  vec3 ink = mix(uC3, vec3(.72,.8,1.), .3);
  float fadeL = S(-aspect*.5, aspect*.1, p.x) * .7 + .3;
  c += ink * (lines*.75 + vr*.8) * reveal * (.55 + .9*near);
  c += ink * dig * (.035 + .3*near*near) * fadeL * reveal * S(0., .5, intro);
  return c;
}
vec3 env(vec3 d){
  vec3 c = mix(uC0*.7, uC1*1.2, S(-.6, .9, d.y));
  float sb1 = S(.16, .0, sdBox2(d.xy - vec2(-.5,.55), vec2(.32,.06)));
  float sb2 = S(.25, .0, sdBox2(d.xy - vec2(.62,-.15), vec2(.05,.45)));
  c += vec3(1.,.985,.95) * sb1 * 2.4 + vec3(.75,.85,1.) * sb2 * 1.2;
  float sw = fract(uTime*.055) * 3.6 - 1.8;
  c += vec3(.95,.97,1.) * exp(-sq((d.x*.9 + d.y*.45 - sw)*5.5)) * 1.5 * S(.2, -.4, d.z);
  return c;
}
bool boxHit(vec3 ro, vec3 rd, vec3 b, out float t0, out float t1){
  vec3 m=1./rd, n=m*ro, k=abs(m)*b; vec3 a=-n-k, c=-n+k; t0=max(max(a.x,a.y),a.z); t1=min(min(c.x,c.y),c.z); return t0<t1 && t1>0.;
}
void main(){
  vec2 fc = gl_FragCoord.xy; px = 1.5/uRes.y;
  vec2 p = (fc - .5*uRes) / uRes.y; aspect = uRes.x/uRes.y;
  float intro = uIntro; float ie = 1. - pow(1. - intro, 3.);
  float sc = uScroll * (1. - uReprise);
  bool narrow = aspect < 1.05;
  logoPos = narrow ? vec2(0., .22) : vec2(aspect*.23, .02);
  if (uPage > .5) logoPos = narrow ? vec2(aspect*.12, .16) : vec2(aspect*.3, .0);
  float camZ = narrow ? max(5.2, 4.6/aspect) : 4.4; if (uPage > .5) camZ += 1.6;
  vec2 sp = p - logoPos;
  vec3 ro = vec3(0., 0., camZ), rd = normalize(vec3(sp, -1.55));
  float ry = -.42 + .34*sin(uTime*.19) + uMouse.x*.45;
  float rx = .06*sin(uTime*.23) - uMouse.y*.22 + sc*.85;
  mat3 RY = mat3(cos(ry),0.,-sin(ry), 0.,1.,0., sin(ry),0.,cos(ry));
  mat3 RX = mat3(1.,0.,0., 0.,cos(rx),sin(rx), 0.,-sin(rx),cos(rx));
  mat3 R = RX * RY;
  vec3 off3 = vec3(0., (1. - ie)*-.55 - sc*.35, 0.);
  ro = R * (ro - off3); rd = R * rd;
  vec3 bgc = ledger(p, intro);
  vec3 col = bgc; bool hit = false;
  float t0, t1;
  if (false && boxHit(ro, rd, vec3(1.7, 1.5, .9), t0, t1)) {
    float t = max(t0, 0.); vec2 h = vec2(1.); hit = false; float minD = 9.;
    for (int i=0; i<110; i++) { h = map(ro + rd*t); minD = min(minD, h.x); if (h.x < .0011) { hit = true; break; } t += h.x*.92; if (t > t1) break; }
    if (hit) {
      vec3 pos = ro + rd*t, n = nrm(pos);
      mat3 Ri = transpose(R);
      vec3 nv = Ri * n;
      float cosi = clamp(dot(-rd, n), 0., 1.);
      float fr = .04 + .96*pow(1. - cosi, 5.);
      vec3 tint = h.y < 1.5 ? mix(uC2*1.5, vec3(.55,.7,1.), .3) : (h.y < 2.5 ? mix(uC4, vec3(.9), .35) : vec3(.62,.72,.92));
      float edge = 1. - cosi;
      vec3 rc;
      for (int ch=0; ch<3; ch++) {
        float ior = 1.42 + float(ch)*.045;
        vec3 r = refract(rd, n, 1./ior);
        vec2 o = (Ri * (r - rd)).xy * (.42 + float(ch)*.06 + edge*.25) + nv.xy*.05;
        rc[ch] = ledger(p + o, intro)[ch];
      }
      float thick = mix(.35, 1., S(.95, .2, cosi));
      vec3 absorb = exp(-(1. - clamp(tint, 0., 1.)) * 1.3 * thick);
      vec3 glass = rc * absorb * 1.5 + tint * (.1 + .28*thick) + vec3(.9,.95,1.) * pow(edge, 2.6) * .75;
      vec3 rdir = Ri * reflect(rd, n);
      vec3 rf = env(rdir);
      vec3 sh = mix(glass, rf, clamp(fr*1.15, 0., 1.));
      vec3 L = normalize(vec3(-.45, .75, .55));
      sh += mix(vec3(1.), uC3, .6) * pow(max(dot(rdir, L), 0.), 90.) * 1.7;
      sh += vec3(.7,.82,1.) * pow(max(dot(rdir, normalize(vec3(.7,-.2,.6))), 0.), 30.) * .35;
      sh += uC3 * S(.5, 1., edge) * .22;
      float a = S(0., .55, ie);
      col = mix(bgc, sh, a);
    }
    float halo = exp(-max(minD, 0.) * 7.) * .26 * S(0., .6, ie);
    if (!hit) col += mix(uC2*1.8, vec3(.7,.82,1.), .35) * halo;
  }
  col *= mix(1., .72, uPage);
  float vig = S(1.35, .2, length(p*vec2(.85, 1.)));
  col *= mix(.55, 1., vig);
  col = aces(col*1.08);
  outColor = vec4(grain(col, fc, .018), 1.);
}`,
  });
})();
