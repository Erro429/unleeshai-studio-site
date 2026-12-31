/* KORVANE: internal-page graphics, in the home page's language (dot-matrix, dust, light)
   but built as their own pieces. FAQ pages opt out by file name.
   - hero dot panel: an LED grid over the hero plate, lit by the pointer or a slow scan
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
  initHeroPanel();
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

/* ---------- hero: LED dot panel ---------- */
function initHeroPanel() {
  const hero = document.querySelector('.in-hero');
  if (!hero) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'fx-panel';
  canvas.setAttribute('aria-hidden', 'true');
  const scrim = hero.querySelector('.in-scrim');
  (scrim || hero.firstElementChild).after(canvas);

  const CELL = 16;
  let ctx; let W = 0; let H = 0;
  const resize = () => { W = hero.clientWidth; H = hero.clientHeight; ctx = fitCanvas(canvas, W, H); };
  resize();
  new ResizeObserver(resize).observe(hero);

  const ptr = { x: -9999, y: -9999, tx: -9999, ty: -9999, on: false };
  if (FINE) {
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      ptr.tx = e.clientX - r.left; ptr.ty = e.clientY - r.top;
      if (!ptr.on) { ptr.x = ptr.tx; ptr.y = ptr.ty; ptr.on = true; }
    });
    hero.addEventListener('pointerleave', () => { ptr.on = false; });
  }

  let glow = 0;   // eases between scan mode and pointer mode
  loopWhileVisible(hero, (t) => {
    if (scrollY > H * 1.05) return;   // the sticky hero is fully covered by the body
    ptr.x += (ptr.tx - ptr.x) * 0.12;
    ptr.y += (ptr.ty - ptr.y) * 0.12;
    glow += ((ptr.on ? 1 : 0) - glow) * 0.06;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    const scanX = ((t * 0.00006) % 1.4 - 0.2) * W;   // a soft vertical band crossing every ~23s
    const R = 190;
    for (let y = CELL / 2; y < H; y += CELL) {
      for (let x = CELL / 2; x < W; x += CELL) {
        const dx = x - ptr.x; const dy = y - ptr.y;
        const lit = glow * Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / R);
        const scan = (1 - glow) * Math.max(0, 1 - Math.abs(x - scanX) / 140) * (0.55 + 0.45 * Math.sin(y * 0.05 + t * 0.002));
        const a = Math.max(lit, scan * 0.6);
        if (a < 0.03) continue;
        ctx.globalAlpha = a * 0.55;
        ctx.beginPath();
        ctx.arc(x, y, 0.6 + a * 2.2, 0, 6.2832);
        ctx.fill();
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

  const N = FINE ? 70 : 32;
  const motes = Array.from({ length: N }, () => ({
    x: Math.random() * W, y: Math.random() * H,
    r: 0.5 + Math.random() * 1.3, a: 0.12 + Math.random() * 0.4,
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
