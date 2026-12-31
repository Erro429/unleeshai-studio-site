/* KORVANE: bootstrap: chrome + per-page init */
import {
  initSmoothScroll, initReveals, initRolls, initCounters, initStatus,
  initCursorDot, initBackTop, initScrollInd,
  initProgressBar, initGrain, initMagnetic,
} from './core.js';
import { mountChrome, mountPreloader, mountTransitions, pageKey } from './chrome.js?v=20261231c';
import { initMarquees } from './marquee.js';

gsap.registerPlugin(ScrollTrigger, Flip);

const pageInits = {
  home: () => import('./page-home.js?v=20261231c').then((m) => m.init()),
  about: () => import('./page-about.js?v=20261231c').then((m) => m.init()),
  work: () => import('./page-work.js?v=20261231c').then((m) => m.init()),
  project: () => import('./page-project.js?v=20261231c').then((m) => m.init()),
  lab: () => import('./page-lab.js?v=20261231c').then((m) => m.init()),
  contact: () => import('./page-contact.js?v=20261231c').then((m) => m.init()),
  blog: () => import('./page-blog.js?v=20261231c').then((m) => m.init()),
  article: () => import('./page-article.js?v=20261231c').then((m) => m.init()),
  services: () => import('./page-blog.js?v=20261231c').then((m) => m.init()),    // services index shares the journal index layout
  service: () => import('./page-article.js?v=20261231c').then((m) => m.init()),  // one service shares the journal entry layout
  ndhome: () => import('./nd-home.js?v=20261231c').then((m) => m.init()),
};

function initPage() {
  initRolls();
  initReveals();
  initCounters();
  initStatus();
  initMarquees();
  initScrollInd();
  initBackTop();
  initMagnetic('.hero-prev, .hero-next, .h-mail, .h-burger, .back-top, .cf-submit, .hx-social a, .f-social a, .pj-pager a, .ar-pager a, .wk-toggle button, .bs-form button, .lb-close, .lb-prev, .lb-next');
  const key = pageKey();
  const fn = pageInits[key];
  const page = fn ? fn().catch((e) => console.error('page init failed', e)) : Promise.resolve();
  // NUDOT brief blocks + global additions (js/nx-*.js), layered after the approved init
  // ndhome = Nudot-exact rebuild: owns its own sections, no seams layer
  const nx = import('./nx-index.js?v=20261231c').then((m) => m.init()).catch((e) => console.error('nx init failed', e));
  // seams: section dissolves + ground plane, mounted once every pin exists
  if (key === 'home') {
    Promise.all([page, nx])
      .then(() => import('./seams.js?v=20261231c')).then((m) => m.initSeams())
      .catch((e) => console.error('seams init failed', e));
  } else {
    document.querySelectorAll('.page-ground').forEach((g) => g.remove());
  }
}

initSmoothScroll();
mountChrome();
mountTransitions(initPage);
initProgressBar();
initGrain();
initCursorDot();
mountPreloader(() => {});
initPage();
