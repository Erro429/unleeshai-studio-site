/* Live client builds: a pinned sideways gallery on wide screens (phones swipe natively).
   Also exports the shared motion the guide section uses: fade-ups, masked title lines, scrambled labels. */
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const WIDE = '(min-width: 1025px)';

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

function gallery(root) {
  const track = root.querySelector('.nd-live-track');
  const bar = root.querySelector('.nd-live-progress span');
  const mm = gsap.matchMedia();
  mm.add(WIDE, () => {
    root.classList.add('is-pinned');
    const dist = () => Math.max(0, track.scrollWidth - innerWidth);
    const move = gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: {
        trigger: root, pin: true, start: 'top top',
        end: () => `+=${dist()}`, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1,
        onUpdate: (st) => bar && gsap.set(bar, { scaleX: st.progress }),
      },
    });
    // the phone in each slide drifts against the frame, so every slide has depth as it passes
    track.querySelectorAll('.nd-live-phone').forEach((ph) => {
      gsap.fromTo(ph, { yPercent: 22 }, { yPercent: -14, ease: 'none',
        scrollTrigger: { trigger: ph.closest('.nd-live-card'), containerAnimation: move, start: 'left right', end: 'right left', scrub: true } });
    });
    track.querySelectorAll('.nd-live-frame img').forEach((img) => {
      gsap.fromTo(img, { scale: 1.12 }, { scale: 1, ease: 'none',
        scrollTrigger: { trigger: img.closest('.nd-live-card'), containerAnimation: move, start: 'left right', end: 'center center', scrub: true } });
    });
    return () => root.classList.remove('is-pinned');
  });
}

export function init(root) {
  reveal(root);
  if (!reduced()) gallery(root);
}
