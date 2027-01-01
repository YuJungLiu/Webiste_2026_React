// Full-screen ink wash. One shader drives the gray ambient background and every
// transition; color only ever appears while a bloom is spreading or drying.

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime;
uniform float uDensity; uniform vec2 uShift;
uniform vec2 uPos; uniform float uR; uniform float uA; uniform vec3 uCol; uniform float uLight;

float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);
  for(int i=0;i<5;i++){v+=a*noise(p);p=m*p;a*=.5;}return v;}

void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  float asp=uRes.x/uRes.y;
  vec2 p=vec2(uv.x*asp,uv.y)*1.5+uShift;
  float t=uTime*.022;

  vec3 paper=mix(vec3(.937,.925,.902),vec3(.988),smoothstep(.0,.75,uv.y));

  vec2 q=vec2(fbm(p+vec2(t,0.)),fbm(p+vec2(5.2,1.3-t)));
  vec2 r=vec2(fbm(p+2.6*q+vec2(1.7,9.2)+t),fbm(p+2.6*q+vec2(8.3,2.8)));
  float n=fbm(p+2.4*r);

  // Keep the middle quiet so text stays readable.
  vec2 c=(uv-.5)*vec2(1.25,1.1);
  float frame=smoothstep(.12,.72,length(c));
  float body=smoothstep(.44,.82,n+frame*.24+uDensity*.12);
  float rim=smoothstep(.05,.0,abs(n+frame*.24-.56))*.35;
  float d=clamp((body*.62+rim*body)*(.28+frame*.8),0.,1.);
  vec3 col=mix(paper,vec3(.34,.335,.34),d*.5);

  if(uA>.001){
    vec2 a=vec2(uv.x*asp,uv.y),b=vec2(uPos.x*asp,uPos.y);
    float dist=length(a-b);
    float w=(fbm(a*3.2+q*1.4)-.5)*.75+(fbm(a*11.)-.5)*.16;
    float e=uR-dist+w*smoothstep(0.,.35,uR);
    float cover=smoothstep(0.,.16,e);
    float wet=smoothstep(.12,.0,abs(e-.07));
    vec3 pig=mix(uCol,uCol*.74,(r.x*.55+wet*.45)*(1.-uLight));
    pig=mix(pig,vec3(1.),(1.-uLight)*.16*n);
    float core=exp(-dist*2.2)*uLight;
    pig=mix(pig,vec3(1.,.995,.97),core*.9+uLight*.25*n);
    // Dissolve unevenly, the way a wash dries.
    float dry=smoothstep(0.,1.,clamp(uA*1.7-n*.7,0.,1.));
    col=mix(col,pig,cover*dry);
  }
  gl_FragColor=vec4(col+(hash(gl_FragCoord.xy)-.5)*.012,1.);
}`;

const ease = (x) => 1 - Math.pow(1 - x, 1.7);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
export const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

export function createInk(canvas) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
  const s = {
    density: 0, densityGoal: 0, shift: [0, 0], shiftGoal: [0, 0],
    pos: [0.5, 0.5], r: 0, a: 0, col: [1, 1, 1], light: 0, grow: null, fade: null,
  };

  const api = {
    calm,
    setDensity(v) { s.densityGoal = v; },
    setScene(i) { s.shiftGoal = [i * 0.55, i * 0.31]; },
    // Spread from a screen point until the page is covered.
    async bloom(x, y, hex, light = false) {
      s.pos = [x / innerWidth, 1 - y / innerHeight];
      s.col = hexToRgb(hex); s.light = light ? 1 : 0; s.a = 1; s.r = 0; s.fade = null;
      const ms = calm ? 300 : 1900;
      const far = Math.hypot(innerWidth / innerHeight, 1) + 0.7;
      s.grow = { t0: performance.now(), ms, far };
      await wait(ms);
    },
    dissolve() { s.fade = { t0: performance.now(), ms: calm ? 300 : 2200 }; },
  };

  if (!gl) {
    canvas.style.background = 'linear-gradient(0deg,#EFECE6,#FCFCFC)';
    return api;
  }

  const shader = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
    return sh;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(
    ['uRes', 'uTime', 'uDensity', 'uShift', 'uPos', 'uR', 'uA', 'uCol', 'uLight']
      .map((name) => [name, gl.getUniformLocation(prog, name)]));

  // The wash is soft, so a small buffer looks the same and keeps phones cool.
  const resize = () => {
    const k = Math.min(1, 720 / Math.max(innerWidth, innerHeight));
    canvas.width = Math.round(innerWidth * k); canvas.height = Math.round(innerHeight * k);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  addEventListener('resize', resize); resize();

  let last = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (now - last < 30) return;
    const k = 1 - Math.exp(-(Math.min(now - last, 100)) / 420);
    last = now;
    const lerp = (a, b) => a + (b - a) * k;
    s.density = lerp(s.density, s.densityGoal);
    s.shift = s.shift.map((v, i) => lerp(v, s.shiftGoal[i]));
    if (s.grow) s.r = ease(Math.min(1, (now - s.grow.t0) / s.grow.ms)) * s.grow.far;
    if (s.fade) {
      s.a = Math.max(0, 1 - (now - s.fade.t0) / s.fade.ms);
      if (s.a === 0) { s.fade = null; s.grow = null; s.r = 0; }
    }
    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    gl.uniform1f(u.uTime, calm ? 0 : now / 1000);
    gl.uniform1f(u.uDensity, s.density); gl.uniform2fv(u.uShift, s.shift);
    gl.uniform2fv(u.uPos, s.pos); gl.uniform1f(u.uR, s.r); gl.uniform1f(u.uA, s.a);
    gl.uniform3fv(u.uCol, s.col); gl.uniform1f(u.uLight, s.light);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  requestAnimationFrame(frame);
  return api;
}
