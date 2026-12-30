/* Process, pricing, fit, journal, FAQ and the free teardown form. */
import { reveal } from './nd-live.js';
import { deliver, mailtoHref } from './forms.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function init(root) {
  reveal(root);
  initTeardown(root.querySelector('.nd-td-form'));
  initFaq(root.querySelector('.nd-faq-list'));
  if (reduced()) return;
  initSteps(root.querySelector('.nd-steps'));
  initPrice(root.querySelector('.nd-price'));
  initFit(root.querySelector('.nd-fit-grid'));
  initJournal(root.querySelector('.nd-journal-grid'));
}

/* process: the rail fills with scroll, the step at the reading line lights up and the big number follows it */
function initSteps(block) {
  const list = block?.querySelector('.nd-steps-list');
  if (!list) return;
  const cur = block.querySelector('.nd-steps-cur');
  const items = [...list.children];
  ScrollTrigger.create({
    trigger: list, start: 'top 60%', end: 'bottom 60%', scrub: true,
    onUpdate: (st) => list.style.setProperty('--p', st.progress.toFixed(4)),
  });
  items.forEach((li, i) => ScrollTrigger.create({
    trigger: li, start: 'top 60%', end: 'bottom 60%',
    onToggle: (st) => {
      li.classList.toggle('is-on', st.isActive || st.progress === 1);
      if (!st.isActive || !cur) return;
      const text = String(i + 1).padStart(2, '0');
      if (window.ScrambleTextPlugin) gsap.to(cur, { scrambleText: { text, chars: '0123456789' }, duration: 0.5 });
      else cur.textContent = text;
    },
    onLeave: () => li.classList.add('is-on'),
    onLeaveBack: () => li.classList.remove('is-on'),
  }));
}

/* pricing: the figure counts up once, the card's light follows the pointer */
function initPrice(block) {
  if (!block) return;
  const num = block.querySelector('[data-nd-count]');
  if (num) {
    const end = Number(num.dataset.ndCount);
    const o = { v: 0 };
    num.textContent = '0';
    gsap.to(o, { v: end, duration: 1.8, ease: 'expo.out', snap: { v: 1 },
      onUpdate: () => { num.textContent = String(o.v); },
      scrollTrigger: { trigger: num, start: 'top 85%', once: true } });
  }
  const card = block.querySelector('.nd-price-card');
  if (card && matchMedia('(hover: hover)').matches) {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  }
}

/* fit: the two panels arrive from opposite sides */
function initFit(grid) {
  if (!grid) return;
  const [yes, no] = grid.querySelectorAll('.nd-fit-card');
  const from = (el, x, r) => el && gsap.from(el, { xPercent: x, rotate: r, opacity: 0, duration: 1.2, ease: 'expo.out',
    scrollTrigger: { trigger: grid, start: 'top 80%', once: true } });
  from(yes, -12, -2);
  from(no, 12, 2);
}

/* journal: each image opens upward like a shutter, then settles from a slight zoom */
function initJournal(grid) {
  if (!grid) return;
  grid.querySelectorAll('.nd-journal-img').forEach((box, i) => {
    const img = box.querySelector('img');
    const st = { trigger: box, start: 'top 88%', once: true };
    gsap.fromTo(box, { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 1.2, delay: i * 0.12, ease: 'expo.inOut', scrollTrigger: st });
    if (img) gsap.fromTo(img, { scale: 1.35 }, { scale: 1.15, duration: 1.8, delay: i * 0.12, ease: 'expo.out', scrollTrigger: st, clearProps: 'transform' });
  });
}

/* faq: answers slide open and shut instead of snapping (native <details> still works without JS) */
function initFaq(list) {
  if (!list) return;
  list.querySelectorAll('details').forEach((d) => {
    const sum = d.querySelector('summary');
    const body = document.createElement('div');
    body.className = 'nd-faq-body';
    while (sum.nextSibling) body.appendChild(sum.nextSibling);
    d.appendChild(body);
    if (reduced()) return;
    sum.addEventListener('click', (e) => {
      e.preventDefault();
      if (d.open) {
        gsap.to(body, { height: 0, duration: 0.45, ease: 'power3.inOut', onComplete: () => { d.open = false; gsap.set(body, { clearProps: 'height' }); ScrollTrigger.refresh(); } });
      } else {
        d.open = true;
        gsap.fromTo(body, { height: 0 }, { height: body.scrollHeight, duration: 0.55, ease: 'power3.out', onComplete: () => { gsap.set(body, { clearProps: 'height' }); ScrollTrigger.refresh(); } });
      }
    });
  });
}

function initTeardown(form) {
  if (!form) return;
  const status = form.querySelector('.nd-td-status');
  const field = (name) => form.elements[name];
  const setErr = (input, bad) => {
    input.closest('.nd-td-field').classList.toggle('is-error', bad);
    input.setAttribute('aria-invalid', String(bad));
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const url = field('url'); const email = field('email'); const name = field('name');
    let link = url.value.trim();
    if (link && !/^https?:\/\//i.test(link)) link = `https://${link}`; // people paste "mysite.com"
    let urlOk = false;
    try { urlOk = /\./.test(new URL(link).hostname); } catch { urlOk = false; }
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
    setErr(url, !urlOk); setErr(email, !emailOk);
    if (!urlOk || !emailOk) { (urlOk ? email : url).focus(); return; }
    url.value = link;
    const fields = { Website: link, Email: email.value.trim(), Name: name.value.trim() };
    const subject = `Free website teardown: ${new URL(link).hostname}`;
    status.textContent = 'Sending your request';
    deliver('teardown', subject, fields).then((how) => {
      if (how === 'sent') {
        form.reset();
        location.assign('thank-you.html');
      } else {
        status.innerHTML = '';
        status.append('Your email app should open with the request written. Send it and we take it from there. Nothing opened? ');
        const a = Object.assign(document.createElement('a'), { href: mailtoHref(subject, fields), className: 'nd-x-link', textContent: 'Email the request' });
        status.append(a, '.');
      }
    });
  });
}
