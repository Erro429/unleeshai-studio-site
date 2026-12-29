/* nd-ring: THE SECTORS. Three concentric rings of 12 / 24 / 36 image planes (72 slots, our stills
   looped) spin in a WebGL tunnel behind masked copy. A post pass adds RGB shift, grain, vignette and a
   circular reveal driven by scroll. Numbers follow the reference: camera fov 75 at z 16, ring radius
   6.4 + 2.3, enter scrub 'top 80%'..'top 30%' (scrub 1), exit 'bottom 90%'..'bottom 20%', stage pull-back
   'bottom bottom'..'bottom top' (scrub 0.35). */

const STILLS = ['V02', 'V03', 'V06', 'V08', 'V12', 'V13', 'V14', 'V18', 'V19', 'V20', 'V21', 'V22',
  'V26', 'V31', 'V39', 'V40', 'V42', 'V44M', 'V45', 'V46M', 'V47', 'V57', 'V65', 'V76'];
const RING_COUNT = 3;
const RING_UNIT = 12; // ring n holds 12 * (n + 1) planes
const CARD_W = 320;
const CARD_H = 400;

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position, 1.0); }`;

const FRAG = /* glsl */ `
uniform float uTime;
uniform vec2 uResolution;
uniform sampler2D tDiffuse;
uniform vec3 uBg;
uniform float uShift;
uniform float uGrain;
uniform float uVignette;
uniform float uReveal;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(mod(dot(p, vec2(12.9898, 78.233)), 3.14)) * 43758.5453); }

