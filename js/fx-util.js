/* KORVANE: small helpers shared by the internal-page graphics */

/* run a draw loop only while el is on screen and the tab is visible */
export function loopWhileVisible(el, draw) {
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

export function fitCanvas(canvas, w, h) {
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const FINE = matchMedia('(pointer: fine)').matches;

export function whenIntroDone(fn) {
  if (document.body.classList.contains('pl-done') || !document.querySelector('.preloader')) fn();
  else document.addEventListener('preloader:done', fn, { once: true });
}
