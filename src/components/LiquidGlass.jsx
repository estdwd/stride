import { useEffect, useRef } from 'react';
/* Nadia's approved liquid glass, ported from
   liquid-glass-refraction-preview.html — same shader and params:
   strength 30, frost 3, bezel min(halfH,26), bend pow(1-t,2.2),
   chromatic fringing 1.07/0.93, specular rim, pill tint .28 dark,
   lens tint .16 white (+.1 pressed), lens strength x(1+.5 press),
   pill strength x.55, soft shadow. Dock only, draw-on-demand.
   Canvas cannot sample the DOM, so the scene texture is Stride's
   flat card colours shifted by scroll (matched by eye, as in
   the preview where the scene was painted). No WebGL -> frosted CSS. */
const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `
precision highp float;
uniform sampler2D uTex; uniform vec2 uRes; uniform float uDpr;
uniform vec4 uPill; uniform vec4 uLens; uniform vec4 uPlus;
uniform float uStrength; uniform float uFrost; uniform float uPress;
float sdRound(vec2 p, vec2 c, vec2 b, float r){
  vec2 q=abs(p-c)-(b-r); return length(max(q,0.))+min(max(q.x,q.y),0.)-r;
}
vec2 gradRound(vec2 p, vec2 c, vec2 b, float r){
  float e=1.2;
  return normalize(vec2(
    sdRound(p+vec2(e,0.),c,b,r)-sdRound(p-vec2(e,0.),c,b,r),
    sdRound(p+vec2(0.,e),c,b,r)-sdRound(p-vec2(0.,e),c,b,r))+1e-5);
}
vec3 sampleScene(vec2 p){ return texture2D(uTex,vec2(p.x/uRes.x,p.y/uRes.y)).rgb; }
vec3 glass(vec2 p, vec4 rect, float radius, float strength, float frost, vec3 tint, float tintAmt){
  float d=sdRound(p,rect.xy,rect.zw,radius);
  if(d>0.) return sampleScene(p);
  vec2 n=gradRound(p,rect.xy,rect.zw,radius);
  float bezel=min(rect.w,26.);
  float t=clamp(-d/bezel,0.,1.);
  float bend=pow(1.-t,2.2)*strength;
  vec2 off=-n*bend;
  vec3 col;
  col.r=sampleScene(p+off*1.07).r;
  col.g=sampleScene(p+off).g;
  col.b=sampleScene(p+off*0.93).b;
  if(frost>0.1){
    vec3 f=vec3(0.);
    f+=sampleScene(p+off+vec2(frost,0.)); f+=sampleScene(p+off-vec2(frost,0.));
    f+=sampleScene(p+off+vec2(0.,frost)); f+=sampleScene(p+off-vec2(0.,frost));
    col=mix(col,f*.25,.55);
  }
  col=mix(col,tint,tintAmt);
  float rim=smoothstep(2.2,0.,abs(d));
  float topLight=clamp(dot(n,normalize(vec2(-.35,-1.))),0.,1.);
  col+=rim*(.18+.5*topLight);
  col+=pow(1.-t,3.)*.10;
  return col;
}
void main(){
  vec2 p=vec2(gl_FragCoord.x, uRes.y*uDpr-gl_FragCoord.y)/uDpr;
  vec3 col=sampleScene(p);
  float dPill=sdRound(p,uPill.xy,uPill.zw,uPill.w);
  if(dPill<=0.) col=glass(p,uPill,uPill.w,uStrength*.55,uFrost,vec3(.10,.10,.12),.28);
  float dLens=sdRound(p,uLens.xy,uLens.zw,uLens.w);
  if(dLens<=0.) col=glass(p,uLens,uLens.w,uStrength*(1.+.5*uPress),uFrost*.5,vec3(1.),.16+.1*uPress);
  float dPlus=sdRound(p,uPlus.xy,uPlus.zw,uPlus.w);
  if(dPlus<=0.) col=glass(p,uPlus,uPlus.w,uStrength*.8,uFrost*.5,vec3(.94,.42,.24),.55);
  float sh=smoothstep(26.,0.,dPill)*step(0.,dPill);
  col*=1.-sh*.28;
  // dock-sized canvas: transparent outside pill/plus (preview was fullscreen)
  float alpha=max(1.-smoothstep(-1.,1.,dPill),1.-smoothstep(-1.,1.,dPlus));
  gl_FragColor=vec4(col*alpha,alpha);
}`;
const isGlass = () => document.documentElement.dataset.ui === 'glass' && !document.documentElement.classList.contains('lite');

