const page = document.body.dataset.page || 'home';
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Old one-page links (e.g. yugrowagency.com/#about) now live on their own pages
if (page === 'home') {
  const moved = { '#services': '/services/', '#process': '/how-it-works/', '#faq': '/how-it-works/#faq', '#results': '/results/', '#about': '/about/' };
  if (moved[location.hash]) location.replace(moved[location.hash] + location.search);
}

// Mobile menu
const toggle = document.getElementById('navToggle');
const nav = document.getElementById('nav');
toggle.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  toggle.setAttribute('aria-expanded', open);
});
nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
  nav.classList.remove('open');
  toggle.setAttribute('aria-expanded', 'false');
}));
// Tapping the darkened page or pressing Escape closes the menu
function closeMenu() { nav.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); }
document.addEventListener('click', e => { if (nav.classList.contains('open') && !e.target.closest('.site-header')) closeMenu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { closeMenu(); toggle.focus(); } });

// Light / dark mode (choice remembered; dark is the default)
const themeBtn = document.getElementById('themeBtn');
function setTheme(theme, save) {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#f4f6fc' : '#050b1a');
  if (themeBtn) themeBtn.setAttribute('aria-label', theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode');
  if (save) { try { localStorage.setItem('yugrow-theme', theme); } catch (e) {} }
}
setTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark', false);
if (themeBtn) themeBtn.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  setTheme(next, true);
  if (window.track) window.track('theme_change', { theme: next });
});

// Footer year
const year = document.getElementById('year');
if (year) year.textContent = new Date().getFullYear();

// Logo: on the homepage it smoothly scrolls back to the top; elsewhere it links home
if (page === 'home') {
  document.querySelectorAll('a.logo').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    nav.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    history.replaceState(null, '', location.pathname + location.search);
  }));
}

// Background video: show the still image instead for visitors who prefer reduced motion
const heroVideo = document.getElementById('heroVideo');
// The poster image shows instantly; the video itself loads only after the page has finished loading,
// so it never competes with the important first content.
if (heroVideo && !reduce) {
  const startVideo = () => {
    heroVideo.querySelectorAll('source[data-src]').forEach(s => { s.src = s.dataset.src; s.removeAttribute('data-src'); });
    heroVideo.muted = true;
    heroVideo.load();
    // Some phones block autoplay (e.g. iPhone Low Power Mode). Try to start it; if blocked, the still image stays.
    const tryPlay = () => { const p = heroVideo.play(); if (p && p.catch) p.catch(() => {}); };
    tryPlay();
    document.addEventListener('touchstart', tryPlay, { once: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && heroVideo.paused) tryPlay(); });
  };
  const later = () => ('requestIdleCallback' in window ? requestIdleCallback(startVideo, { timeout: 2500 }) : setTimeout(startVideo, 300));
  if (document.readyState === 'complete') later(); else addEventListener('load', later, { once: true });
}

// Motion that can never hide content.
// Everything is fully visible in the HTML and CSS. When an element scrolls into view it gets
// the class "play", which only animates decoration (bars, lines, icons) or replays a number
// from 0 to the value already written in the page. If anything fails, the page simply stays still.
(function () {
  if (reduce) return;
  const root = document.documentElement;
  root.classList.add('motion');

  // numbers: count up to the value already in the page, then restore the exact original text
  function countUp(el) {
    if (el.dataset.counted) return;
    el.dataset.counted = '1';
    const original = el.textContent;
    const m = original.match(/^(\D*)(\d+(?:[.,]\d+)?)(.*)$/s);
    if (!m) return;
    const target = parseFloat(m[2].replace(',', '.'));
    const decimals = (m[2].split(/[.,]/)[1] || '').length;
    const t0 = performance.now(), dur = 1600;
    const tick = now => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = k < 1 ? m[1] + (target * e).toFixed(decimals) + m[3] : original;
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  const play = el => {
    el.classList.add('play');
    el.querySelectorAll('[data-count], .case-num').forEach(countUp);
    if (el.matches('[data-count], .case-num')) countUp(el);
  };

  const targets = document.querySelectorAll('.dash, .abtest');
  if (!('IntersectionObserver' in window)) { targets.forEach(play); return; }
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (!en.isIntersecting) return;
    play(en.target);
    io.unobserve(en.target);
  }), { threshold: 0.25, rootMargin: '0px 0px -8% 0px' });
  targets.forEach(el => io.observe(el));

  // header: a firmer edge once the page has scrolled
  const header = document.querySelector('.site-header');
  if (header) {
    const onScroll = () => header.classList.toggle('scrolled', scrollY > 8);
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
})();

