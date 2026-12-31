/* KORVANE: internal-page graphics, in the home page's language (dot-matrix, dust, light)
   but built as their own pieces. FAQ pages opt out by file name.
   - hero sculpture: a 3D object drawn in dots (shape per page type) that assembles,
     tilts toward the pointer and scatters as the body scrolls over it
   - signal bands: dot-matrix pulse strips between body sections, driven by scroll speed
   - dust: a few drifting motes that part around the pointer and streak with scroll speed
   - section numbers: dot-matrix 01, 02... that decode as each article heading arrives
   - section map: the article's headings as a live list in the sticky sidebar
   - halftone reveal: body images resolve from a dot screen
   - closing CTA: the outlined LET'S TALK fills with white as it scrolls in */
import { reducedMotion, lenis } from './core.js';

const FINE = matchMedia('(pointer: fine)').matches;

export function initFx() {
  const file = location.pathname.split('/').pop() || 'index.html';
  if (file.startsWith('faq')) return;
  initSectionMap();          // useful with motion off too
  if (reducedMotion) return;
  initHeroSculpture();
  initSignalBands();
  initDust();
  initSectionNumbers();
  initHalftone();
  initCtaFill();
}

/* shared: run a draw loop only while its element is on screen and the tab is visible */
function loopWhileVisible(el, draw) {
  let raf = 0;
  let onScreen = false;
  const tick = (t) => { draw(t); raf = requestAnimationFrame(tick); };
  const sync = () => {
    const run = onScreen && !document.hidden;
    if (run && !raf) raf = requestAnimationFrame(tick);
    if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); }).observe(el);
  document.addEventListener('visibilitychange', sync);
}

function fitCanvas(canvas, w, h) {
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

/* ---------- hero: 3D dot sculpture ---------- */
function shapeFor() {
  const page = document.body.dataset.page;
  const file = location.pathname.split('/').pop();
  if (file.startsWith('case-') || page === 'work' || page === 'project') return 'lattice';
  if (page === 'service' || page === 'services') return 'torus';
  if (page === 'blog' || page === 'article') return 'wave';
  if (page === 'lab') return 'helix';
  return 'sphere';
}

/* points on a unit-ish shape, centred on 0 */
function shapePoints(kind, n) {
  const pts = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const u = i / n;
    if (kind === 'sphere') {
      const y = 1 - 2 * u; const r = Math.sqrt(1 - y * y); const t = golden * i;
      pts.push([Math.cos(t) * r, y, Math.sin(t) * r]);
    } else if (kind === 'torus') {
      const a = (i % 60) / 60 * 6.2832; const b = Math.floor(i / 60) / (n / 60) * 6.2832;
      pts.push([(1 + 0.38 * Math.cos(a)) * Math.cos(b) * 0.8, 0.38 * Math.sin(a) * 0.8, (1 + 0.38 * Math.cos(a)) * Math.sin(b) * 0.8]);
    } else if (kind === 'lattice') {
      const side = Math.round(Math.cbrt(n)); const k = i % (side ** 3);
      const x = k % side; const y = Math.floor(k / side) % side; const z = Math.floor(k / side / side);
      const f = (v) => (v / (side - 1) - 0.5) * 1.5;
      pts.push([f(x), f(y), f(z)]);
    } else if (kind === 'wave') {
      const side = Math.round(Math.sqrt(n)); const x = (i % side) / (side - 1) - 0.5; const z = Math.floor(i / side) / (side - 1) - 0.5;
      pts.push([x * 2.2, 0, z * 2.2]);
    } else { // helix: two strands with rungs
      const t = u * 6.2832 * 3; const strand = i % 2 ? Math.PI : 0;
      pts.push([Math.cos(t + strand) * 0.55, u * 2.2 - 1.1, Math.sin(t + strand) * 0.55]);
    }
  }
  return pts;
}

