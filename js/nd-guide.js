/* Process, pricing, fit, journal, FAQ and the free teardown form. */
import { reveal } from './nd-live.js';
import { deliver, mailtoHref } from './forms.js';

export function init(root) {
  reveal(root);
  initTeardown(root.querySelector('.nd-td-form'));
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
        status.textContent = 'Got it. A real person replies within two working days.';
      } else {
        status.innerHTML = '';
        status.append('Your email app should open with the request written. Send it and we take it from there. Nothing opened? ');
        const a = Object.assign(document.createElement('a'), { href: mailtoHref(subject, fields), className: 'nd-x-link', textContent: 'Email the request' });
        status.append(a, '.');
      }
    });
  });
}
