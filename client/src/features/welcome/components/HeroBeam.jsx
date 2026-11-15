import Box from '@mui/material/Box';
import { useEffect, useRef, useState } from 'react';

// Fragment shader from the design handoff (README "WebGL beam"), with one change: hash() is a
// sin-free hash. The original fract(sin(x)*43758.5) loses precision on Direct3D GPUs (Intel
// laptops), which turned the smoke and halo noise into visible blocks.
const FRAGMENT = `precision highp float;
uniform vec2 R;uniform float S;uniform float T;uniform vec2 B;uniform vec4 Q;uniform vec2 V;uniform vec2 M;
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
void main(){
 vec2 p=vec2(gl_FragCoord.x/S,R.y-gl_FragCoord.y/S);float t=T;vec2 hit=B;vec2 d=p-hit;float r=length(d);
 float ang=2.4*exp(-r/260.)+.5*exp(-r/700.)*sin(t*.2);float cs=cos(ang),sn=sin(ang);vec2 q=hit+mat2(cs,-sn,sn,cs)*d;
 vec2 sp=q/vec2(240.,190.)+vec2(.0,-t*.06);float sm=fbm(sp+1.3*fbm(sp*1.6+vec2(t*.04,-t*.05)));
 float smoke=smoothstep(.42,.95,sm)*(exp(-abs(p.x-B.x)/480.)*.9+.1)*smoothstep(-200.,B.y,p.y);
 smoke+=smoothstep(.5,1.,sm)*exp(-length(p-M)/220.)*.6;
 float above=step(p.y,B.y);float k=clamp(p.y/B.y,0.,1.);float w=0.9+12.*pow(k,1.7)+34.*pow(k,8.);
 float n=fbm(vec2(p.x*.025,p.y*.007-t*1.4));float dx=abs(p.x-B.x+(n-.5)*(2.+w*1.8));
 float core=exp(-dx*dx/(w*w*.5+.9))*above;float halo=exp(-dx/(8.+90.*pow(k,3.)))*(.3+.7*n)*above;
 float pulse=.65+.35*sin(p.y*.018-t*5.);
 float fy=clamp((p.y-V.x)/max(V.y-V.x,1.),0.,1.);float xl=mix(Q.x,Q.z,fy),xr=mix(Q.y,Q.w,fy);vec2 dq=vec2(max(xl-p.x,p.x-xr),max(V.x-p.y,p.y-V.y))+26.;float sd=length(max(dq,0.))+min(max(dq.x,dq.y),0.)-26.;
 float Lp=p.y<B.y+2.?abs(p.x-B.x):abs((p.x<B.x?xl:xr)-B.x)+(p.y-B.y);
 float st=fbm(vec2(Lp*.011-t*1.9,sd*.045));
 float edge=exp(-max(sd,0.)/(2.6+Lp*.009))*exp(-Lp/760.)*(.45+.95*st);
 float spill=exp(-max(sd,0.)/(24.+Lp*.03))*exp(-Lp/520.)*.4*(.5+.5*st);
 float splash=exp(-length((p-hit)/vec2(250.+30.*sin(t*1.1),24.)))*(.85+.15*sin(t*1.7));
 vec3 hot=vec3(1.,.98,.92),red=vec3(.89,.03,.1),gold=vec3(1.,.74,.06),smc=vec3(.32,.29,.27);
 vec3 hc=mix(gold,red,smoothstep(4.,60.,dx));
 vec3 col=vec3(.04,.038,.036)+smc*smoke*.6;
 col+=hc*halo*.95*pulse+hot*core*1.35;
 col+=mix(red,gold,.35+.5*st)*(edge*1.15+spill)+hot*edge*.6*exp(-Lp/220.);
 col+=mix(gold,hot,.6)*splash*1.25;
 col+=vec3((hash(p+fract(t))-.5)*.02);
 float m=smoothstep(-1.5,1.5,sd)*(1.-smoothstep(R.y*.7,R.y,p.y));
 gl_FragColor=vec4(col*m,m);}`;
const VERTEX = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const CORNERS = ['tl', 'tr', 'bl', 'br'];
const HIT = 0.72; // where the beam lands along the frame's top edge

const zoomOf = () =>
  parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-zoom')) || 1;

