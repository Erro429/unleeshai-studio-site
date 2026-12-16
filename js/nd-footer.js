/* UNLEESH — Nudot-exact home: footer. Replaces the chrome footer on this page,
   plays the entrance timeline once, then scrubs the © mark and the metal plate. */
export function init(root) {
  // chrome.js mounts its own .site-footer after <main>; this page uses ours instead
  document.querySelectorAll('.site-footer').forEach((f) => f.remove());

  const video = root.querySelector('.nd-footer-thumb video');
  new IntersectionObserver((entries, io) => {
    if (!entries[0].isIntersecting) return;
    video.src = video.dataset.src;
    video.play().catch(() => {});
    io.disconnect();
  }, { rootMargin: '600px 0px' }).observe(video);

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const q = (s) => root.querySelector(s);
  const infoSpans = [...root.querySelectorAll('.nd-footer-info > span')].map(wrapClip);
  const navLinks = root.querySelectorAll('.nd-footer-nav a');
  const bridge = q('.nd-footer-bridge');

  gsap.set(q('.nd-footer-line'), { scaleX: 0 });
  gsap.set(infoSpans, { y: '110%' });
  gsap.set(navLinks, { y: '120%' });
  gsap.set(q('.nd-footer-email'), { y: '105%' });
  gsap.set(q('.nd-footer-addr'), { y: '105%' });

  gsap.timeline({ scrollTrigger: { trigger: root, start: 'top 82%' } })
    .to(q('.nd-footer-line'), { scaleX: 1, duration: 1.1, ease: 'power3.inOut' }, 0)
    .fromTo(q('.nd-footer-cover'), { scaleX: 1 }, { scaleX: 0, duration: 0.85, ease: 'power4.inOut', transformOrigin: 'right center' }, 0.15)
    .to(infoSpans, { y: '0%', duration: 1.0, stagger: 0.1, ease: 'power4.out' }, 0.2)
    .fromTo(q('.nd-footer-desc'), { clipPath: 'inset(0 0 100% 0)', y: 20 }, { clipPath: 'inset(0 0 0% 0)', y: 0, duration: 1.1, ease: 'power4.out' }, 0.5)
    .to(q('.nd-footer-email'), { y: '0%', duration: 1.2, ease: 'power4.out' }, 0.68)
    .to(q('.nd-footer-addr'), { y: '0%', duration: 0.9, ease: 'power3.out' }, 0.85)
    .from(bridge, { scale: 0, rotation: -20, duration: 1.1, ease: 'back.out(1.3)' }, 0.8)
    .to(navLinks, { y: '0%', duration: 0.85, stagger: 0.07, ease: 'power4.out' }, 1.05);

  const plate = q('.nd-footer-plate');
  gsap.to(bridge, {
    y: '30%', ease: 'none',
    scrollTrigger: { trigger: plate, start: 'top bottom', end: 'bottom top', scrub: true },
  });
  // background-attachment: fixed, done as a scrub so it survives transformed ancestors
  gsap.fromTo(q('.nd-footer-plate-bg'), { y: () => -plate.offsetHeight }, {
    y: 0, ease: 'none',
    scrollTrigger: { trigger: plate, start: 'top bottom', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true },
  });
}

/* wrap a span's text in a clip so it can slide up from below */
function wrapClip(span) {
  const inner = document.createElement('span');
  inner.textContent = span.textContent;
  span.textContent = '';
  span.className = 'nd-footer-clip';
  span.appendChild(inner);
  return inner;
}
