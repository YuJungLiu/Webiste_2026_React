// Full-screen wash. One shader paints the paper, mist and light behind every page, in the
// colors of the keepsake card, and the transitions. The chosen color only appears while a bloom spreads or dries.

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime;
uniform float uDensity; uniform vec2 uShift; uniform float uWarm;
uniform vec2 uPos; uniform float uR; uniform float uA; uniform vec3 uCol; uniform float uLight;

float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);
  for(int i=0;i<5;i++){v+=a*noise(p);p=m*p;a*=.5;}return v;}

void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  float asp=uRes.x/uRes.y;
  vec2 a=vec2(uv.x*asp,uv.y);
  float t=uTime*.016;

  // The same paper as the keepsake card: cream that warms toward the ground.
  vec3 col=mix(vec3(.952,.914,.852),vec3(.984,.968,.936),smoothstep(0.,.7,uv.y));

  // Slow, wide mist. One gentle warp only, so it never breaks into veins.
  vec2 p=a*.95+uShift*.5;
  vec2 q=vec2(noise(p*1.4+vec2(t,0.)),noise(p*1.4+vec2(5.2,1.3-t)));
  float n=fbm(p+q*.9);
  col=mix(col,vec3(.875,.872,.855),smoothstep(.42,.8,n)*(.34+uDensity*.3));

  // Morning light from the upper right.
  vec2 sun=vec2(asp*.94,1.22);
  vec2 ray=a-sun;
  float ang=atan(ray.x,-ray.y);
  float beam=smoothstep(.35,.85,noise(vec2(ang*7.+3.,t*2.)))*smoothstep(1.7,.25,length(ray));
  col=mix(col,vec3(1.,.979,.945),clamp(beam*.6+exp(-length(ray)*1.9)*.7,0.,1.));

  // Firelight somewhere ahead. It grows as the story goes deeper.
  vec2 g=(uv-vec2(.5,-.08))*vec2(min(asp,1.4)*.8,1.25);
  col=mix(col,vec3(1.,.846,.655),exp(-dot(g,g)*5.5)*uWarm);

  if(uA>.001){
    vec2 b=vec2(uPos.x*asp,uPos.y);
    float dist=length(a-b);
    float w=(fbm(a*3.2+q*1.4)-.5)*.75+(fbm(a*11.)-.5)*.16;
    float e=uR-dist+w*smoothstep(0.,.35,uR);
    // Fog gathers: loose wisps run ahead of a wide, soft front.
    float fog=fbm(a*2.3+q*1.5-(a-b)*(1.-uA)*.9+vec2(0.,-uTime*.04));
    float cover=clamp(smoothstep(0.,.5,e)+smoothstep(-.3,.25,e)*smoothstep(.42,.72,fog)*.55,0.,1.);
    float wet=smoothstep(.3,.0,abs(e-.2));
    vec3 pig=mix(uCol,uCol*.74,(q.x*.4+wet*.18)*(1.-uLight));
    pig=mix(pig,vec3(1.),(1.-uLight)*.16*n);
    float core=exp(-dist*2.2)*uLight;
    pig=mix(pig,vec3(1.,.995,.97),core*.9+uLight*.25*n);
    // And scatters: thin patches open first while the rest drifts outward.
    float thin=smoothstep(0.,.55,uA*1.5-fog);
    col=mix(col,pig,cover*thin);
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
    density: 0, densityGoal: 0, warm: 0.2, warmGoal: 0.2, shift: [0, 0], shiftGoal: [0, 0],
    pos: [0.5, 0.5], r: 0, a: 0, col: [1, 1, 1], light: 0, grow: null, fade: null,
  };

  const api = {
    calm,
    setDensity(v) { s.densityGoal = v; },
    setScene(i) { s.shiftGoal = [i * 0.55, i * 0.31]; s.warmGoal = 0.2 + i * 0.075; },
    // Spread from a screen point until the page is covered.
    async bloom(x, y, hex, light = false) {
      s.pos = [x / innerWidth, 1 - y / innerHeight];
      s.col = hexToRgb(hex); s.light = light ? 1 : 0; s.a = 1; s.r = 0; s.fade = null;
      const ms = calm ? 300 : 1450;
      const far = Math.hypot(innerWidth / innerHeight, 1) + 1;
      s.grow = { t0: performance.now(), ms, far };
      await wait(ms);
    },
    dissolve() { s.fade = { t0: performance.now(), ms: calm ? 300 : 1150 }; },
  };

  if (!gl) {
    canvas.style.background = 'linear-gradient(0deg,#F5E4CC,#FBF7EF)';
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
    ['uRes', 'uTime', 'uDensity', 'uShift', 'uWarm', 'uPos', 'uR', 'uA', 'uCol', 'uLight']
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
    s.warm = lerp(s.warm, s.warmGoal);
    s.shift = s.shift.map((v, i) => lerp(v, s.shiftGoal[i]));
    if (s.grow) s.r = ease(Math.min(1, (now - s.grow.t0) / s.grow.ms)) * s.grow.far;
    if (s.fade) {
      s.a = Math.max(0, 1 - (now - s.fade.t0) / s.fade.ms);
      if (s.a === 0) { s.fade = null; s.grow = null; s.r = 0; }
    }
    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    gl.uniform1f(u.uTime, calm ? 0 : now / 1000);
    gl.uniform1f(u.uDensity, s.density); gl.uniform1f(u.uWarm, s.warm); gl.uniform2fv(u.uShift, s.shift);
    gl.uniform2fv(u.uPos, s.pos); gl.uniform1f(u.uR, s.r); gl.uniform1f(u.uA, s.a);
    gl.uniform3fv(u.uCol, s.col); gl.uniform1f(u.uLight, s.light);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  requestAnimationFrame(frame);
  return api;
}
