/* Live client builds: cards fade up as they enter. Also exports the reveal the guide section shares. */
export function reveal(root) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  root.classList.add('nd-x-anim'); // without this class (no JS, reduced motion) everything is simply visible
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px' });
  root.querySelectorAll('[data-nd-in]').forEach((el) => io.observe(el));
}

export function init(root) { reveal(root); }
