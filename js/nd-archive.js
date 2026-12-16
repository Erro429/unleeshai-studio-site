/* UNLEESH — Nudot-exact home: archive of selected works.
   Sticky title, six works rise over it: clip-wipe entrance, per-item scrubbed drift, title exits upward. */
const SPEEDS = [12, 18, 10, 20, 15, 22];   // per-item drift in yPercent: the different depths

export function init(root) {
  const video = root.querySelector('.nd-archive-header-video video');
  if (video && matchMedia('(min-width: 769px)').matches) {
    new IntersectionObserver((entries, io) => {
      if (!entries[0].isIntersecting) return;
      video.src = video.dataset.src;
      video.play().catch(() => {});
      io.disconnect();
    }, { rootMargin: '1200px 0px' }).observe(video);
  }

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  splitWords(root);
  revealHeader(root);
  items(root);
  exits(root);
}

function splitWords(root) {
  root.querySelectorAll('[data-nd-reveal="word"]').forEach((el) => {
    const words = el.textContent.trim().split(/\s+/);
    el.textContent = '';
    words.forEach((w, i) => {
      const wrap = document.createElement('span');
      wrap.className = 'nd-archive-w';
      const inner = document.createElement('span');
      inner.textContent = w + (i < words.length - 1 ? ' ' : '');
      wrap.appendChild(inner);
      el.appendChild(wrap);
    });
  });
}

function revealHeader(root) {
  root.querySelectorAll('[data-nd-reveal]').forEach((el) => {
    const delay = parseFloat(el.dataset.ndRevealDelay || 0);
    const st = { trigger: el, start: 'top 85%', once: true };
    if (el.dataset.ndReveal === 'word') {
      const words = el.querySelectorAll('.nd-archive-w > span');
      // the live reference lets the words drift out unclipped on exit, so the mask is released after the reveal
      gsap.fromTo(words, { yPercent: 130 }, {
        yPercent: 0, duration: 1.2, ease: 'power4.out', stagger: 0.08, delay, scrollTrigger: st,
        onComplete: () => el.querySelectorAll('.nd-archive-w').forEach((w) => { w.style.overflow = 'visible'; }),
      });
    } else {
      gsap.fromTo(el, { autoAlpha: 0, y: 28 },
        { autoAlpha: 1, y: 0, duration: 1.1, ease: 'power3.out', delay, scrollTrigger: st });
    }
  });
}

function items(root) {
  root.querySelectorAll('.nd-archive-item').forEach((item, i) => {
    const wrap = item.querySelector('.nd-archive-img-wrap');
    const img = wrap.querySelector('img');

    gsap.timeline({ scrollTrigger: { trigger: item, start: 'top 90%', toggleActions: 'play none none reverse' } })
      .fromTo(wrap, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.7, ease: 'expo.out' }, 0)
      .fromTo(img, { scale: 1.3 }, { scale: 1, duration: 1.0, ease: 'power3.out' }, 0);

    const speed = SPEEDS[i % SPEEDS.length];
    gsap.fromTo(img, { yPercent: -speed }, {
      yPercent: speed, ease: 'none',
      scrollTrigger: { trigger: item, start: 'top bottom', end: 'bottom top', scrub: 1.2 },
    });
  });
}

function exits(root) {
  const header = root.querySelector('.nd-archive-header');
  const fifth = root.querySelector('.nd-archive-item-5');
  const gallery = root.querySelector('.nd-archive-gallery');
  if (matchMedia('(min-width: 769px)').matches) {   // title is only pinned on desktop
    gsap.timeline({ scrollTrigger: { trigger: fifth, start: 'bottom 65%', end: 'bottom 5%', scrub: 1.2 } })
      .to(header.querySelectorAll('.nd-archive-w > span'), { yPercent: -130, ease: 'power2.in', stagger: { each: 0.04, from: 'start' } }, 0)
      .to(header.querySelector('.nd-archive-label'), { autoAlpha: 0, y: -15, ease: 'power2.in' }, 0)
      .to(header.querySelector('.nd-archive-sub'), { autoAlpha: 0, y: -15, ease: 'power2.in' }, 0.05);
  }
  gsap.to(gallery, {
    opacity: 0, y: -30, ease: 'power2.in',
    scrollTrigger: { trigger: gallery, start: 'bottom 55%', end: 'bottom top', scrub: 1.5 },
  });
}
