/* KORVANE nd tunnel (Nudot-exact): one progress value over the 600vh track drives every phase,
   smoothed by a 0.1 lerp per tick on top of Lenis, exactly like the reference dark-wrapper ticker.
   0 to 0.12 curtain rises over the hero, 0.12 to 0.44 keyword wave, 0.44 to 0.60 cube tumbles in
   under the marquee, 0.60 to 0.78 spin, 0.78 to 1 zoom to black. Phones get the spinning cube card. */

const P_REVEAL = 0.12, P_TEXTOUT = 0.44, P_TUMBLE = 0.60, P_SPIN = 0.78, P_PREEXIT = P_SPIN - 0.06, P_ZOOM = 1;
const LERP = 0.1;
const BASE_SCENE = 230, TUMBLE_SCALE = 1.5, ZOOM_FIT = 0.9;
const WAVE_NUM = 12, WAVE_SPD = 1;
const MOBILE = '(max-width: 768px)';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const eic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const scrollY = () => (window._lenis ? window._lenis.scroll : window.scrollY);

function playLazy(video) {
  if (!video || video.src || !video.dataset.src) return;
  video.src = video.dataset.src;
  video.play().catch(() => {}); // autoplay can be refused (power saving); the poster stays
}

/* ---------- keyword wave: two columns on a sine, focus crosses the centre line ---------- */
function makeWave(stage, reduced) {
  const wrapper = stage.querySelector('.nd-tunnel-wave');
  const leftCol = stage.querySelector('.nd-tunnel-col-l');
  const rightCol = stage.querySelector('.nd-tunnel-col-r');
  const thumb = stage.querySelector('.nd-tunnel-thumb');
  const left = [...leftCol.children];
  const right = [...rightCol.children];
  const dur = reduced ? 0 : 0.6;
  const lqx = left.map((t) => gsap.quickTo(t, 'x', { duration: dur, ease: 'power4.out' }));
  const rqx = right.map((t) => gsap.quickTo(t, 'x', { duration: dur, ease: 'power4.out' }));
  let ranges = null, wrapperH = 0, lastFocused = -1;

  const waveX = (i, p, r) => r.min + ((Math.sin(WAVE_NUM * i + WAVE_SPD * p * Math.PI * 2 - Math.PI / 2) + 1) / 2) * (r.max - r.min);
  function measure() {
    const maxL = Math.max(...left.map((t) => t.offsetWidth));
    const maxR = Math.max(...right.map((t) => t.offsetWidth));
    ranges = { l: { min: 0, max: Math.max(0, leftCol.offsetWidth - maxL) }, r: { min: 0, max: Math.max(0, rightCol.offsetWidth - maxR) } };
    wrapperH = wrapper.offsetHeight;
  }

  return {
    warm() { left.forEach((t) => { new Image().src = t.dataset.image; }); }, // ~2 MB, so only once the curtain starts
    measure() { if (ranges) measure(); },
    update(p) {
      if (!ranges) {
        measure();
        left.forEach((t, i) => gsap.set(t, { x: waveX(i, 0, ranges.l) }));
        right.forEach((t, i) => gsap.set(t, { x: -waveX(i, 0, ranges.r) }));
      }
      gsap.set(wrapper, { y: wrapperH * (0.5 - p) });
      const focused = Math.max(0, Math.min(left.length - 1, Math.round(p * (left.length - 1))));
      const changed = focused !== lastFocused;
      left.forEach((t, i) => { lqx[i](waveX(i, p, ranges.l)); if (changed) t.classList.toggle('is-focused', i === focused); });
      right.forEach((t, i) => { rqx[i](-waveX(i, p, ranges.r)); if (changed) t.classList.toggle('is-focused', i === focused); });
      if (changed) {
        const src = left[focused].dataset.image;
        if (src && !thumb.src.endsWith(src)) swapThumb(thumb, src, reduced);
        lastFocused = focused;
      }
    },
  };
}

/* the centre image opens from its middle line, like a shutter, each time the focused word changes */
function swapThumb(thumb, src, reduced) {
  thumb.src = src;
  if (reduced) return;
  const open = () => gsap.fromTo(thumb,
    { clipPath: 'inset(48% 0% 48% 0%)', scale: 1.12 },
    { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 0.7, ease: 'power4.out', overwrite: true });
  thumb.decode().then(open, open); // decode first so the shutter never opens on an empty frame
}

