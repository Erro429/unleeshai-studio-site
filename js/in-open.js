/* KORVANE: the internal pages' opening chapter, pinned right after the hero.
   One smoothed scroll value drives it (lerp on top of Lenis, like the home tunnel):
   (progress starts as the chapter rises over the hero, so it is never an empty panel)
   0 to 0.26    the page word flies in from depth as giant dot-matrix letters
   0.26 to 0.4  a card wipes open in the middle, the page's keywords fade in on a 3D orbit
   0.34 to 0.84 the orbit turns; the word passing the front is focused and the card
                swaps to that word's image
   0.84 to 1    the card flies at the viewer, the orbit opens out and the page begins
   Words and images come from the page itself, topped up with studio defaults. */
import { clamp01, FINE } from './fx-util.js?v=20261231d';

const LERP = 0.1;
const DEFAULT_WORDS = ['Hand-coded', 'No templates', 'Fixed quote', 'Search ready', 'AI answers',
  'Fast on phones', 'You own the code', 'Clean structure', 'Real copy', 'Clear next step'];
const STILLS = ['V09', 'V10', 'V11', 'V12', 'V13', 'V14', 'V15', 'V16'].map((v) => `assets/img/${v}.webp?v=2`);
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const span = (p, a, b) => clamp01((p - a) / (b - a));
const SMALL = () => innerWidth < 768;

function pageWord() {
  const hero = document.querySelector('.in-hero');
  const inWord = hero?.querySelector('.in-word');
  if (inWord) return inWord.textContent.trim();
  const chip = hero?.querySelector('.chip')?.textContent.replace(/[()]/g, '').trim();
  if (chip && chip.length <= 14) return chip;
  const h1 = hero?.querySelector('h1')?.textContent.trim().split(/\s+/) || [];
  return (h1.slice(0, 2).join(' ').length <= 14 ? h1.slice(0, 2) : h1.slice(0, 1)).join(' ') || 'KORVANE';
}

function pageWords() {
  const pick = (sel) => [...document.querySelectorAll(sel)].map((e) => e.textContent.replace(/[()]/g, '').trim());
  const found = [...pick('.ar-aside .cs-chips li'), ...pick('.in-hero .in-lists li'), ...pick('.ar-aside .chip'), ...pick('.in-hero .in-mid li')];
  const seen = new Set();
  const out = [];
  [...found, ...DEFAULT_WORDS].forEach((w) => {
    const key = w.toLowerCase();
    if (!w || w.length > (SMALL() ? 16 : 24) || seen.has(key)) return;
    seen.add(key);
    out.push(w);
  });
  return out.slice(0, SMALL() ? 7 : 10);
}

function pageImages() {
  const own = [...document.querySelectorAll('.in-body img, .in-hero .in-plate img')]
    .filter((img) => !img.closest('.in-cta, .ar-next, .fx-open'))
    .map((img) => img.currentSrc || img.src).filter(Boolean);
  return [...new Set([...own, ...STILLS])].slice(0, 8);
}