void main() {
  vec2 uv = vUv;
  float n = hash(uv + uTime) * 0.5 + 0.5;
  vec2 off = uShift * vec2(cos(n), sin(n));
  vec3 col = vec3(texture2D(tDiffuse, uv + off).r, texture2D(tDiffuse, uv + off * 0.5).g, texture2D(tDiffuse, uv + off * 0.25).b);
  col += (hash(uv + uTime) - 0.5) * uGrain;
  float d = length(uv - 0.5);
  float mask = pow(smoothstep(0.5, 0.3, d), 0.6);
  col = mix(col, uBg, (1.0 - mask) * uVignette);
  vec2 p = uv - 0.5;
  p.x *= uResolution.x / uResolution.y;
  float c = smoothstep(-0.2, 0.0, length(p) - uReveal * sqrt(2.2));
  col = mix(uBg, col, 1.0 - c);
  gl_FragColor = vec4(col, 1.0);
}`;

function loadStill(name) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      // centre-crop to the reference's 320x400 (4:5) ring cards
      const cv = document.createElement('canvas');
      cv.width = CARD_W;
      cv.height = CARD_H;
      const k = Math.max(CARD_W / img.naturalWidth, CARD_H / img.naturalHeight);
      const w = img.naturalWidth * k;
      const h = img.naturalHeight * k;
      cv.getContext('2d').drawImage(img, (CARD_W - w) / 2, (CARD_H - h) / 2, w, h);
      const tex = new THREE.CanvasTexture(cv);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      resolve(tex);
    };
    img.onerror = () => resolve(null); // a missing still just drops out of the loop
    img.src = `assets/img/${name}.webp`;
  });
}

class RingTunnel {
  constructor(host) {
    this.host = host;
    this.params = { reveal: 0, enter: 0, speed: 15 };
    this.rings = [];
    this.lines = [];
    this.drag = 0;
    this.dragging = false;
    this.last = { x: 0, y: 0 };
    this.running = false;
    this.clock = new THREE.Clock();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000000);
    this.camera = new THREE.PerspectiveCamera(75, 1, 0.1, 100);
    this.camera.position.set(0, 0, 16);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setClearColor(0x000000, 1);
    this.target = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });

    this.post = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(1, 1) },
        tDiffuse: { value: this.target.texture },
        uBg: { value: new THREE.Color(0x000000) },
        uShift: { value: 0.0025 },
        uGrain: { value: 0.025 },
        uVignette: { value: 0.8 },
        uReveal: { value: 0 },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      depthWrite: false,
      depthTest: false,
    });
    this.postScene = new THREE.Scene();
    this.postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post));
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.frame = this.frame.bind(this);
    this.resize = this.resize.bind(this);
    host.appendChild(this.renderer.domElement);
    this.resize();
    this.bindPointer();
    window.addEventListener('resize', this.resize);
  }

  get dragEnabled() { return !window.matchMedia('(max-width: 767px), (pointer: coarse)').matches; }

  bindPointer() {
    this.host.style.touchAction = this.dragEnabled ? 'none' : 'pan-y';
    this.host.addEventListener('pointerdown', (e) => {
      if (!this.dragEnabled || e.pointerType !== 'mouse') return;
      this.dragging = true;
      this.last = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.dragging || e.pointerType !== 'mouse') return;
      const dx = e.clientX - this.last.x;
      const dy = e.clientY - this.last.y;
      this.drag -= (dx || dy) * 2;
      this.last = { x: e.clientX, y: e.clientY };
    });
    const up = () => { this.dragging = false; };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  resize() {
    const w = this.host.clientWidth || window.innerWidth;
    const h = this.host.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth <= 768 ? 1.1 : 1.35);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.target.setSize(Math.floor(w * dpr), Math.floor(h * dpr));
    this.post.uniforms.uResolution.value.set(Math.floor(w * dpr), Math.floor(h * dpr));
    this.camera.aspect = w / Math.max(h, 1);
    this.camera.updateProjectionMatrix();
  }

  build(textures) {
    const radius = 6.4;
    const offset = 2.3;
    const inset = [0.65, 0.8, 0];
    const material = new THREE.MeshBasicMaterial({ transparent: true });
    let slot = 0;
    for (let r = 0; r < RING_COUNT; r += 1) {
      const ring = new THREE.Group();
      this.scene.add(ring);
      this.rings.push(ring);
      const count = RING_UNIT * (r + 1);
      const ringRadius = radius * (r + 1) + offset - inset[r];
      const height = 2 * 0.8 * (r * 0.36 + 1);
      for (let i = 0; i < count; i += 1, slot += 1) {
        const tex = textures[slot % textures.length];
        const mat = material.clone();
        mat.map = tex;
        const aspect = tex.image.width / Math.max(tex.image.height, 1);
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(height * aspect, height), mat);
        mesh.position.x = ringRadius;
        mesh.rotation.z = -Math.PI / 2;
        const line = new THREE.Group();
        line.rotation.z = (i / count) * Math.PI * 2;
        line.add(mesh);
        ring.add(line);
        this.lines.push(line);
      }
    }
  }

  frame() {
    const scroll = window._lenis ? window._lenis.velocity * 0.02 : 0;
    const boost = 1 + Math.abs(scroll * 10) + Math.abs(this.drag);
    this.rings.forEach((ring, i) => {
      ring.rotation.z += 0.0025 * (i % 2 === 1 ? -1 : 1) * boost * this.params.speed;
    });
    this.drag *= 0.9;
    const z = -THREE.MathUtils.lerp(0, 100, 1 - this.params.enter) + THREE.MathUtils.lerp(10, 0, this.params.enter);
    this.lines.forEach((line) => { line.position.z = z; });

    this.post.uniforms.uTime.value = this.clock.getElapsedTime();
    this.post.uniforms.uReveal.value = this.params.reveal;
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCamera);
  }

  renderWhenNear(el) {
    const lead = Math.round(Math.max(900, window.innerHeight * 1.25));
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === this.running) return;
      this.running = entry.isIntersecting;
      this.renderer.setAnimationLoop(this.running ? this.frame : null);
    }, { rootMargin: `${lead}px 0px` }).observe(el);
  }
}

function setupCopy(root, heroDom, params) {
  const setTitle = (state) => { root.dataset.title = state; };
  const showStatic = () => root.classList.add('is-static-in');
  const rect = root.getBoundingClientRect();
  if (rect.top <= window.innerHeight * 0.95) showStatic();
  if (rect.top > window.innerHeight * 0.8) setTitle('hidden');
  else if (rect.bottom < window.innerHeight * 0.45) setTitle('exiting');
  else setTitle('visible');

  ScrollTrigger.create({
    trigger: root,
    start: 'top 80%',
    end: 'bottom 45%',
    onEnter: () => { showStatic(); setTitle('visible'); },
    onEnterBack: () => setTitle('visible'),
    onLeave: () => setTitle('exiting'),
    onLeaveBack: () => setTitle('hidden'),
  });

  gsap.timeline({ scrollTrigger: { trigger: root, start: 'top 80%', end: 'top 30%', scrub: 1 } })
    .to(params, { reveal: 1, duration: 1, ease: 'power1.inOut' })
    .fromTo(params, { enter: 0, speed: 10 }, { enter: 1, speed: 1, duration: 1.5, ease: 'power1.inOut' }, 0)
    .to(heroDom, { opacity: 1, duration: 1 }, 0);

  gsap.timeline({ scrollTrigger: { trigger: root, start: 'bottom 90%', end: 'bottom 20%', scrub: 1 } })
    .to(heroDom, { opacity: 0, duration: 1 })
    .to(params, { reveal: 0, duration: 1, ease: 'power1.inOut' }, 0.5);
}

function setupPullBack(root) {
  const overlay = root.querySelector('.nd-ring-exit-overlay');
  const main = root.querySelector('.nd-ring-main');
  const setOpacity = gsap.quickSetter(overlay, 'opacity');
  const setScale = gsap.quickSetter(main, 'scale');
  const setY = gsap.quickSetter(main, 'y', 'px');
  ScrollTrigger.create({
    trigger: root,
    start: 'bottom bottom',
    end: 'bottom top',
    scrub: 0.35,
    onUpdate: (self) => {
      const e = easeInOutCubic(self.progress);
      setOpacity(e * 0.74);
      setScale(1 - e * 0.046);
      setY(-e * 24);
    },
  });
}

function startVideoWhenNear(root) {
  const video = root.querySelector('video[data-src]');
  if (!video) return;
  new IntersectionObserver(([entry], obs) => {
    if (!entry.isIntersecting) return;
    obs.disconnect();
    video.src = (matchMedia('(max-width: 767px)').matches && video.dataset.srcM) || video.dataset.src; // phones get the small encode
    video.play().catch(() => {}); // autoplay can be refused; the box then shows the first frame
  }, { rootMargin: '1200px 0px' }).observe(root);
}

export async function init(root) {
  const host = root.querySelector('.nd-ring-sketch');
  const heroDom = root.querySelector('.nd-ring-hero-dom');
  if (!host || !heroDom) return;
  startVideoWhenNear(root);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  gsap.registerPlugin(ScrollTrigger);

  let tunnel = null;
  try {
    tunnel = new RingTunnel(host);
  } catch (e) {
    console.error('nd-ring: WebGL unavailable', e); // copy still renders over the black stage
  }

  if (reduced) {
    root.classList.add('is-static-in');
    root.dataset.title = 'visible';
  } else {
    setupCopy(root, heroDom, tunnel ? tunnel.params : { reveal: 0, enter: 0, speed: 1 });
    setupPullBack(root);
  }
  if (!tunnel) return;
  if (reduced) Object.assign(tunnel.params, { reveal: 1, enter: 1, speed: 0 });

  // textures load only once the ring is near, so they do not compete with the hero
  new IntersectionObserver(([entry], io) => {
    if (!entry.isIntersecting) return;
    io.disconnect();
    Promise.all(STILLS.map(loadStill)).then((list) => {
      const textures = list.filter(Boolean);
      if (!textures.length) return;
      tunnel.build(textures);
      if (reduced) tunnel.frame();
      else tunnel.renderWhenNear(root);
    });
  }, { rootMargin: '1500px 0px' }).observe(root);
}