/* ---------- velocity marquee: 1px/frame drift plus Lenis velocity, reverses on scroll-up ---------- */
function makeMarquee(stage, reduced) {
  const inner = stage.querySelector('.nd-tunnel-mq-inner');
  const outer = inner.parentElement;
  const template = inner.querySelector('.nd-tunnel-mq-set').cloneNode(true);
  const dir = -1;
  let xPos = 0, setWidth = 0, vel = 0, raf = 0, active = false;

  function rebuild() {
    inner.replaceChildren(template.cloneNode(true));
    setWidth = inner.firstElementChild.scrollWidth;
    if (!setWidth) return;
    const count = Math.max(2, Math.ceil((outer.clientWidth + setWidth * 2) / setWidth));
    for (let i = 1; i < count; i++) inner.appendChild(template.cloneNode(true));
    xPos = ((xPos % setWidth) + setWidth) % setWidth;
    if (xPos > 0) xPos -= setWidth;
    inner.style.transform = `translate3d(${xPos}px,0,0)`;
  }
  function tick() {
    raf = 0;
    vel *= 0.93;
    if (!active || reduced) return;
    xPos += (1 + vel) * dir;
    while (xPos <= -setWidth) xPos += setWidth;
    while (xPos >= setWidth) xPos -= setWidth;
    inner.style.transform = `translate3d(${xPos}px,0,0)`;
    raf = requestAnimationFrame(tick);
  }
  const request = () => { if (!raf) raf = requestAnimationFrame(tick); };

  rebuild();
  document.fonts?.ready.then(rebuild).catch(() => {});
  window._lenis?.on('scroll', (e) => { vel = (e.velocity || 0) * 0.25; if (active) request(); });
  return {
    rebuild,
    setActive(on) { if (on !== active) { active = on; if (on) request(); } },
  };
}

/* ---------- desktop set piece ---------- */
function initDesktop(root, mq, reduced) {
  const stage = root.querySelector('.nd-tunnel-sticky');
  const q = (s) => stage.querySelector(s);
  const mask = q('.nd-tunnel-mask');
  const black = q('.nd-tunnel-black');
  const down = q('.nd-tunnel-down');
  const glow1 = q('.nd-tunnel-glow1');
  const glow2 = q('.nd-tunnel-glow2');
  const intro = q('.nd-tunnel-intro');
  const header = q('.nd-tunnel-header');
  const s2 = q('.nd-tunnel-s2');
  const mqLine = q('.nd-tunnel-mq');
  const sceneWrap = q('.nd-tunnel-scenewrap');
  const scene = q('.nd-tunnel-scene');
  const cube = q('.nd-tunnel-cube');
  const front = q('.nd-tunnel-face.nd-tunnel-front');
  const wave = makeWave(stage, reduced);
  const marquee = makeMarquee(stage, reduced);

  let top = 0, max = 1, target = 0, current = 0, last = -2, baseRotY = -45, mediaOn = false;
  const measure = () => {
    top = root.getBoundingClientRect().top + window.scrollY;
    max = Math.max(1, root.offsetHeight - window.innerHeight);
  };
  const sync = () => { target = clamp01((scrollY() - top) / max); };
  const relayout = () => { measure(); sync(); wave.measure(); marquee.rebuild(); };
  measure(); sync(); current = target;
  window.addEventListener('scroll', sync, { passive: true });
  window._lenis?.on('scroll', sync);
  window.addEventListener('resize', relayout, { passive: true });
  window.addEventListener('load', relayout, { once: true });
  new ResizeObserver(() => { measure(); sync(); }).observe(document.body);

  gsap.set(cube, { rotationX: -15, rotationY: baseRotY });

  gsap.ticker.add(() => {
    if (mq.matches) { marquee.setActive(false); return; }
    current = reduced ? target : current + (target - current) * LERP;
    if (current < 0.0001) current = 0;
    if (Math.abs(current - last) < 0.0001 && Math.abs(target - current) < 0.0001) return;
    last = current;
    const p = current;
    if (!mediaOn && p > 0.035) { mediaOn = true; stage.querySelectorAll('video').forEach(playLazy); wave.warm(); }

    marquee.setActive(p > P_TEXTOUT && p < P_ZOOM);
    const prReveal = clamp01(p / P_REVEAL);
    if (p <= P_REVEAL && !reduced) baseRotY += 0.4;
    const targetY1 = Math.ceil(baseRotY / 360) * 360 + 360;
    const zoomed = Math.min(window.innerWidth * 0.44 * ZOOM_FIT, window.innerHeight * 0.72 * ZOOM_FIT);

    mask.style.clipPath = `inset(${(1 - eic(prReveal)) * 100}% 0 0 0)`;
    const ui = eic(clamp01((prReveal - 0.6) / 0.4));
    down.style.opacity = ui * 0.7;
    gsap.set(glow1, { opacity: ui, scale: 0.4 + ui * 0.6, visibility: ui > 0 ? 'visible' : 'hidden' });
    gsap.set(glow2, { opacity: ui * 0.8, scale: 0.4 + ui * 0.6, visibility: ui > 0 ? 'visible' : 'hidden' });

    // intro panel: bracket header + keyword wave
    const waveRp = p <= P_REVEAL ? Math.max(0, (prReveal - 0.45) / 0.55) : 1;
    if (p <= P_TEXTOUT && waveRp > 0) {
      const panelT = p <= P_REVEAL ? 0 : (p - P_REVEAL) / (P_TEXTOUT - P_REVEAL);
      const ndIn = eic(clamp01((waveRp - 0.3) / 0.65));
      const ndOut = eic(Math.max(0, (panelT - 0.84) / 0.16));
      header.style.opacity = Math.max(0, ndIn * (1 - ndOut));
      intro.style.visibility = 'visible';
      intro.style.opacity = 1 - eic(Math.max(0, (panelT - 0.83) / 0.17));
      wave.update(panelT);
    } else {
      intro.style.opacity = 0;
      intro.style.visibility = 'hidden';
      header.style.opacity = 0;
    }

    // cube + marquee
    let size = BASE_SCENE, scale = 0.0001, rx = -15, ry = baseRotY;
    let s2Op = 0, mqY = 130, blackOp = 0, shadow = 1;
    if (p > P_TEXTOUT) {
      const revealPr = clamp01((p - P_TEXTOUT) / (P_PREEXIT - P_TEXTOUT));
      mqY = (1 - eic(clamp01((revealPr - 0.08) / 0.42))) * 130;
      s2Op = 1;
      if (p <= P_TUMBLE) {
        const e = eic((p - P_TEXTOUT) / (P_TUMBLE - P_TEXTOUT));
        scale = TUMBLE_SCALE * e; rx = -15 * (1 - e) + 360 * e; ry = baseRotY * (1 - e) + targetY1 * e;
      } else if (p <= P_SPIN) {
        const e = eic((p - P_TUMBLE) / (P_SPIN - P_TUMBLE));
        scale = TUMBLE_SCALE; rx = 360; ry = targetY1 + 360 * e;
      } else {
        const e = eic((p - P_SPIN) / (P_ZOOM - P_SPIN));
        size = BASE_SCENE * TUMBLE_SCALE + (zoomed - BASE_SCENE * TUMBLE_SCALE) * e;
        scale = 1; rx = 360; ry = targetY1 + 360;
        s2Op = 1 - eic(e); blackOp = e; shadow = 1 - e;
        mqY = -eic(clamp01((e - 0.1) / 0.9)) * 130;
      }
    }
    s2.style.opacity = s2Op;
    mqLine.style.transform = `translateY(${mqY}%)`;
    black.style.opacity = blackOp;
    front.style.boxShadow = `inset 0 0 ${40 * shadow}px #000`;
    front.style.borderColor = `rgba(255,255,255,${0.05 * shadow})`;
    scene.style.setProperty('--ndt-size', `${size}px`);
    scene.style.setProperty('--ndt-depth', `${size / 2}px`);
    gsap.set(cube, { rotationX: rx, rotationY: ry, rotationZ: 0 });
    gsap.set(sceneWrap, { xPercent: -50, yPercent: -50, scale, top: '50%' });
  });
}

