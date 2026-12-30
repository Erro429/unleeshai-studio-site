/* Live client builds: a vertical grid of builds with scroll motion.
   Also exports the shared motion the guide section uses: fade-ups, masked title lines, scrambled labels. */
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function reveal(root) {
  if (reduced() || !('IntersectionObserver' in window)) return;
  root.classList.add('nd-x-anim'); // without this class (no JS, reduced motion) everything is simply visible
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px' });
  root.querySelectorAll('[data-nd-in]').forEach((el) => io.observe(el));
  titles(root);
  labels(root);
}

/* section titles: each <br> line slides up out of its own mask */
function titles(root) {
  root.querySelectorAll('.nd-x-title').forEach((el) => {
    el.removeAttribute('data-nd-in');
    el.classList.remove('is-in');
    const lines = el.innerHTML.split(/<br\s*\/?>/i);
    el.innerHTML = lines.map((l) => `<span class="nd-x-line"><span>${l.trim()}</span></span>`).join('');
    gsap.fromTo(el.querySelectorAll('.nd-x-line > span'),
      { yPercent: 115, rotate: 3 },
      { yPercent: 0, rotate: 0, duration: 1.1, ease: 'expo.out', stagger: 0.1,
        scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
  });
}

/* the small ( label ) lines decode in, like the labels in the reference sections */
function labels(root) {
  if (!window.ScrambleTextPlugin) return;
  root.querySelectorAll('.nd-x-label').forEach((el) => {
    const text = el.textContent;
    ScrollTrigger.create({
      trigger: el, start: 'top 90%', once: true,
      onEnter: () => gsap.fromTo(el, { scrambleText: { text: '', chars: '' } },
        { scrambleText: { text, chars: '01/\\_-', revealDelay: 0.15 }, duration: 1 }),
    });
  });
}

/* each build wipes up into view; while it passes, the screenshot settles and the phone rises against it.
   On two columns the right column also drifts slower than the page, so the grid has depth. */
function gallery(root) {
  root.querySelectorAll('.nd-live-card:not(.nd-live-end)').forEach((card) => {
    const frame = card.querySelector('.nd-live-frame');
    const pass = { trigger: card, start: 'top bottom', end: 'bottom top', scrub: true };
    gsap.fromTo(frame, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'expo.out',
      scrollTrigger: { trigger: card, start: 'top 85%', once: true } });
    gsap.from(card.querySelector('.nd-live-meta'), { y: 24, opacity: 0, duration: 1, ease: 'expo.out', delay: 0.25,
      scrollTrigger: { trigger: card, start: 'top 85%', once: true } });
    gsap.fromTo(frame.querySelector('img'), { scale: 1.18 }, { scale: 1, ease: 'none', scrollTrigger: pass });
    gsap.fromTo(card.querySelector('.nd-live-phone'), { yPercent: 35 }, { yPercent: -20, ease: 'none', scrollTrigger: pass });
  });
  gsap.matchMedia().add('(min-width: 768px)', () => {
    root.querySelectorAll('.nd-live-card:nth-child(even):not(.nd-live-end)').forEach((card) => {
      gsap.fromTo(card, { y: 80 }, { y: -80, ease: 'none', scrollTrigger: { trigger: card, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
  });
  const end = root.querySelector('.nd-live-endbox');
  if (end) gsap.from(end, { y: 60, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: end, start: 'top 88%', once: true } });
}

export function init(root) {
  reveal(root);
  if (!reduced()) gallery(root);
}
