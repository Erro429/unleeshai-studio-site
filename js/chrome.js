/* KORVANE: shared chrome: header, menu overlay, footer, preloader, transition layer */
import { icon } from './icons.js';
import { stopScroll, startScroll, reducedMotion, seenPreloader, markPreloaderSeen, makeRoll, lenis } from './core.js';

export const BRAND = 'KORVANE';
export const EMAIL = 'hello@unleeshai.com';
export const CITY = 'Remote';

const PAGES = {
  home:    { file: '/',        name: 'HOME',    sub: 'Custom websites, built to be found.' },
  about:   { file: 'about',        name: 'ABOUT',   sub: 'Websites, Search & Conversion' },
  work:    { file: 'work',         name: 'WORK',    sub: 'Live client builds and concept flagships.' },
  project: { file: 'work_cont',    name: 'PROJECT', sub: 'Studio concept project' },
  lab:     { file: 'lab',          name: 'LABS',    sub: 'Motion and AI visual experiments.' },
  contact: { file: 'contact',      name: 'CONTACT', sub: 'ABOUT A WEBSITE THAT GETS FOUND' },
  blog:    { file: 'blog',         name: 'JOURNAL', sub: 'Answers on web design, SEO and AI search.' },
  article: { file: 'journal',      name: 'ENTRY',   sub: 'Journal entry' },
  services: { file: 'services',    name: 'SERVICES', sub: 'What we build and how we grow it.' },
  service: { file: 'service',      name: 'SERVICE', sub: 'Scope, pricing and answers.' },
};

/* one page per service, generated from tools/services.json (keep in step with its slugs) */
const SERVICE_FILES = ['website-design', 'landing-page-design', 'seo-services', 'aeo-ai-seo',
  'sales-funnels', 'blog-writing', 'website-optimization', 'traffic-generation'];

/* which page key a link points at (data-driven pages share a prefix) */
function keyForHref(href) {
  const file = href.split('#')[0].split('?')[0];
  const direct = Object.keys(PAGES).find((k) => PAGES[k].file === file);
  if (direct) return direct;
  if (file.startsWith('work_')) return 'project';
  if (file.startsWith('journal_')) return 'article';
  if (SERVICE_FILES.includes(file)) return 'service';
  return 'home';
}

const NAV = [
  { label: '( Index )',     word: 'HOME',    href: '/',   imgs: ['V07', 'V08'] },
  { label: '( Studio )',    word: 'ABOUT',   href: 'about',   imgs: ['V09', 'V10'] },
  { label: '( Offer )',     word: 'SERVICES', href: 'services', imgs: ['V37', 'V38'] },
  { label: '( Archive )',   word: 'WORK',    href: 'work',    imgs: ['V11', 'V12'] },
  { label: '( Prototype )', word: 'LABS',    href: 'lab',     imgs: ['V13', 'V14'] },
  { label: '( Dialogue )',  word: 'CONTACT', href: 'contact', imgs: ['V15', 'V16'] },
];

export function pageKey() { return document.body.dataset.page || 'home'; }

/* ---------------- header ---------------- */
export function mountHeader() {
  const header = document.createElement('header');
  header.className = 'site-header';
  header.innerHTML = `
    <div class="h-bar">
      <a class="h-logo" href="/" aria-label="${BRAND} home"><i class="h-mark" aria-hidden="true"></i>${BRAND}</a>
      <nav class="h-links" aria-label="Primary">
        <span class="h-glide" aria-hidden="true"></span>
        <a href="services">Services</a>
        <a href="work">Work</a>
        <a href="/#pricing">Pricing</a>
        <a href="about">About</a>
      </nav>
      <a class="h-cta" href="contact#brief"><span class="h-cta-l">Start a project</span><span class="h-cta-s">Contact</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg></a>
      <button class="h-burger" aria-label="Open menu" aria-expanded="false"><span></span><span></span></button>
    </div>`;
  document.body.prepend(header);
  initHeaderLinks(header);
  initHeaderScroll(header);
  // keyboard users jump past the header and menu straight to the page
  const main = document.querySelector('main');
  if (main) {
    main.id ||= 'main';
    main.tabIndex = -1;
    document.body.insertAdjacentHTML('afterbegin', `<a class="skip-link" href="#${main.id}">Skip to content</a>`);
    // smooth scroll swallows the jump, so move focus ourselves
    document.querySelector('.skip-link').addEventListener('click', (e) => {
      e.preventDefault();
      if (window._lenis) window._lenis.scrollTo(main, { immediate: true }); else main.scrollIntoView();
      main.focus({ preventScroll: true });
    });
  }
}

