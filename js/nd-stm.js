/* nd-stm: scattered keyword labels and dotted U-N-L-E-E-S-H letters that scramble in as they
   enter, Flip between two layout slots on a scrub, and the whole layer eases back on exit.
   Numbers follow the reference: scramble 1s (letters 2.5s, status lines instant),
   Flip scrub windows bottom-10% -> center -> top, exit scrub 0.35 over 'bottom bottom'..'bottom top'. */

const SCRAMBLE_CHARS = 'upperAndLowerCase';
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function scramble(el) {
  const dur = el.dataset.scramble !== undefined ? parseFloat(el.dataset.scramble) : 1;
  gsap.killTweensOf(el);
  gsap.fromTo(el,
    { scrambleText: { text: '', chars: '' } },
    { scrambleText: { text: el.dataset.text, chars: SCRAMBLE_CHARS, revealDelay: 0 }, duration: dur });
}

function flipBetweenSlots(el) {
  const home = [...el.classList].find((c) => c.startsWith('nd-stm-pos-'));
  const alt = el.dataset.alt;
  if (!home || !alt || home === alt) return;
  const ease = el.dataset.flipEase || 'expo.inOut';

  el.classList.replace(home, alt);
  const altState = Flip.getState(el, { props: 'opacity, filter, width' });
  el.classList.replace(alt, home);

  // home -> alt while rising to the centre, alt -> home while leaving the top
  Flip.to(altState, {
    ease,
    scrollTrigger: { trigger: el, start: 'clamp(bottom bottom-=10%)', end: 'clamp(center center)', scrub: true },
  });
  Flip.from(altState, {
    ease,
    scrollTrigger: { trigger: el, start: 'clamp(center center)', end: 'clamp(top top)', scrub: true },
  });
}

export function init(root) {
  const content = root.querySelector('.nd-stm-content');
  const els = [...root.querySelectorAll('.nd-stm-el')];
  if (!content || !els.length) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = window.matchMedia('(max-width: 768px)').matches;
  if (reduced || mobile) return; // static final layout

  gsap.registerPlugin(ScrollTrigger, Flip, ScrambleTextPlugin);
  els.forEach((el) => { el.dataset.text = el.textContent; });

  els.forEach((el) => ScrollTrigger.create({
    trigger: el,
    start: 'top bottom',
    end: 'bottom top',
    onEnter: () => scramble(el),
    onEnterBack: () => scramble(el),
  }));

  els.forEach(flipBetweenSlots);

  ScrollTrigger.create({
    trigger: root,
    start: 'bottom bottom',
    end: 'bottom top',
    scrub: 0.35,
    onUpdate: (self) => {
      const e = easeInOutCubic(self.progress);
      gsap.set(content, { scale: 1 - e * 0.04, y: -e * 18, opacity: 1 - e * 0.78, force3D: true });
    },
  });
}