/** Compile the beam program; null when WebGL isn't available or the shader fails. */
function setUp(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true });
  if (!gl) return null;
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = shader(gl.VERTEX_SHADER, VERTEX);
  const fs = shader(gl.FRAGMENT_SHADER, FRAGMENT);
  if (!vs || !fs) return null;
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const loc = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = {};
  ['R', 'S', 'T', 'B', 'Q', 'V', 'M'].forEach((k) => {
    u[k] = gl.getUniformLocation(program, k);
  });
  return { gl, u };
}

/**
 * The hero's light beam (WebGL). A full-width canvas from the page top down to 80% of the app
 * frame: it paints the dark hero, falls onto the frame's top edge, splashes and wraps the frame's
 * corners (read every frame from four zero-size spans, `data-c="tl|tr|bl|br"`, inside
 * `frameRef`, so it follows the frame as it straightens on scroll). Smoke drifts toward the
 * pointer (`pointer`, viewport px). Without WebGL a dark gradient stands in.
 */
export default function HeroBeam({ frameRef, pointer }) {
  const canvasRef = useRef(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    if (!canvas || !frame) return undefined;
    const ctx = setUp(canvas);
    if (!ctx) {
      setFallback(true);
      return undefined;
    }
    const { gl, u } = ctx;
    const corners = CORNERS.map((k) => frame.querySelector(`[data-c="${k}"]`));
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;

    // Height: from the page top to 80% down the frame, from the LAYOUT (offsets ignore the
    // frame's scroll tilt). Measured on resize only: resizing a WebGL canvas reallocates it, and
    // doing that every frame while scrolling made the beam stutter and tear.
    const size = () => {
      let top = 0;
      for (let el = frame; el && el !== canvas.offsetParent; el = el.offsetParent) top += el.offsetTop;
      canvas.style.height = `${Math.round(top + frame.offsetHeight * 0.8)}px`;
    };
    size();
    const observer = new ResizeObserver(size);
    observer.observe(frame);
    window.addEventListener('resize', size);

    const loop = (ms) => {
      raf = requestAnimationFrame(loop);
      const z = zoomOf();
      const box = canvas.getBoundingClientRect();
      if (box.bottom < 0 || box.top > window.innerHeight) return; // offscreen: skip
      // Work in the canvas' CSS px: viewport px ÷ zoom
      const w = box.width / z;
      const h = box.height / z;
      // At most one shader pixel per screen pixel: integrated laptop GPUs can't afford more
      const scale = Math.min(window.devicePixelRatio || 1, 1) * z;
      const W = Math.round(w * scale);
      const H = Math.round(h * scale);
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
        gl.viewport(0, 0, W, H);
      }
      const P = corners.map((el) => {
        const b = el.getBoundingClientRect();
        return [(b.left - box.left) / z, (b.top - box.top) / z];
      });
      const top = (P[0][1] + P[1][1]) / 2;
      const bottom = (P[2][1] + P[3][1]) / 2;
      gl.uniform2f(u.R, w, h);
      gl.uniform1f(u.S, scale);
      gl.uniform1f(u.T, still ? 4 : ms / 1000);
      gl.uniform2f(u.B, P[0][0] + (P[1][0] - P[0][0]) * HIT, top);
      gl.uniform4f(u.Q, P[0][0], P[1][0], P[2][0], P[3][0]);
      gl.uniform2f(u.V, top, bottom);
      gl.uniform2f(u.M, (pointer.current.x - box.left) / z, (pointer.current.y - box.top) / z);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('resize', size);
    };
  }, [frameRef, pointer]);

  if (fallback) {
    return (
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: '100%',
          height: { xs: 760, md: 900 },
          zIndex: 0,
          pointerEvents: 'none',
          background:
            'radial-gradient(600px 300px at 72% 100%, rgba(226,0,26,.35), transparent 70%), linear-gradient(180deg, #0a0a0a 0%, #0a0a0a 70%, rgba(10,10,10,0) 100%)',
        }}
      />
    );
  }
  return (
    <Box
      component="canvas"
      ref={canvasRef}
      aria-hidden
      sx={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: '100%',
        height: 900,
        zIndex: 0,
        pointerEvents: 'none',
        display: 'block',
      }}
    />
  );
}
