/* nd-hero: masthead reveal, WebGL slideshow (noise-warp + RGB-split shader), waveform strip, thumbs.
   Timings follow the reference: reveal timeline, 1.4s expo.inOut transitions, 5s auto-advance. */

const MOBILE = '(max-width: 767px)';
const SLEEP_VH = 1.1;        // hero stops rendering once scrolled past 110vh
const STRIP_W = 720;
const LINES = 60;
const LINE_BASE = 15;

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position, 1.0); }`;
const FRAG = `
uniform sampler2D uTex1; uniform sampler2D uTex2;
uniform float uProgress; uniform float uDirection; uniform float uReady;
uniform vec2 uRes; uniform vec2 uImg1; uniform vec2 uImg2; uniform vec2 uMouse;
varying vec2 vUv;
vec3 permute(vec3 x){ return mod(((x*34.0)+1.0)*x, 289.0); }
float snoise(vec2 v){
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy)); vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz; x12.xy -= i1; i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0); m = m*m; m = m*m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0; vec3 h = abs(x) - 0.5; vec3 ox = floor(x + 0.5); vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);
  vec3 g; g.x = a0.x * x0.x + h.x * x0.y; g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}
vec2 cover(vec2 uv, vec2 img){
  vec2 r = vec2(min((uRes.x/uRes.y)/(img.x/img.y), 1.0), min((uRes.y/uRes.x)/(img.y/img.x), 1.0));
  return uv * r + (1.0 - r) * 0.5;
}
vec4 split(sampler2D t, vec2 uv, float s){
  return vec4(texture2D(t, uv + vec2(s, 0.0)).r, texture2D(t, uv).g, texture2D(t, uv - vec2(s, 0.0)).b, 1.0);
}
void main(){
  if (uReady < 0.5) { gl_FragColor = vec4(0.0); return; }
  vec2 a = (cover(vUv, uImg1) - 0.5) * 0.95 + 0.5 - uMouse * 0.015;
  vec2 b = (cover(vUv, uImg2) - 0.5) * 0.95 + 0.5 - uMouse * 0.015;
  float p = uProgress;
  float n = (p > 0.001 && p < 0.999) ? snoise(mix(a, b, 0.5) * 3.0 + p * 2.0) : 0.0;
  float warp = n * p * (1.0 - p) * 0.3;
  vec2 c = vec2(0.5);
  vec2 uv1 = mix(a, c, p * 0.15) + vec2(0.0, uDirection * p * 0.3) + warp;
  vec2 uv2 = mix(b, c, (1.0 - p) * 0.15) - vec2(0.0, uDirection * (1.0 - p) * 0.3) + warp;
  float s = 0.04 * p * (1.0 - p) * (n + 1.0);
  gl_FragColor = mix(split(uTex1, uv1, s), split(uTex2, uv2, s), smoothstep(0.0, 1.0, p));
}`;

const isVideo = (u) => /\.(mp4|webm|ogg)(\?|$)/i.test(u);
const scrollY = () => (window._lenis && typeof window._lenis.scroll === 'number' ? window._lenis.scroll : window.scrollY);
const pad = (n) => String(n).padStart(2, '0');

function whenPreloaderDone(fn) {
  const done = document.documentElement.classList.contains('preloader-done')
    || document.body.classList.contains('pl-done') || !document.querySelector('.preloader');
  if (done) fn(); else document.addEventListener('preloader:done', fn, { once: true });
}

/* ---------------- WebGL stage ---------------- */
class Stage {
  constructor(container, urls) {
    this.container = container;
    this.urls = urls;
    this.tex = [];
    this.res = [];
    this.loading = [];
    this.videos = {};
    this.paused = false;
    this.active = 0;
    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.mouse = new THREE.Vector2();
    this.targetMouse = new THREE.Vector2();
    const v2 = (x, y) => ({ value: new THREE.Vector2(x, y) });
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      uniforms: {
        uTex1: { value: null }, uTex2: { value: null }, uProgress: { value: 0 }, uDirection: { value: 1 },
        uReady: { value: 0 }, uRes: v2(1, 1), uImg1: v2(1920, 1080), uImg2: v2(1920, 1080), uMouse: v2(0, 0),
      },
    });
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
    this.resize();
    this.onMove = (e) => this.targetMouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    window.addEventListener('mousemove', this.onMove, { passive: true });
    this.load(0).then((t) => {
      if (!t) return;
      this.mat.uniforms.uTex1.value = t;
      this.mat.uniforms.uTex2.value = t;
      this.setRes(0, 1); this.setRes(0, 2);
      this.mat.uniforms.uReady.value = 1;
      this.sync(0);
    });
  }

  resize() {
    const w = this.container.clientWidth || innerWidth;
    const h = this.container.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.mat.uniforms.uRes.value.set(w, h);
  }

  setRes(i, slot) {
    const r = this.res[i];
    if (r) this.mat.uniforms[slot === 1 ? 'uImg1' : 'uImg2'].value.set(r[0], r[1]);
  }

  load(i) {
    if (this.loading[i]) return this.loading[i];
    const url = this.urls[i];
    this.loading[i] = new Promise((resolve) => {
      if (!isVideo(url)) {
        new THREE.TextureLoader().load(url, (t) => {
          this.tex[i] = t;
          this.res[i] = [t.image.width, t.image.height];
          resolve(t);
        }, undefined, () => resolve(null));
        return;
      }
      const v = document.createElement('video');
      Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'auto', src: url });
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      this.container.appendChild(v);
      this.videos[i] = v;
      const t = new THREE.VideoTexture(v);
      t.minFilter = THREE.LinearFilter;
      t.magFilter = THREE.LinearFilter;
      let settled = false;
      const ok = () => {
        if (settled) return;
        settled = true;
        this.tex[i] = t;
        this.res[i] = [v.videoWidth || 1920, v.videoHeight || 1080];
        resolve(t);
      };
      v.addEventListener('loadeddata', ok, { once: true });
      v.addEventListener('error', () => { if (!settled) { settled = true; resolve(null); } }, { once: true });
      v.play().catch(() => {});
    });
    return this.loading[i];
  }

  /* only the slides on screen keep decoding */
  sync(...on) {
    const keep = new Set(this.paused ? [] : on);
    for (const k in this.videos) {
      const v = this.videos[k];
      if (keep.has(Number(k))) v.play().catch(() => {});
      else if (!v.paused) v.pause();
    }
  }

  setPaused(p) {
    if (this.paused === p) return;
    this.paused = p;
    this.sync(this.active);
  }

  render() {
    this.mouse.lerp(this.targetMouse, 0.05);
    this.mat.uniforms.uMouse.value.copy(this.mouse);
    const u = this.mat.uniforms;
    for (const k in this.videos) {
      const t = this.tex[k];
      if (t && (t === u.uTex1.value || t === u.uTex2.value) && this.videos[k].readyState >= 2) t.needsUpdate = true;
    }
    this.renderer.render(this.scene, this.camera);
  }

  transition(from, to, dir, duration, done) {
    const token = (this.token = {});
    Promise.all([this.load(from), this.load(to)]).then(([a, b]) => {
      if (this.token !== token) return;
      if (!a || !b) { done(); return; }
      const u = this.mat.uniforms;
      u.uTex1.value = a; u.uTex2.value = b;
      this.setRes(from, 1); this.setRes(to, 2);
      u.uDirection.value = dir;
      u.uProgress.value = 0;
      u.uReady.value = 1;
      this.active = from;
      this.sync(from, to);
      gsap.to(u.uProgress, {
        value: 1, duration, ease: 'expo.inOut',
        onComplete: () => {
          u.uTex1.value = b; u.uProgress.value = 0;
          this.active = to;
          this.setRes(to, 1); this.setRes(to, 2);
          this.sync(to);
          done();
        },
      });
    });
  }
}

/* ---------------- intro reveal ---------------- */
function buildReveal(root, mobile) {
  const q = (s) => [...root.querySelectorAll(s)];
  const huge = mobile ? [] : q('.nd-hero-huge .nd-hero-in');
  const tag = mobile ? [] : q('.nd-hero-tag .nd-hero-in');
  const svc = mobile ? [] : q('.nd-hero-svc .nd-hero-in');
  const grid = mobile ? [] : q('.nd-hero-links .nd-hero-in, .nd-hero-chips .nd-hero-in');
  const foot = q('.nd-hero-fcol .nd-hero-in');
  const ctrl = root.querySelector('.nd-hero-ctrl');
  const all = [...huge, ...tag, ...svc, ...grid, ...foot];
  if (all.length) gsap.set(all, { yPercent: 110 });
  gsap.set(ctrl, { autoAlpha: 0, y: 22 });
  const tl = gsap.timeline({ paused: true });
  const add = (els, vars, at) => { if (els.length) tl.to(els, vars, at); };  // empty lists on mobile
  add(huge, { yPercent: 0, duration: 0.85, stagger: 0.14, ease: 'power4.out' }, 0.4);
  add(tag, { yPercent: 0, duration: 0.75, ease: 'power3.out' }, '-=0.9');
  add(svc, { yPercent: 0, duration: 0.5, stagger: 0.04, ease: 'power3.out' }, '-=0.65');
  add(grid, { yPercent: 0, duration: 0.42, stagger: 0.05, ease: 'power3.out' }, 0.35);
  add(foot, { yPercent: 0, duration: 0.25, stagger: 0.03, ease: 'power3.out' }, 0.3);
  tl.to(ctrl, { autoAlpha: 1, y: 0, duration: 0.55, ease: 'power3.out' }, 0.7);
  return tl;
}

/* ---------------- slideshow ---------------- */
export function init(root) {
  const mobile = matchMedia(MOBILE).matches;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stageEl = root.querySelector('.nd-hero-stage');
  const slides = [...root.querySelectorAll('.nd-hero-slides > div')].map((el) => ({
    url: (mobile && el.dataset.videoM) || el.dataset.video || el.dataset.image, // phones get the small encodes
    thumb: el.dataset.thumb || el.dataset.image || '',
    title: el.dataset.title,
  }));
  const N = slides.length;

  const reveal = reduced ? null : buildReveal(root, mobile);
  if (reveal) whenPreloaderDone(() => reveal.play());

  // side video: load only once the hero is up
  const cv = root.querySelector('.nd-hero-cv video');
  if (cv && !mobile) { cv.src = cv.dataset.src; cv.play().catch(() => {}); }

  let stage = null;
  try { stage = new Stage(root.querySelector('.nd-hero-gl'), slides.map((s) => s.url)); }
  catch (e) { console.error('nd-hero: WebGL unavailable', e); }

  // thumbs + waveform
  root.style.setProperty('--nd-hero-thumb', `${STRIP_W / N}px`);
  root.querySelector('.nd-hero-total').textContent = pad(N);
  const thumbsEl = root.querySelector('.nd-hero-thumbs');
  const thumbs = slides.map((s, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'nd-hero-thumb';
    b.setAttribute('aria-label', `Show ${s.title}`);
    if (s.thumb) b.style.backgroundImage = `url("${s.thumb}")`;
    else { b.classList.add('nd-hero-thumb-brand'); b.textContent = 'UNLEESH'; }
    thumbsEl.appendChild(b);
    return b;
  });
  const waveEl = root.querySelector('.nd-hero-wave');
  const lines = Array.from({ length: LINES }, () => waveEl.appendChild(document.createElement('i')));

  const wave = (idx) => {
    const tw = STRIP_W / N;
    const center = (idx + 0.5) * tw;
    const lw = STRIP_W / LINES;
    const max = tw * 0.7;
    lines.forEach((l, i) => {
      const d = Math.abs((i + 0.5) * lw - center);
      if (d <= max) {
        const k = Math.cos((d / max) * Math.PI / 2);
        l.style.transitionDelay = `${(d / max) * 0.08}s`;
        l.style.height = `${LINE_BASE + k * 35}px`;
        l.style.backgroundColor = `rgba(255,255,255,${0.3 + k * 0.4})`;
      } else {
        l.style.transitionDelay = '0s';
        l.style.height = `${LINE_BASE}px`;
        l.style.backgroundColor = 'rgba(255,255,255,0.3)';
      }
    });
  };

  const curEl = root.querySelector('.nd-hero-cur');
  const titleBox = root.querySelector('.nd-hero-titlebox');
  const navBtns = [...root.querySelectorAll('.nd-hero-nav')];
  const setTitle = (i) => {
    const old = titleBox.querySelector('.nd-hero-title:not(.is-exit)');
    const t = document.createElement('div');
    t.className = 'nd-hero-title is-enter';
    t.textContent = slides[i].title;
    titleBox.appendChild(t);
    old?.classList.add('is-exit');
    requestAnimationFrame(() => requestAnimationFrame(() => t.classList.remove('is-enter')));
    setTimeout(() => old?.remove(), 500);
  };

  let current = 0;
  let busy = false;
  let pending = null;
  let hoverIdx = null;
  let overThumbs = false;

  const goTo = (to, dir) => {
    if (busy) { pending = [to, dir]; return; }
    if (to === current) return;
    busy = true;
    navBtns.forEach((b) => { b.disabled = true; });
    const from = current;
    current = to;
    thumbs.forEach((t, i) => t.classList.toggle('is-active', i === to));
    curEl.textContent = pad(to + 1);
    setTitle(to);
    wave(to);
    const done = () => {
      busy = false;
      navBtns.forEach((b) => { b.disabled = false; });
      wave(overThumbs && hoverIdx !== null ? hoverIdx : current);
      if (pending) { const [i, d] = pending; pending = null; setTimeout(() => goTo(i, d), 50); }
    };
    if (stage) stage.transition(from, to, dir, reduced ? 0 : 1.4, done); else done();
  };
  const step = (dir) => goTo((current + dir + N) % N, dir);
  const toTop = () => {
    if (scrollY() > 0) window._lenis ? window._lenis.scrollTo(0, { duration: 1.2 }) : scrollTo({ top: 0, behavior: 'smooth' });
  };

  thumbs[0].classList.add('is-active');
  wave(0);
  thumbs.forEach((t, i) => {
    t.addEventListener('click', () => { stage?.load(i); toTop(); goTo(i, i > current ? 1 : -1); });
    t.addEventListener('mouseenter', () => { hoverIdx = i; overThumbs = true; stage?.load(i); if (!busy) wave(i); });
  });
  root.querySelector('.nd-hero-prev').addEventListener('click', () => { toTop(); step(-1); });
  root.querySelector('.nd-hero-next').addEventListener('click', () => { toTop(); step(1); });

  // auto-advance every 5s once the intro is in and the first texture is ready (or 1.8s passed)
  let timer = null;
  let armToken = 0;
  const asleep = () => scrollY() > innerHeight * SLEEP_VH;
  const stopLoop = () => { armToken++; clearInterval(timer); timer = null; };
  const startLoop = () => {
    stopLoop();
    if (reduced) return;
    const token = armToken;
    const ready = new Promise((r) => whenPreloaderDone(r));
    const tex = Promise.race([stage ? stage.load(current) : Promise.resolve(), new Promise((r) => setTimeout(r, 1800))]);
    Promise.allSettled([ready, tex]).then(() => {
      if (token !== armToken) return;
      timer = setInterval(() => { if (!busy && !asleep()) step(1); }, 5000);
    });
  };
  startLoop();
  // warm the second slide shortly after the intro
  whenPreloaderDone(() => setTimeout(() => stage?.load(1), 600));

  if (!mobile) {
    const wrap = root.querySelector('.nd-hero-thumbs-wrap');
    wrap.addEventListener('mouseenter', () => { overThumbs = true; stopLoop(); });
    wrap.addEventListener('mouseleave', () => { overThumbs = false; hoverIdx = null; wave(current); startLoop(); });
    let dragX = null;
    stageEl.addEventListener('mousedown', (e) => {
      if (e.target.closest('a, button')) return;
      dragX = e.clientX; stageEl.classList.add('is-dragging'); stopLoop();
    });
    document.addEventListener('mouseup', (e) => {
      if (dragX === null) return;
      const diff = dragX - e.clientX;
      dragX = null; stageEl.classList.remove('is-dragging');
      if (Math.abs(diff) > 50 && !busy) step(diff > 0 ? 1 : -1);
      startLoop();
    });
    stageEl.addEventListener('mouseleave', () => { dragX = null; stageEl.classList.remove('is-dragging'); });
  }
  let touchX = 0;
  stageEl.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  stageEl.addEventListener('touchend', (e) => {
    const diff = touchX - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 50 && scrollY() < innerHeight && !busy) step(diff > 0 ? 1 : -1);
  }, { passive: true });
  document.addEventListener('keydown', (e) => {
    if (scrollY() > innerHeight * 0.5 || busy) return;
    if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
  });

  // render loop; the hero sleeps (hidden, paused) once scrolled past 110vh, like the reference
  let resizeRaf = 0;
  window.addEventListener('resize', () => {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => { resizeRaf = 0; stage?.resize(); });
  }, { passive: true });
  let frame = 0;
  gsap.ticker.add(() => {
    const sleep = !mobile && asleep();
    root.classList.toggle('is-asleep', sleep);
    if (!stage) return;
    stage.setPaused(sleep || (mobile && scrollY() > innerHeight));
    if (stage.paused) return;
    if (!mobile || (++frame & 1)) stage.render();
  });
}