export function initOpening() {
  const body = document.querySelector('.in-body');
  if (!body || !document.querySelector('.in-hero')) return;

  const word = pageWord().toUpperCase();
  const words = pageWords();
  const imgs = pageImages();
  const sec = document.createElement('section');
  sec.className = 'fx-open';
  sec.setAttribute('aria-hidden', 'true');   // decorative: every word here is also on the page
  sec.innerHTML = `
    <div class="fx-open-word">${[...word].map((c) => `<span>${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</div>
    <div class="fx-open-stage">
      <div class="fx-open-ring">${words.map(() => '<span class="fx-open-w"></span>').join('')}</div>
      <figure class="fx-open-card"><img alt="" class="is-on"><img alt=""></figure>
    </div>
    <div class="fx-open-meta"><span class="fx-open-n">01 / ${String(words.length).padStart(2, '0')}</span><span class="fx-open-label"></span></div>
    <div class="fx-open-hint">( Scroll )</div>`;
  sec.querySelectorAll('.fx-open-w').forEach((el, i) => { el.textContent = words[i]; });
  body.prepend(sec);
  sec.style.setProperty('--len', word.length);

  const letters = [...sec.querySelectorAll('.fx-open-word span')];
  const wordsEl = [...sec.querySelectorAll('.fx-open-w')];
  const card = sec.querySelector('.fx-open-card');
  const [imgA, imgB] = card.querySelectorAll('img');
  const nEl = sec.querySelector('.fx-open-n');
  const labelEl = sec.querySelector('.fx-open-label');
  const hint = sec.querySelector('.fx-open-hint');
  imgA.src = imgs[0];
  imgs.slice(1).forEach((src) => { new Image().src = src; });   // warm the swaps

  const N = words.length;
  let target = 0; let cur = 0; let focus = -1; let front = imgA; let R = 0; let RY = 0;
  // the orbit is tilted: the front word passes just under the card, the back ones behind its top
  const measure = () => { R = Math.min(innerWidth * (SMALL() ? 0.3 : 0.34), 560); RY = card.offsetHeight / 2 + 34; };
  measure();
  addEventListener('resize', measure);

  const setFocus = (i) => {
    if (i === focus) return;
    focus = i;
    wordsEl.forEach((el, k) => el.classList.toggle('is-focus', k === i));
    nEl.textContent = `${String(i + 1).padStart(2, '0')} / ${String(N).padStart(2, '0')}`;
    labelEl.textContent = words[i];
    const back = front === imgA ? imgB : imgA;
    back.src = imgs[i % imgs.length];
    back.classList.add('is-on'); front.classList.remove('is-on');
    front = back;
  };

  const render = (p) => {
    // 1. dot-matrix word flies in, then sinks to a backdrop
    const sink = span(p, 0.3, 0.4);
    letters.forEach((l, i) => {
      const k = ease(span(p, 0.03 + i * 0.016, 0.16 + i * 0.016));
      l.style.transform = `translate3d(0, ${(1 - k) * 35}%, ${(1 - k) * -900}px) rotateX(${(1 - k) * 70}deg)`;
      l.style.opacity = (k * (1 - sink * 0.86)).toFixed(3);
    });
    // 2. card wipes open; 4. flies at the viewer
    const open = ease(span(p, 0.26, 0.4));
    const out = ease(span(p, 0.84, 1));
    const inset = (1 - open) * 50;
    card.style.clipPath = `inset(${inset}% ${inset * 0.6}% ${inset}% ${inset * 0.6}% round 14px)`;
    card.style.transform = `translate(-50%, -50%) rotateX(${(1 - open) * 24}deg) scale(${0.85 + open * 0.15 + out * 2.6})`;
    card.style.opacity = (1 - span(p, 0.93, 1)).toFixed(3);
    // 3. keyword orbit
    const show = span(p, 0.3, 0.4) * (1 - out);
    const turn = span(p, 0.34, 0.84);
    const rot = turn * ((N - 1) / N) * Math.PI * 2;
    const radius = R * (1 + out * 1.6);
    wordsEl.forEach((el, i) => {
      const a = (i / N) * Math.PI * 2 - rot;
      const x = Math.sin(a) * radius;
      const z = Math.cos(a) * radius * 0.5;   // flatter depth keeps the near word on screen
      const y = Math.cos(a) * RY * (1 + out);
      const depth = (Math.cos(a) + 1) / 2;         // 1 at the front, 0 at the back
      el.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px)`;
      el.style.opacity = (show * (0.12 + depth * 0.88)).toFixed(3);
    });
    setFocus(Math.round((rot / (Math.PI * 2)) * N) % N);
    hint.style.opacity = (span(p, 0.2, 0.28) * (1 - span(p, 0.4, 0.46))).toFixed(3);
  };
  render(0);

  const hold = () => innerHeight * (FINE ? 2.6 : 1.8);
  ScrollTrigger.create({ trigger: sec, start: 'top top', end: () => `+=${hold()}`, pin: true, anticipatePin: 1 });
  ScrollTrigger.create({
    trigger: sec, start: 'top bottom', end: () => `+=${innerHeight + hold()}`,
    onUpdate: (self) => { target = self.progress; },
  });
  gsap.ticker.add(() => {
    if (Math.abs(target - cur) < 0.0005) return;
    cur += (target - cur) * LERP;
    render(cur);
  });
  ScrollTrigger.refresh();
}