/* current page gets aria-current; a soft pill glides to the hovered link and rests on the current one */
function initHeaderLinks(header) {
  const nav = header.querySelector('.h-links');
  const glide = nav.querySelector('.h-glide');
  const links = [...nav.querySelectorAll('a')];
  let current = null;
  const markCurrent = () => {
    const here = location.pathname.split('/').pop() || '/';
    current = links.find((a) => a.getAttribute('href') === here) || null;
    links.forEach((a) => (a === current ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  };
  markCurrent();
  const moveTo = (a) => {
    if (!a) { glide.style.opacity = '0'; return; }
    glide.style.width = `${a.offsetWidth}px`;
    glide.style.transform = `translateX(${a.offsetLeft}px)`;
    glide.style.opacity = '1';
  };
  links.forEach((a) => {
    a.addEventListener('mouseenter', () => moveTo(a));
    a.addEventListener('focus', () => moveTo(a));
  });
  nav.addEventListener('mouseleave', () => moveTo(current));
  nav.addEventListener('focusout', (e) => { if (!nav.contains(e.relatedTarget)) moveTo(current); });
  // fonts change link widths, so place the resting pill once they are in
  document.fonts.ready.then(() => { glide.classList.add('no-anim'); moveTo(current); requestAnimationFrame(() => glide.classList.remove('no-anim')); });
  // page transitions swap the content without a reload, so follow them
  document.addEventListener('transition:enter', () => { markCurrent(); moveTo(current); });
}

/* tuck the bar away while reading down, bring it back on any scroll up */
function initHeaderScroll(header) {
  let last = window.scrollY;
  let ticking = false;
  const update = () => {
    ticking = false;
    const y = window.scrollY;
    const menuOpen = document.querySelector('.h-burger.is-open');
    const hide = y > 240 && y > last + 2 && !menuOpen && !header.contains(document.activeElement);
    if (hide) header.classList.add('is-tucked');
    else if (y < last - 2 || y <= 240 || menuOpen) header.classList.remove('is-tucked');
    header.classList.toggle('is-scrolled', y > 24);
    last = y;
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  header.addEventListener('focusin', () => header.classList.remove('is-tucked'));
  update();
}

/* ---------------- menu overlay ---------------- */
export function mountMenu() {
  const overlay = document.createElement('div');
  overlay.className = 'menu-overlay';
  overlay.innerHTML = `
    <nav class="menu-nav" aria-label="Main">
      <ul>
        ${NAV.map((n, i) => `
          <li data-idx="${i}">
            <a href="${n.href}">
              <span class="m-label">${n.label}</span>
              <span class="m-word" data-roll>${n.word}</span>
            </a>
          </li>`).join('')}
      </ul>
    </nav>
    <aside class="menu-side">
      <div class="ms-words">DESIGN<br><span class="mono ink-2" style="font-stretch:100%;font-weight:400">( Web · SEO · AEO )</span><br>SELLS</div>
      <div class="ms-lists">
        <ul><li><a href="website-design">Custom Websites</a></li><li><a href="landing-page-design">Landing Pages</a></li><li><a href="sales-funnels">Sales Funnels</a></li><li><a href="website-optimization">Website Optimization</a></li></ul>
        <ul><li><a href="seo-services">SEO</a></li><li><a href="aeo-ai-seo">AEO and AIO</a></li><li><a href="blog-writing">Blog Writing</a></li><li><a href="traffic-generation">Traffic Generation</a></li></ul>
      </div>
      <div class="ms-links">
        <a href="about" data-roll>About</a><a href="services" data-roll>Services</a><a href="work" data-roll>Work</a>
        <a href="lab" data-roll>Labs</a><a href="blog" data-roll>Blog</a><a href="faq" data-roll>FAQ</a>
        <a href="contact" data-roll>Contact</a>
      </div>
      <div class="ms-chips">
        <span class="chip">( Hand-Coded Builds )</span><span class="chip">( No Templates )</span>
        <span class="chip">( Search and AI Ready )</span><span class="chip">( Built in Days )</span>
      </div>
      <p class="ms-tagline">Websites that look expensive and get found.<br>Built to turn visitors into customers.<br>Fast, lean, fairly priced.</p>
      <a class="mono" href="#" data-email>&nbsp;</a>
      <div class="ms-foot">
        <span>${BRAND} Studio 2026©</span>
        <span><a href="work">Work</a>&ensp;<a href="blog">Journal</a>&ensp;<a href="contact">Contact</a></span>
      </div>
    </aside>`;
  document.body.appendChild(overlay);

  // obfuscated email
  const em = overlay.querySelector('[data-email]');
  const addr = ['hello', 'unleeshai.com'].join('@');
  em.textContent = addr;
  em.href = 'mailto:' + addr;

  // preview images
  const pvA = document.createElement('div');
  pvA.className = 'menu-preview a';
  pvA.innerHTML = '<img alt="">';
  const pvB = document.createElement('div');
  pvB.className = 'menu-preview b';
  pvB.innerHTML = '<img alt="">';
  document.body.append(pvA, pvB);

  const xA = gsap.quickTo(pvA, 'x', { duration: 0.6, ease: 'power3' });
  const yA = gsap.quickTo(pvA, 'y', { duration: 0.6, ease: 'power3' });
  const xB = gsap.quickTo(pvB, 'x', { duration: 0.6, ease: 'power3' });
  const yB = gsap.quickTo(pvB, 'y', { duration: 0.6, ease: 'power3' });

  overlay.querySelectorAll('.menu-nav li').forEach((li) => {
    const n = NAV[+li.dataset.idx];
    li.addEventListener('mouseenter', () => {
      pvA.querySelector('img').src = `assets/img/${n.imgs[0]}.webp?v=2`;
      pvB.querySelector('img').src = `assets/img/${n.imgs[1]}.webp?v=2`;
      gsap.to([pvA, pvB], { opacity: 1, scale: 1, duration: 0.3 });
    });
    li.addEventListener('mouseleave', () => {
      gsap.to([pvA, pvB], { opacity: 0, scale: 0.9, duration: 0.3 });
    });
  });
  overlay.addEventListener('mousemove', (e) => {
    xA(e.clientX + 40); yA(e.clientY - 20 - 170);
    xB(e.clientX + 220); yB(e.clientY + 60 - 170);
  });

  // open / close
  const burger = document.querySelector('.h-burger');
  let open = false;
  const items = overlay.querySelectorAll('.menu-nav li');

  function openMenu() {
    open = true;
    overlay.classList.add('is-open');
    burger.classList.add('is-open');
    burger.setAttribute('aria-expanded', 'true');
    stopScroll();
    gsap.fromTo(overlay, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'power4.inOut' });
    gsap.fromTo(items, { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, stagger: 0.07, delay: 0.4, ease: 'expo.out' });
  }
  function closeMenu() {
    open = false;
    burger.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    gsap.to(overlay, {
      clipPath: 'inset(0 0 100% 0)', duration: 0.8, ease: 'power4.inOut',
      onComplete: () => { overlay.classList.remove('is-open'); startScroll(); },
    });
    gsap.to([pvA, pvB], { opacity: 0, duration: 0.2 });
  }
  burger.addEventListener('click', () => (open ? closeMenu() : openMenu()));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) closeMenu(); });
  overlay.querySelectorAll('a[href]').forEach((a) => a.addEventListener('click', () => { if (open) closeMenu(); }));
}

