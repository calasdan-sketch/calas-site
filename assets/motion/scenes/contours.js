/* Calas motion · scene "contours": a slow topographic map of the night, drawn in thin sky-blue lines
   with one gold index line. The calm brand scene for pricing, the tools list, about and sign-in pages. */
if (window.CalasStage) CalasStage.register('contours', {
  scale: 0.8, mobileScale: 0.85, introDur: 2.6,
  frag: `
float field(vec2 q){
  vec2 w = vec2(fbm3(q*.8 + vec2(0., uTime*.035)), fbm3(q*.8 + vec2(4.1, 2.7) - uTime*.03));
  vec2 r = q*.62 + w*1.35 + vec2(uTime*.012, 0.);
  return .62*fbm3(r) + .38*vnoise(r*.45 + 3.7);
}
void main(){
  vec2 fc = gl_FragCoord.xy, uv = fc/uRes;
  float asp = uRes.x/uRes.y;
  vec2 p = (fc - .5*uRes)/uRes.y;
  vec2 q = p*1.9 + vec2(0., uScroll*.55);
  vec2 mq = vec2(uMouse.x*.5*asp, uMouse.y*.5)*1.9;
  float h = field(q) + .05*exp(-dot(q-mq, q-mq)*2.6);

  vec3 col = night(uv);
  /* soft relief, lit from the upper right */
  vec3 n = normalize(vec3(-dFdx(h), -dFdy(h), 2.2/uRes.y));
  col *= .9 + .2*clamp(dot(n, normalize(vec3(.55,.65,.5))), 0., 1.);
  col += BLUE*.07*S(.42, .78, h);

  float x = h*34.;
  float fw = fwidth(x);
  float d = min(fract(x), 1.-fract(x));
  float line = (1. - S(0., 1.3*fw, d)) * S(.55, .18, fw);
  float idx = floor(x + .5);
  float major = 1. - step(.5, mod(idx, 5.));
  float gold = 1. - step(.5, abs(idx - 17.));
  float reveal = clamp(uIntro*1.7 - (1. - uv.x)*.7, 0., 1.);
  float k = copyDim(uv, .3) * reveal * line;
  col += SKY * k * (.12 + .2*major) * (1. - gold);
  col += GOLD * k * .5 * gold;
  outColor = vec4(finish(col, uv, fc), 1.);
}`,
});