function initHeroSculpture() {
  const hero = document.querySelector('.in-hero');
  if (!hero) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'fx-sculpt';
  canvas.setAttribute('aria-hidden', 'true');
  (hero.querySelector('.in-scrim') || hero.firstElementChild).after(canvas);

  const kind = shapeFor();
  const N = FINE ? 1400 : 700;
  const home = shapePoints(kind, N);
  const pts = home.map(([x, y, z]) => ({ x, y, z, sx: (Math.random() - 0.5) * 8, sy: (Math.random() - 0.5) * 8, sz: (Math.random() - 0.5) * 8 }));
  let ctx; let W = 0; let H = 0; let cx = 0; let cy = 0; let R = 0; let dim = 1;
  const resize = () => {
    W = hero.clientWidth; H = hero.clientHeight; ctx = fitCanvas(canvas, W, H);
    const wide = W > 900;
    cx = wide ? W * 0.7 : W * 0.5; cy = wide ? H * 0.46 : H * 0.36;
    R = wide ? Math.min(W, H) * 0.3 : W * 0.38;
    dim = wide ? 1 : 0.6;   // phones: the text sits over the shape, so keep it softer
  };
  resize();
  new ResizeObserver(resize).observe(hero);

  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  const mouse = { x: -9999, y: -9999 };
  if (FINE) {
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
      tilt.tx = (mouse.y / H - 0.5) * 0.9; tilt.ty = (mouse.x / W - 0.5) * 1.2;
    });
    hero.addEventListener('pointerleave', () => { mouse.x = -9999; tilt.tx = 0; tilt.ty = 0; });
  }

  const born = performance.now();
  loopWhileVisible(hero, (t) => {
    const cover = Math.min(1, scrollY / H);     // 0 at the top, 1 once the body covers the hero
    if (cover >= 1) return;
    const build = Math.min(1, (t - born) / 2200);
    const join = (1 - Math.pow(1 - build, 3)) * (1 - cover * cover);  // assemble, then scatter on scroll
    tilt.x += (tilt.tx - tilt.x) * 0.05; tilt.y += (tilt.ty - tilt.y) * 0.05;
    const ry = t * 0.00018 + tilt.y; const rx = -0.35 + tilt.x;
    const cyR = Math.cos(ry); const syR = Math.sin(ry); const cxR = Math.cos(rx); const sxR = Math.sin(rx);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < N; i++) {
      const p = pts[i];
      let { x, y, z } = p;
      if (kind === 'wave') y = Math.sin(x * 3 + t * 0.0015) * 0.18 + Math.cos(z * 4 + t * 0.001) * 0.12;
      x = p.sx + (x - p.sx) * join; y = p.sy + (y - p.sy) * join; z = p.sz + (z - p.sz) * join;
      const x1 = x * cyR - z * syR; const z1 = x * syR + z * cyR;
      const y2 = y * cxR - z1 * sxR; const z2 = y * sxR + z1 * cxR;
      const persp = 2.6 / (2.6 + z2);
      let px = cx + x1 * R * persp; let py = cy + y2 * R * persp;
      const dx = px - mouse.x; const dy = py - mouse.y; const d2 = dx * dx + dy * dy;
      if (d2 < 6400) { const f = (1 - d2 / 6400) * 22 / (Math.sqrt(d2) || 1); px += dx * f; py += dy * f; }
      const depth = (1 - z2) * 0.5;               // nearer dots are brighter and bigger
      ctx.globalAlpha = Math.max(0.08, Math.min(1, 0.25 + depth * 0.75)) * (0.35 + 0.65 * join) * dim;
      const s = 0.8 + depth * 1.6 * persp;
      ctx.fillRect(px - s / 2, py - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  });
}

/* ---------- signal bands: dot-matrix pulse strips between sections ---------- */
function initSignalBands() {
  const body = document.querySelector('.in-body');
  if (!body) return;
  const kids = [...body.children].filter((el) => !el.matches('.in-strip, script, .fx-band'));
  const cta = body.querySelector('.in-cta');
  const spots = new Set();
  if (kids[1]) spots.add(kids[1]);                       // after the opening section
  if (kids.length > 4) spots.add(kids[Math.floor(kids.length / 2)]);
  if (cta) spots.add(cta);                               // lead-in to the closing band
  [...spots].slice(0, 3).forEach((el) => {
    const band = document.createElement('div');
    band.className = 'fx-band';
    band.setAttribute('aria-hidden', 'true');
    band.innerHTML = '<canvas></canvas>';
    el.before(band);
    drawBand(band, band.firstElementChild);
  });
}