/* ---------------- footer ---------------- */
export function mountFooter() {
  const key = pageKey();
  if (document.body.dataset.noFooter !== undefined && key === 'project') return;

  const isHome = key === 'home';
  const isContact = key === 'contact';
  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  footer.innerHTML = `
    <video class="f-video" data-src="assets/video/V34.mp4?v=2" muted loop playsinline preload="none"></video>
    <div class="f-inner">
      ${isHome ? `
      <div class="f-meta">
        <p>Custom Web Studio</p>
        <p>Websites · SEO · AI Search</p>
        <p>Est. 2026 · ${CITY}</p>
        <p class="f-para" data-reveal-lines>We build custom websites for businesses that refuse to look ordinary, then do the work that gets them found: SEO, AI search, content and funnels, all tuned to turn attention into customers.</p>
      </div>` : ''}
      <div class="f-big">
        <a class="f-email display" href="mailto:${EMAIL}" data-reveal-lines>${EMAIL}</a>
        <p class="f-addr mono ink-2">Remote studio, serving clients across the US</p>
      </div>
      <div class="f-grid">
        <div class="f-social mono">
          <a href="services" data-roll>services</a>
          <a href="work" data-roll>work</a>
          <a href="about" data-roll>about</a>
          <a href="contact" data-roll>contact</a>
          <a href="blog" data-roll>blog</a>
          <a href="faq" data-roll>faq</a>
        </div>
      </div>
    </div>
    <div class="f-plate">
      <span class="fp-mark" aria-hidden="true">©</span>
      <div class="fp-legal mono-s">
        <span>${BRAND}</span>
        <span>© 2026 ${BRAND}. All rights reserved.</span>
      </div>
      <span class="fp-word" aria-hidden="true">${BRAND}<i class="dot"></i></span>
    </div>`;
  document.querySelector('main').after(footer);
  const fv = footer.querySelector('.f-video');
  new IntersectionObserver(([entry], io) => {
    if (!entry.isIntersecting) return;
    io.disconnect();
    fv.src = fv.dataset.src;
    fv.play().catch(() => {}); // autoplay can be refused; the footer still reads without it
  }, { rootMargin: '1200px 0px' }).observe(footer);
}

