import { useEffect, useRef } from 'react';

/* Liquid Glass dock — adapted from Nadia's shader source (2026-12-28):
   ray-marched rounded-box lens, refract 1/1.5 in and out, SDF edges,
   rim highlights, blur less at the rim than the middle, draw only while
   something moves, lower resolution if frames get slow, no glass-on-glass.
   HONEST LIMIT: a WebGL canvas cannot sample the DOM behind it, so the
   "content" the lens bends is a procedural version of Stride's own
   gradient/card colours (offset by scroll), not the real page pixels.
   The bend, rim light and fresnel are real shader maths; the backdrop
   is matched by eye. Falls back to the frosted CSS dock if no WebGL2. */

const VERT = `#version 300 es
void main(){gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.0-1.0,0,1);}`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;            // canvas px
uniform vec4 uTrack;          // x,y,w,h (css px, y down)
uniform vec4 uLens;           // x,y,w,h
uniform vec3 uPlus;           // cx,cy,r
uniform float uDark,uScroll,uPress,uScale;
out vec4 col;

float sdBox(vec2 p,vec2 c,vec2 b,float r){vec2 q=abs(p-c)-b+r;return length(max(q,0.0))+min(max(q.x,q.y),0.0)-r;}
vec2 sdGrad(vec2 p,vec2 c,vec2 b,float r){vec2 e=vec2(0.6,0);return normalize(vec2(sdBox(p+e.xy,c,b,r)-sdBox(p-e.xy,c,b,r),sdBox(p+e.yx,c,b,r)-sdBox(p-e.yx,c,b,r))+1e-6);}

// Procedural backdrop: Stride card colours as soft blobs, shifted by scroll
// so the glass visibly bends something as the page moves under it.
vec3 backdrop(vec2 p){
  vec2 q=p+vec2(0.0,uScroll*0.35);
  vec3 base=mix(vec3(0.94,0.94,0.93),vec3(0.05,0.05,0.06),uDark);
  vec3 c=base;
  c=mix(c,vec3(0.95,0.42,0.23),0.55*exp(-length(q-vec2(60.0,40.0))/130.0));   // orange
  c=mix(c,vec3(0.44,0.66,0.86),0.50*exp(-length(q-vec2(230.0,90.0))/140.0));  // blue
  c=mix(c,vec3(0.49,0.85,0.34),0.45*exp(-length(q-vec2(340.0,20.0))/120.0));  // green
  c=mix(c,vec3(0.96,0.77,0.26),0.45*exp(-length(q-vec2(150.0,150.0))/150.0)); // yellow
  return c;
}
vec3 backdropBlur(vec2 p,float r){
  vec3 s=backdrop(p);
  for(int i=0;i<8;i++){float a=float(i)*2.399963;s+=backdrop(p+vec2(cos(a),sin(a))*r);}
  return s/9.0;
}

// One solid lens: height rises fast at the edge, flattens early (source rise()).
// March is analytic here: normal from the SDF slope + height profile, then
// refract in (1/1.5) and out (1.5) exactly like the source shader.
vec4 lens(vec2 p,vec2 c,vec2 b,float r,float thick,vec3 tint,float tintA){
  r=min(r,b.y); float d=sdBox(p,c,b,r);
  float aa=1.2/uScale;
  float inside=smoothstep(aa,-aa,d);
  if(inside<=0.0)return vec4(0.0);
  float depth=max(-d,0.0);
  float bevel=min(b.y,26.0);
  float x=1.0-clamp(depth/bevel,0.0,1.0);
  float h=thick*pow(1.0-x*x*x*x,0.25);
  float steep=min(thick/bevel*x*x*x*pow(max(1.0-x*x*x*x,1e-4),-0.75),7.0);
  vec3 n=normalize(vec3(sdGrad(p,c,b,r)*steep,1.0));
  vec3 rd=vec3(0.0,0.0,-1.0);
  vec3 r1=refract(rd,n,1.0/1.5);
  vec2 shift=r1.xy/max(-r1.z,0.25)*h;
  vec3 r2=refract(normalize(r1),vec3(0.0,0.0,1.0),1.5);
  if(r2==vec3(0.0))r2=vec3(normalize(r1.xy+1e-6)*0.94,-0.34);
  shift+=r2.xy/max(-r2.z,0.3)*thick*0.8;
  // Blur less at the rim than in the middle (source trap).
  float blur=mix(1.5,9.0,smoothstep(0.0,bevel,depth));
  vec3 g=backdropBlur(p+shift*(1.0+uPress*0.12),blur);
  g=mix(g,tint,tintA);
  float fres=pow(1.0-max(dot(-rd,n),0.0),4.0);
  g=mix(g,vec3(0.92,0.95,1.0),fres*0.35);
  // Rim highlight: lights around the glass catch its rim.
  vec2 light=normalize(vec2(-0.55,-0.84));
  float rim=smoothstep(3.2,0.6,depth)* (pow(max(dot(sdGrad(p,c,b,r),light),0.0),1.6)+0.72*pow(max(dot(sdGrad(p,c,b,r),-light),0.0),1.9)+0.13);
  g+=vec3(1.0)*rim*mix(0.35,0.8,uDark);
  // Press glow spreads from the lens centre.
  g+=vec3(1.0)*uPress*0.10*exp(-length(p-c)/70.0);
  return vec4(g,inside);
}