function drawBand(band, canvas) {
  const CELL = 9;
  let ctx; let W = 0; let H = 0;
  const resize = () => { W = band.clientWidth; H = band.clientHeight; ctx = fitCanvas(canvas, W, H); };
  resize();
  new ResizeObserver(resize).observe(band);
  let lastY = scrollY; let energy = 0;
  const seed = Math.random() * 100;
  loopWhileVisible(band, (t) => {
    const y = scrollY;
    energy += (Math.min(1, Math.abs(y - lastY) / 40) - energy) * 0.08;
    lastY = y;
    const r = band.getBoundingClientRect();
    const mid = 1 - Math.min(1, Math.abs(r.top + H / 2 - innerHeight / 2) / (innerHeight / 2));  // peaks mid-screen
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    const rows = Math.floor(H / CELL);
    for (let x = CELL / 2, c = 0; x < W; x += CELL, c++) {
      const edge = Math.min(1, Math.min(x, W - x) / (W * 0.18));
      const n = Math.sin(c * 0.21 + t * 0.0021 + seed) * 0.5 + Math.sin(c * 0.057 - t * 0.0013) * 0.35 + Math.sin(c * 0.6 + t * 0.004) * 0.15;
      const amp = (0.18 + 0.5 * mid + 0.45 * energy) * edge;
      const lit = Math.round(Math.abs(n) * amp * rows);
      for (let k = 0; k < rows; k++) {
        const fromMid = Math.abs(k - (rows - 1) / 2);
        const on = fromMid <= lit / 2;
        ctx.globalAlpha = on ? 0.35 + 0.65 * (1 - fromMid / (rows / 2)) : 0.07;
        ctx.beginPath(); ctx.arc(x, k * CELL + CELL / 2, on ? 1.7 : 1, 0, 6.2832); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  });
}

/* ---------- dust: drifting motes over the page ---------- */
function initDust() {
  const canvas = document.createElement('canvas');
  canvas.className = 'fx-dust';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  let ctx; let W = 0; let H = 0;
  const resize = () => { W = innerWidth; H = innerHeight; ctx = fitCanvas(canvas, W, H); };
  resize();
  addEventListener('resize', resize);

  const N = FINE ? 110 : 45;
  const motes = Array.from({ length: N }, () => ({
    x: Math.random() * W, y: Math.random() * H,
    r: 0.6 + Math.random() * 1.6, a: 0.2 + Math.random() * 0.5,
    vx: (Math.random() - 0.5) * 0.12, vy: -0.08 - Math.random() * 0.22,
  }));
  const ptr = { x: -9999, y: -9999 };
  if (FINE) addEventListener('pointermove', (e) => { ptr.x = e.clientX; ptr.y = e.clientY; }, { passive: true });

  let lastY = scrollY; let vel = 0;
  loopWhileVisible(document.body, () => {
    const y = scrollY;
    vel += ((y - lastY) - vel) * 0.2;
    lastY = y;
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = '#fff';
    ctx.fillStyle = '#fff';
    for (const m of motes) {
      const dx = m.x - ptr.x; const dy = m.y - ptr.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 14400) { const f = (1 - d2 / 14400) * 1.6; const d = Math.sqrt(d2) || 1; m.x += (dx / d) * f; m.y += (dy / d) * f; }
      m.x += m.vx; m.y += m.vy - vel * 0.15 * m.r;
      if (m.y < -10) m.y = H + 10; else if (m.y > H + 10) m.y = -10;
      if (m.x < -10) m.x = W + 10; else if (m.x > W + 10) m.x = -10;
      ctx.globalAlpha = m.a;
      const streak = Math.min(40, Math.abs(vel) * 0.6 * m.r);
      if (streak > 1.5) {
        ctx.lineWidth = m.r;
        ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x, m.y + Math.sign(vel) * streak); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 6.2832); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  });
}

/* ---------- dot-matrix section numbers that decode in ---------- */
const GLYPHS = '0123456789#%*+:';
function initSectionNumbers() {
  const heads = [...document.querySelectorAll('.ar-col > h2')];
  heads.forEach((h, i) => {
    const final = String(i + 1).padStart(2, '0');
    const num = document.createElement('span');
    num.className = 'fx-num';
    num.setAttribute('aria-hidden', 'true');
    num.textContent = '00';
    h.before(num);
    ScrollTrigger.create({
      trigger: num, start: 'top 88%', once: true,
      onEnter: () => {
        let n = 0;
        const id = setInterval(() => {
          n += 1;
          num.textContent = n > 10 ? final
            : final.split('').map((c, k) => (n > 5 + k * 3 ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join('');
          if (n > 10) clearInterval(id);
        }, 55);
        num.classList.add('is-in');
      },
    });
  });
}

/* ---------- section map in the sticky sidebar ---------- */
function initSectionMap() {
  const aside = document.querySelector('.ar-aside-in');
  const heads = [...document.querySelectorAll('.ar-col > h2')];
  if (!aside || heads.length < 3) return;
  const nav = document.createElement('nav');
  nav.className = 'fx-map';
  nav.setAttribute('aria-label', 'On this page');
  nav.innerHTML = '<span class="fx-map-label">On this page</span><ol></ol>';
  const ol = nav.querySelector('ol');
  heads.forEach((h, i) => {
    h.id ||= `s-${i + 1}-${h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)}`;
    ol.insertAdjacentHTML('beforeend', `<li><a href="#${h.id}"><i aria-hidden="true"></i><span></span></a></li>`);
    ol.lastElementChild.querySelector('span').textContent = h.textContent;
  });
  const progress = aside.querySelector('.ar-progress');
  (progress || aside.lastElementChild).after(nav);

  const links = [...ol.querySelectorAll('a')];
  links.forEach((a, i) => a.addEventListener('click', (e) => {
    e.preventDefault();
    const y = heads[i].getBoundingClientRect().top + scrollY - 110;
    lenis ? lenis.scrollTo(y) : scrollTo({ top: y, behavior: reducedMotion ? 'auto' : 'smooth' });
    history.replaceState(null, '', `#${heads[i].id}`);
  }));
  const setActive = (idx) => links.forEach((a, i) => {
    a.classList.toggle('is-active', i === idx);
    a.classList.toggle('is-read', i < idx);
    if (i === idx) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
  });
  heads.forEach((h, i) => ScrollTrigger.create({
    trigger: h, start: 'top 45%',
    onEnter: () => setActive(i), onLeaveBack: () => setActive(i - 1),
  }));
}

/* ---------- halftone reveal on body images ---------- */
function initHalftone() {
  const imgs = [...document.querySelectorAll('.in-body img')].filter((img) => !img.closest('.in-cta, .ar-next, .nx-mp'));
  imgs.forEach((img) => {
    const st = { v: 0 };
    img.classList.add('fx-ht');
    img.style.setProperty('--ht', '0px');
    ScrollTrigger.create({
      trigger: img, start: 'top 90%', once: true,
      onEnter: () => gsap.to(st, {
        v: 10, duration: 1.3, ease: 'power2.inOut',
        onUpdate: () => img.style.setProperty('--ht', `${st.v.toFixed(2)}px`),
        onComplete: () => { img.classList.remove('fx-ht'); img.style.removeProperty('--ht'); },
      }),
    });
  });
}

/* ---------- closing CTA: outline fills as it arrives ---------- */
function initCtaFill() {
  document.querySelectorAll('.in-cta-link').forEach((link) => {
    link.classList.add('fx-fill');
    gsap.fromTo(link, { '--fill': '0%' }, {
      '--fill': '100%', ease: 'none',
      scrollTrigger: { trigger: link, start: 'top 85%', end: 'top 35%', scrub: true },
    });
  });
}