export default function LiquidGlass({ stateRef, wakeRef }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current, dock = canvas.closest('.dock');
    let gl = null, prog = null, tex = null, dead = false, raf = 0, scale = 1, slow = 0, lastDraw = 0, sceneKey = '';
    const scene = document.createElement('canvas');
    function paintScene(w, h) {
      scene.width = Math.max(2, w); scene.height = Math.max(2, h);
      const g = scene.getContext('2d'), light = document.documentElement.dataset.theme === 'light';
      g.fillStyle = light ? '#f4f1ea' : '#0c0c0e'; g.fillRect(0, 0, w, h);
      const sy = (document.querySelector('.scroll')?.scrollTop || 0) % 400;
      const blob = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
      blob(w * .1, h * .2 - sy * .1, w * .7, 'rgba(255,122,20,.55)');
      blob(w * .95, h * .5, w * .6, 'rgba(143,47,240,.45)');
      blob(w * .2, h * 1.1, w * .6, 'rgba(194,41,10,.5)');
      blob(w * .9, h * 1.2 - sy * .05, w * .5, 'rgba(255,176,77,.4)');
      const cols = ['#F26B3A', '#F5C542', '#7ED957', '#6FA8DC', '#F2E3B3'];
      cols.forEach((c, i) => { g.fillStyle = c; g.globalAlpha = .3; g.beginPath(); g.roundRect(((i * 97 + sy) % (w + 120)) - 60, h * .15 + (i % 2) * h * .45, 110, h * .5, 28); g.fill(); });
      g.globalAlpha = 1;
    }
    function init() {
      gl = canvas.getContext('webgl', { antialias: false, alpha: true });
      if (!gl) return false;
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
      prog = gl.createProgram();
      const v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS);
      if (!v || !f) return false;
      gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
      gl.useProgram(prog);
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return true;
    }
    const U = n => gl.getUniformLocation(prog, n);
    function draw() {
      raf = 0;
      if (dead || !isGlass()) { dock.classList.remove('dock-lg'); return; }
      if (!gl && !init()) { dead = true; dock.classList.remove('dock-lg'); return; }
      const t0 = performance.now();
      const dr = dock.getBoundingClientRect(), pill = dock.querySelector('.dock-pill').getBoundingClientRect(),
        plus = dock.querySelector('.dock-plus').getBoundingClientRect(), lane = dock.querySelector('.dock-lane').getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio || 1, 1.25) * scale, W = dr.width, H = dr.height;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = W * dpr; canvas.height = H * dpr; }
      gl.viewport(0, 0, canvas.width, canvas.height);
      // Repaint + re-upload the scene only when size/theme/scroll bucket changes;
      // lens-only frames (the common case) reuse the texture. Big lag saving.
      const key = Math.round(W) + 'x' + Math.round(H) + document.documentElement.dataset.theme + Math.floor(((document.querySelector('.scroll')?.scrollTop || 0) % 400) / 48);
      if (key !== sceneKey) {
        sceneKey = key;
        paintScene(Math.round(W), Math.round(H));
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scene);
      } else gl.bindTexture(gl.TEXTURE_2D, tex);
      const s = stateRef.current, press = Math.max(0, s.press);
      gl.uniform2f(U('uRes'), W, H); gl.uniform1f(U('uDpr'), dpr);
      gl.uniform4f(U('uPill'), pill.left - dr.left + pill.width / 2, pill.top - dr.top + pill.height / 2, pill.width / 2, pill.height / 2);
      gl.uniform4f(U('uLens'), lane.left - dr.left + s.x + s.w / 2, lane.top - dr.top + lane.height / 2, s.w / 2, (lane.height / 2 - 0) * (1 + .08 * press));
      gl.uniform4f(U('uPlus'), plus.left - dr.left + plus.width / 2, plus.top - dr.top + plus.height / 2, plus.width / 2, plus.height / 2);
      gl.uniform1f(U('uStrength'), 30); gl.uniform1f(U('uFrost'), 3); gl.uniform1f(U('uPress'), press);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      dock.classList.add('dock-lg');
      const dt = performance.now() - t0;
      if (dt > 26 && scale > .5) { if (++slow > 5) { scale *= .75; slow = 0; } } else slow = Math.max(0, slow - .2);
      lastDraw = t0;
    }
    const wake = () => { if (!raf) raf = requestAnimationFrame(draw); };
    wakeRef.current = wake;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; dock.classList.remove('dock-lg'); });
    const scroller = document.querySelector('.scroll');
    scroller && scroller.addEventListener('scroll', wake, { passive: true });
    const ro = new ResizeObserver(wake); ro.observe(dock);
    const mo = new MutationObserver(wake); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-ui', 'data-theme', 'class'] });
    wake();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); scroller && scroller.removeEventListener('scroll', wake); dock.classList.remove('dock-lg'); wakeRef.current = null; };
  }, []);
  return <canvas ref={canvasRef} className="dock-glass" aria-hidden="true" />;
}