void main(){
  vec2 p=gl_FragCoord.xy/uScale; p.y=uRes.y/uScale-p.y;
  vec4 outc=vec4(0.0);
  // Bottom up: track, then lens, then plus. No glass-on-glass in the DOM:
  // when this canvas is live the CSS surfaces go transparent.
  vec3 trackTint=mix(vec3(0.98),vec3(0.10,0.10,0.12),uDark);
  vec4 t=lens(p,uTrack.xy+uTrack.zw*0.5,uTrack.zw*0.5,uTrack.w*0.5,20.0,trackTint,mix(0.55,0.62,uDark));
  outc=mix(outc,t,t.a);
  vec3 lensTint=mix(vec3(0.10,0.10,0.11),vec3(1.0),uDark);
  vec4 l=lens(p,uLens.xy+uLens.zw*0.5,uLens.zw*0.5,uLens.w*0.5,16.0,lensTint,mix(0.78,0.48,uDark));
  outc=mix(outc,l,l.a);
  vec4 pl=lens(p,uPlus.xy,vec2(uPlus.z),uPlus.z,18.0,vec3(0.95,0.42,0.23),0.92);
  outc=mix(outc,pl,pl.a);
  col=vec4(outc.rgb,outc.a);
}`;

/* stateRef: {x,w,press} lens geometry from Dock's spring (lane coords).
   wakeRef: Dock calls wakeRef.current() while animating / on scroll. */
export default function GlassDock({ stateRef, wakeRef }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dock = canvas.parentElement;
    let gl = null, prog = null, u = {}, raf = 0, scale = Math.min(window.devicePixelRatio || 1, 1.5), slow = 0, dead = false;

    const isGlass = () => document.documentElement.dataset.ui === 'glass' && !document.documentElement.classList.contains('lite');

    function init() {
      if (gl || dead) return !!gl;
      try { gl = canvas.getContext('webgl2', { antialias: false, alpha: true, powerPreference: 'high-performance' }); } catch { gl = null; }
      if (!gl) { dead = true; return false; }   // fallback: frosted CSS dock stays
      const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
      const vs = make(gl.VERTEX_SHADER, VERT), fs = make(gl.FRAGMENT_SHADER, FRAG);
      if (!vs || !fs) { dead = true; gl = null; return false; }
      prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { dead = true; gl = null; return false; }
      gl.useProgram(prog); gl.bindVertexArray(gl.createVertexArray());
      for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i++) {
        const n = gl.getActiveUniform(prog, i).name; u[n] = gl.getUniformLocation(prog, n);
      }
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; dock.classList.remove('dock-gl'); });
      return true;
    }

    function draw() {
      raf = 0;
      if (!isGlass()) { dock.classList.remove('dock-gl'); return; }
      if (!init()) return;
      const t0 = performance.now();
      const rect = dock.getBoundingClientRect();
      const W = Math.max(1, Math.round(rect.width * scale)), H = Math.max(1, Math.round(rect.height * scale));
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const pillW = rect.width - 74;                    // 64 plus + 10 gap
      const s = stateRef.current || { x: 0, w: 96, press: 0 };
      const dark = document.documentElement.dataset.theme === 'light' ? 0 : 1;
      const scroller = document.querySelector('.scroll');
      gl.uniform2f(u.uRes, W, H);
      gl.uniform4f(u.uTrack, 0, 0, pillW, rect.height);
      gl.uniform4f(u.uLens, 6 + s.x, 6, Math.max(40, s.w), rect.height - 12);
      gl.uniform3f(u.uPlus, pillW + 10 + 32, rect.height / 2, 32);
      gl.uniform1f(u.uDark, dark);
      gl.uniform1f(u.uScroll, scroller ? scroller.scrollTop : window.scrollY || 0);
      gl.uniform1f(u.uPress, Math.max(0, Math.min(1, s.press || 0)));
      gl.uniform1f(u.uScale, scale);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      dock.classList.add('dock-gl');
      // Lower the resolution if frames get slow (source trap).
      if (performance.now() - t0 > 14) { if (++slow >= 3 && scale > 0.6) { scale *= 0.75; slow = 0; wake(); } }
      else slow = Math.max(0, slow - 1);
    }
    // Draw only while something moves: one frame per wake, no idle loop.
    function wake() { if (!raf) raf = requestAnimationFrame(draw); }
    wakeRef.current = wake;

    const scroller = document.querySelector('.scroll');
    const onScroll = () => wake();
    if (scroller) scroller.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', wake);
    window.addEventListener('stride-prefs', wake);
    window.addEventListener('stride-theme', wake);
    const ro = new ResizeObserver(wake); ro.observe(dock);
    wake();
    return () => {
      cancelAnimationFrame(raf);
      if (scroller) scroller.removeEventListener('scroll', onScroll);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', wake);
      window.removeEventListener('stride-prefs', wake);
      window.removeEventListener('stride-theme', wake);
      ro.disconnect(); dock.classList.remove('dock-gl');
    };
  }, [stateRef, wakeRef]);

  return <canvas ref={canvasRef} className="dock-glass" aria-hidden="true" />;
}
