/* KORVANE: internal hero plate as a live WebGL image (raw WebGL, no library).
   The picture develops out of liquid noise once the intro ends, drifts, bends like a
   lens under the pointer with an RGB split, and breaks into a halftone dot screen as
   the body scrolls over it. The original <img>/<video> stays as the no-WebGL fallback. */
import { loopWhileVisible, whenIntroDone, clamp01, FINE } from './fx-util.js?v=20261231d';

const VERT = 'attribute vec2 p; varying vec2 v; void main(){ v = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }';
const FRAG = `precision mediump float;
uniform sampler2D tex; uniform vec2 res; uniform vec2 img; uniform vec2 mouse;
uniform float time; uniform float intro; uniform float cover; uniform float hover;
varying vec2 v;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
vec2 fit(vec2 uv){ vec2 r = vec2(min((res.x / res.y) / (img.x / img.y), 1.0), min((res.y / res.x) / (img.y / img.x), 1.0));
  return uv * r + (1.0 - r) * 0.5; }
vec3 rgb(vec2 uv, float s){ return vec3(texture2D(tex, fit(uv + vec2(s, 0.0))).r, texture2D(tex, fit(uv)).g, texture2D(tex, fit(uv - vec2(s, 0.0))).b); }
void main(){
  vec2 uv = v;
  float dev = 1.0 - intro;
  vec2 d = uv - mouse; d.x *= res.x / res.y;
  float lens = hover * smoothstep(0.3, 0.0, length(d));
  float wob = n(uv * 3.0 + time * 0.08) - 0.5;
  vec2 q = uv + wob * (0.012 + cover * 0.05) + dev * 0.14 * (n(uv * 6.0 + time * 0.7) - 0.5) - d * lens * 0.08;
  float s = 0.002 + lens * 0.018 + dev * 0.03 + cover * 0.01;
  vec3 col = rgb(q, s);
  // halftone: the picture turns into a dot screen as the body covers it
  float k = smoothstep(0.08, 0.6, cover);
  if (k > 0.0) {
    float cell = mix(4.0, 16.0, k);
    vec2 g = uv * res / cell;
    vec2 c = (floor(g) + 0.5) * cell / res;
    vec3 cc = rgb(c + wob * 0.02, s);
    float lum = dot(cc, vec3(0.299, 0.587, 0.114));
    float dotm = smoothstep(0.5 * lum + 0.06, 0.5 * lum, length(fract(g) - 0.5));
    col = mix(col, cc * dotm * 1.4, k);
  }
  // develop: a noisy edge sweeps up the frame as the intro plays
  float a = smoothstep(0.0, 0.25, intro * 1.35 - (1.0 - uv.y) * 0.35 - n(uv * 5.0) * 0.3);
  gl_FragColor = vec4(col * a, a);
}`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
  return sh;
}

export function initHeroGL() {
  const hero = document.querySelector('.in-hero');
  const plate = hero?.querySelector('.in-plate');
  const media = plate?.querySelector('video, img');
  if (!media) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'fx-gl';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true });
  if (!gl) return;   // the plain image stays

  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) {
    console.error('hero shader failed, keeping the still', e);
    return;
  }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  ['tex', 'res', 'img', 'mouse', 'time', 'intro', 'cover', 'hover'].forEach((k) => { U[k] = gl.getUniformLocation(prog, k); });

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((w) => gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  const isVideo = media.tagName === 'VIDEO';
  let ready = false;
  const upload = () => {
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, media);
      const w = isVideo ? media.videoWidth : media.naturalWidth;
      const h = isVideo ? media.videoHeight : media.naturalHeight;
      gl.uniform2f(U.img, w || 1920, h || 1080);
      if (!ready) { ready = true; plate.classList.add('has-gl'); }
    } catch (e) { /* not decodable yet; try next frame */ }
  };

  let W = 0; let H = 0;
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, FINE ? 1.5 : 1);
    W = plate.clientWidth; H = plate.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.res, canvas.width, canvas.height);
  };
  plate.appendChild(canvas);
  resize();
  new ResizeObserver(resize).observe(plate);

  const m = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, hover: 0, on: false };
  if (FINE) {
    hero.addEventListener('pointermove', (e) => {
      const r = plate.getBoundingClientRect();
      m.tx = (e.clientX - r.left) / r.width; m.ty = 1 - (e.clientY - r.top) / r.height;
      m.on = true;
    });
    hero.addEventListener('pointerleave', () => { m.on = false; });
  }

  const intro = { v: 0 };
  whenIntroDone(() => gsap.to(intro, { v: 1, duration: 2.2, ease: 'power2.out', delay: 0.15 }));

  if (!isVideo && media.complete && media.naturalWidth) upload();
  else media.addEventListener(isVideo ? 'loadeddata' : 'load', upload, { once: true });

  loopWhileVisible(hero, (t) => {
    const cover = clamp01(scrollY / (hero.clientHeight || innerHeight));
    if (cover >= 1) return;
    if (isVideo && media.readyState >= 2) upload();
    if (!ready) return;
    m.x += (m.tx - m.x) * 0.08; m.y += (m.ty - m.y) * 0.08;
    m.hover += ((m.on ? 1 : 0) - m.hover) * 0.06;
    gl.uniform1i(U.tex, 0);
    gl.uniform2f(U.mouse, m.x, m.y);
    gl.uniform1f(U.time, t * 0.001);
    gl.uniform1f(U.intro, intro.v);
    gl.uniform1f(U.cover, cover);
    gl.uniform1f(U.hover, m.hover);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  });
}