/* ---------------- back to top ---------------- */
export function mountBackTop() {
  const btn = document.createElement('button');
  btn.className = 'back-top';
  btn.setAttribute('aria-label', 'Back to top');
  btn.innerHTML = icon('up');
  document.body.appendChild(btn);
}

/* ---------------- preloader ---------------- */
export function mountPreloader(onDone) {
  const key = pageKey();
  const meta = PAGES[key] || PAGES.home;
  const short = seenPreloader();

  const pl = document.createElement('div');
  pl.className = 'preloader';
  const letters = BRAND.split('');
  // the second E (index 4) becomes the video letter
  const wordHTML = letters.map((ch, i) =>
    i === 4
      ? `<span class="pl-letter is-video"><video src="${matchMedia('(max-width: 767px)').matches ? 'assets/video/V01-m.mp4' : 'assets/video/V01.mp4?v=2'}" autoplay muted loop playsinline></video></span>`
      : `<span class="pl-letter"><span>${ch}</span></span>`
  ).join('');

  pl.innerHTML = `
    <div class="pl-corner pl-tl tabular">[ <span class="pl-count">00</span> ]</div>
    <div class="pl-corner pl-tc">${BRAND}</div>
    <div class="pl-corner pl-tr">${(location.pathname.split('/').pop() || meta.file)}</div>
    <div class="pl-word">${wordHTML}</div>
    <div class="pl-corner pl-bl">
      <p>${BRAND} WEB STUDIO</p>
      <p>${meta.name}</p>
      <p>${meta.sub}</p>
    </div>
    <div class="pl-corner pl-br">
      <p>Websites / Search / Conversion</p>
      <p>2026</p>
    </div>`;
  document.body.appendChild(pl);
  stopScroll();
  document.dispatchEvent(new CustomEvent('preloader:mounted', { detail: pl }));   // nx-chrome hook

  const finish = () => {
    markPreloaderSeen();
    pl.remove();
    startScroll();
    document.body.classList.add('pl-done');
    document.dispatchEvent(new CustomEvent('preloader:done'));
    onDone && onDone();
  };

  if (reducedMotion) {
    setTimeout(() => { gsap.to(pl, { opacity: 0, duration: 0.4, onComplete: finish }); }, 400);
    return;
  }

  const countEl = pl.querySelector('.pl-count');
  const letterEls = pl.querySelectorAll('.pl-letter > span, .pl-letter.is-video');
  const corners = pl.querySelectorAll('.pl-corner');
  const main = document.querySelector('main');
  gsap.set(main, { scale: 1.04, opacity: 0.6, transformOrigin: '50% 0%' });

  const dur = short ? 0.5 : 2.0;
  const tl = gsap.timeline();
  tl.from(corners, { opacity: 0, duration: 0.4 }, 0)
    .from(letterEls, { yPercent: 100, duration: 0.8, ease: 'expo.out', stagger: 0.018 * 6 }, 0.2);
  const counter = { v: 0 };
  tl.to(counter, {
    v: 100, duration: dur, ease: 'power2.inOut',
    onUpdate: () => { countEl.textContent = String(Math.round(counter.v)).padStart(2, '0'); },
  }, 0.3);
  tl.to(letterEls, { yPercent: -100, duration: 0.6, ease: 'expo.in', stagger: 0.02 }, short ? '+=0' : '+=0.2')
    .to(pl, { clipPath: 'inset(0 0 100% 0)', duration: 1, ease: 'power4.inOut' })
    .to(main, { scale: 1, opacity: 1, duration: 1, ease: 'power4.inOut' }, '<')
    // a leftover transform on <main> would break position:fixed pinning inside it
    .set(main, { clearProps: 'transform,opacity' })
    .call(() => ScrollTrigger.refresh())
    .call(finish);
}