/* ---------- phones: card cube spinning at a base rate, pushed by scroll velocity and touch ---------- */
function initMobile(root, mq, reduced) {
  const section = root.querySelector('.nd-tunnel-mcube');
  const cube = section.querySelector('.nd-tunnel-mcube-cube');
  const scene = section.querySelector('.nd-tunnel-mcube-scene');
  const BASE = 0.21, FRIC = 0.87, K = 0.07, MAX_EXTRA = 1.12, DRAG_X = 0.55, DRAG_Y = 0.48, MOMENTUM = 0.16, RETURN = 0.1, RETURN_SCROLL = 0.22;
  let angle = 0, extra = 0, tx = 0, ty = 0, touching = false, boost = 0, raf = 0, visible = false, lastY = window.scrollY, lx = 0, ly = 0;

  const addVel = (v) => { extra = Math.max(-MAX_EXTRA, Math.min(MAX_EXTRA, extra + v * K)); };
  window._lenis?.on('scroll', (e) => addVel((e.velocity || 0) * 3.2));
  window.addEventListener('scroll', () => {
    const d = window.scrollY - lastY;
    addVel(d); if (d > 0) boost = RETURN_SCROLL; lastY = window.scrollY;
  }, { passive: true });
  scene.addEventListener('touchstart', (e) => { touching = true; boost = 0; lx = e.touches[0].clientX; ly = e.touches[0].clientY; }, { passive: true });
  scene.addEventListener('touchmove', (e) => {
    const x = e.touches[0].clientX, y = e.touches[0].clientY;
    ty += (x - lx) * DRAG_X; tx -= (y - ly) * DRAG_Y; addVel((x - lx) * MOMENTUM); lx = x; ly = y;
  }, { passive: true });
  const release = () => { touching = false; boost = RETURN_SCROLL; };
  scene.addEventListener('touchend', release, { passive: true });
  scene.addEventListener('touchcancel', release, { passive: true });

  function tick() {
    raf = 0;
    extra *= FRIC;
    angle += BASE + extra;
    if (!touching) { const r = Math.max(RETURN, boost); tx -= tx * r; ty -= ty * r; boost *= 0.92; }
    cube.style.transform = `rotateX(${tx}deg) rotateY(${angle + ty}deg)`;
    if (visible) raf = requestAnimationFrame(tick);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && mq.matches;
    if (visible) section.querySelectorAll('video').forEach(playLazy);
    if (visible && !raf && !reduced) tick();
  }, { rootMargin: '200px 0px' }).observe(section);
}

export function init(root) {
  const mq = window.matchMedia(MOBILE);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  initDesktop(root, mq, reduced);
  initMobile(root, mq, reduced);
}
