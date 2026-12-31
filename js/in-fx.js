/* KORVANE: internal-page graphics, in the home page's language (dot-matrix, dust, light)
   but built as their own pieces. FAQ pages opt out by file name.
   - hero: the plate runs through a WebGL shader (js/in-gl.js)
   - opening chapter: a pinned scroll sequence after the hero (js/in-open.js)
   - signal bands: dot-matrix pulse strips between body sections, driven by scroll speed
   - dust: a few drifting motes that part around the pointer and streak with scroll speed
   - section numbers: dot-matrix 01, 02... that decode as each article heading arrives
   - section map: the article's headings as a live list in the sticky sidebar
   - halftone reveal: body images resolve from a dot screen
   - closing CTA: the outlined LET'S TALK fills with white as it scrolls in */
import { reducedMotion, lenis } from './core.js';
import { loopWhileVisible, fitCanvas, FINE } from './fx-util.js?v=20261231d';
import { initHeroGL } from './in-gl.js?v=20261231d';
import { initOpening } from './in-open.js?v=20261231d';


export function initFx() {
  const file = location.pathname.split('/').pop() || 'index.html';
  if (file.startsWith('faq')) return;
  initSectionMap();          // useful with motion off too
  if (reducedMotion) return;
  initHeroGL();
  initOpening();
  initSignalBands();
  initDust();
  initSectionNumbers();
  initHalftone();
  initCtaFill();
}

/* ---------- signal bands: dot-matrix pulse strips between sections ---------- */
function initSignalBands() {
  const body = document.querySelector('.in-body');
  if (!body) return;
  const kids = [...body.children].filter((el) => !el.matches('.in-strip, script, .fx-band, .fx-open, .pin-spacer'));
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
  const imgs = [...document.querySelectorAll('.in-body img')].filter((img) => !img.closest('.in-cta, .ar-next, .nx-mp, .fx-open'));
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