/* ---------------- transition layer ---------------- */
let navigating = false;

export function mountTransitions(reinit) {
  const layer = document.createElement('div');
  layer.className = 'transition-layer';
  layer.innerHTML = '<p class="tl-caption"></p>';
  document.body.appendChild(layer);
  const caption = layer.querySelector('.tl-caption');

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || navigating) return;
    const href = a.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('http') || a.target === '_blank') return;
    e.preventDefault();
    navigate(href);
  });

  window.addEventListener('popstate', () => location.reload());
  // a page restored from the back/forward cache keeps the curtain as it was when we left (e.g. after the full-load fallback)
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    navigating = false;
    layer.classList.remove('is-open');
    gsap.set(layer, { clipPath: 'inset(100% 0 0 0)' });
    layer.style.visibility = 'hidden';
  });

  async function navigate(href) {
    navigating = true;
    const from = (PAGES[pageKey()] || PAGES.home).name.toLowerCase();
    const toKey = keyForHref(href);
    caption.textContent = `${BRAND} · ${PAGES[toKey].name}`;

    layer.classList.add('is-open');
    layer.style.visibility = 'visible';
    document.dispatchEvent(new CustomEvent('transition:leave'));   // nx pixel grid hook
    await gsap.fromTo(layer, { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'power4.inOut' });

    try {
      const res = await fetch(href);
      if (!res.ok) throw new Error(res.status);
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const newMain = doc.querySelector('main');
      const oldMain = document.querySelector('main');

      // the target page's own stylesheets must be in place before its main is shown
      await loadStylesheets(doc);
      await loadScripts(doc);   // e.g. three.js, which only the home page links

      ScrollTrigger.getAll().forEach((st) => st.kill());
      document.querySelector('.site-footer')?.remove();
      // transient overlays the leaving page appended to <body>
      document.querySelectorAll('.in-preview, .sector-preview, .view-pill, .lightbox, .ct-modal').forEach((n) => n.remove());
      document.body.classList.remove('cursor-hot');
      oldMain.replaceWith(newMain);
      document.body.dataset.page = doc.body.dataset.page || 'home';
      if (doc.body.dataset.noFooter !== undefined) document.body.dataset.noFooter = '';
      else delete document.body.dataset.noFooter;
      document.title = doc.title;
      history.pushState({}, '', href);
      (lenis ? lenis.scrollTo(0, { immediate: true }) : window.scrollTo(0, 0));

      mountFooter();
      reinit && reinit();
      ScrollTrigger.refresh();

      document.dispatchEvent(new CustomEvent('transition:enter'));   // nx pixel grid hook
      await gsap.to(layer, { clipPath: 'inset(0 0 100% 0)', duration: 1, ease: 'power4.inOut', delay: 0.15 });
      layer.style.visibility = 'hidden';
    } catch {
      location.href = href; // graceful fallback (e.g. file:// fetch restrictions)
    }
    navigating = false;
  }
}

/* append any stylesheet the fetched document links that this one does not have yet */
function loadStylesheets(doc) {
  const have = new Set([...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.getAttribute('href')));
  const missing = [...doc.querySelectorAll('link[rel="stylesheet"]')].filter((l) => !have.has(l.getAttribute('href')));
  return Promise.all(missing.map((l) => new Promise((resolve) => {
    const el = document.createElement('link');
    el.rel = 'stylesheet';
    el.href = l.getAttribute('href');
    el.onload = el.onerror = resolve;
    document.head.appendChild(el);
  })));
}

/* load, in order, any classic script the fetched document links that this one does not have yet */
async function loadScripts(doc) {
  const have = new Set([...document.querySelectorAll('script[src]')].map((s) => s.getAttribute('src')));
  for (const s of doc.querySelectorAll('script[src]:not([type="module"])')) {
    const src = s.getAttribute('src');
    if (have.has(src)) continue;
    await new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = src;
      el.onload = resolve;
      el.onerror = () => reject(new Error('script failed: ' + src)); // navigate() falls back to a full page load
      document.head.appendChild(el);
    });
  }
}

/* helper for pages: mount everything shared */
export function mountChrome() {
  mountHeader();
  mountMenu();
  mountFooter();
  mountBackTop();
  document.querySelectorAll('[data-roll]').forEach(makeRoll);
  document.body.classList.add('chrome-ready');
}