// Contact form (homepage and contact page): sends the lead to Web3Forms, which emails it
// to hello@yugrowagency.com, then goes to the thank-you page. If the service can't be
// reached, visitors get a one-tap "send by email" link with everything they typed.
const form = document.getElementById('leadForm');
if (form) {
  const note = document.getElementById('formNote');
  const btn = form.querySelector('button[type="submit"]');
  let sending = false;

  const thankYouUrl = () => {
    const lang = document.documentElement.lang;
    return '/thank-you.html' + (lang && lang !== 'en' ? '?lang=' + lang : '');
  };

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (sending) return;
    sending = true;
    const fd = new FormData(form);
    const interest = form.interest.value;
    // Spam check that never drops a real lead: hidden field is never sent; if filled, the subject is flagged
    if (fd.get('hp_check')) fd.set('subject', '[Check: possible spam] New lead from yugrowagency.com');
    fd.delete('hp_check');
    fd.delete('redirect'); // only used if JavaScript is off
    fd.set('page', location.pathname);
    btn.disabled = true;
    btn.textContent = t('js.sending');
    note.classList.remove('ok');
    note.textContent = t('form.note');

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      const res = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(Object.fromEntries(fd)),
        signal: controller.signal,
      });
      clearTimeout(timer);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success !== true) throw new Error(data.message || 'HTTP ' + res.status);
      note.textContent = t('js.thanks');
      note.classList.add('ok');
      const go = () => { location.href = thankYouUrl(); };
      if (window.track) window.track('generate_lead', { form: 'contact', interest, form_page: page }, go);
      else go();
    } catch (err) {
      const reason = err && err.name === 'AbortError' ? 'Timed out' : (err && err.message) || 'Network error';
      console.warn('Contact form failed:', reason);
      if (window.track) window.track('form_error', { reason: reason.slice(0, 100) });
      const lines = ['Name: ' + (fd.get('name') || ''), 'Email: ' + (fd.get('email') || ''), 'Phone: ' + (fd.get('phone') || ''),
        'Website: ' + (fd.get('website') || ''), 'Needs: ' + interest];
      const mail = document.createElement('a');
      mail.href = 'mailto:hello@yugrowagency.com?subject=' + encodeURIComponent('Free consultation request') + '&body=' + encodeURIComponent(lines.join('\n'));
      mail.textContent = t('js.mailto');
      note.textContent = t('js.error2') + ' ';
      note.appendChild(mail);
      if (new URLSearchParams(location.search).has('debug')) {
        const d = document.createElement('small'); d.className = 'form-debug'; d.textContent = 'Details: ' + reason; note.appendChild(d);
      }
      sending = false;
      btn.disabled = false;
      btn.textContent = t('form.submit2');
    }
  });

  // If the visitor comes back with the browser's Back button, reset the button
  window.addEventListener('pageshow', () => {
    sending = false;
    btn.disabled = false;
    btn.textContent = t('form.submit2');
  });
}

// Hero scenes: one animated example per pillar. Tabs switch them; they rotate on their own until someone picks one.
(() => {
  const box = document.querySelector('.scenes');
  if (!box) return;
  const tabs = [...box.querySelectorAll('[role="tab"]')];
  const fmt = n => n.toLocaleString('en-US');
  function count(scene) {
    scene.querySelectorAll('[data-to]').forEach(el => {
      const to = +el.dataset.to, pre = el.dataset.pre || '', post = el.dataset.post || '';
      if (reduce) { el.textContent = pre + fmt(to) + post; return; }
      const start = performance.now(), dur = 1100;
      const step = now => {
        const k = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = pre + fmt(Math.round(to * e)) + post;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }
  function show(i, focus) {
    tabs.forEach((t, j) => {
      const on = j === i, panel = document.getElementById(t.getAttribute('aria-controls'));
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      panel.classList.toggle('is-on', on);
      panel.classList.remove('play');
      if (on) { void panel.offsetWidth; panel.classList.add('play'); count(panel); }
    });
    if (focus) tabs[i].focus();
  }
  let cur = 0, timer = null;
  const stop = () => { clearInterval(timer); timer = null; };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => { stop(); cur = i; show(i); });
    t.addEventListener('keydown', e => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault(); stop(); cur = (i + d + tabs.length) % tabs.length; show(cur, true);
    });
  });
  show(0);
  if (!reduce) {
    timer = setInterval(() => { cur = (cur + 1) % tabs.length; show(cur); }, 6500);
    box.addEventListener('pointerenter', stop, { once: true });
    box.addEventListener('focusin', stop, { once: true });
  }
})();
