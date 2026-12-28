const page = document.body.dataset.page || 'home';
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Old one-page links (e.g. yugrowagency.com/#about) now live on their own pages
if (page === 'home') {
  const moved = { '#services': '/services/', '#process': '/how-it-works/', '#faq': '/how-it-works/#faq', '#results': '/', '#about': '/about/' };
  if (moved[location.hash]) location.replace((window.langPrefix || '') + moved[location.hash] + location.search);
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

  const thankYouUrl = () => (window.langPrefix || '') + '/thank-you.html';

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
      mail.href = 'mailto:hello@yugrowagency.com?subject=' + encodeURIComponent('Free strategy call request') + '&body=' + encodeURIComponent(lines.join('\n'));
      mail.textContent = t('js.mailto');
      note.textContent = t('js.error2') + ' ';
      note.appendChild(mail);
      if (new URLSearchParams(location.search).has('debug')) {
        const d = document.createElement('small'); d.className = 'form-debug'; d.textContent = 'Details: ' + reason; note.appendChild(d);
      }
      sending = false;
      btn.disabled = false;
      btn.textContent = t('form.submit3');
    }
  });

  // If the visitor comes back with the browser's Back button, reset the button
  window.addEventListener('pageshow', () => {
    sending = false;
    btn.disabled = false;
    btn.textContent = t('form.submit3');
  });
}

// Booking calendar on the contact page. It comes from HighLevel, which may set cookies, so it loads only when a
// visitor asks for it: through a booking button (/contact/#book) or "See available times".
(() => {
  const card = document.getElementById('booking');
  if (!card) return;
  const frame = document.getElementById('bookingFrame'), start = card.querySelector('.booking-start');
  let loaded = false;
  function load() {
    if (loaded) return;
    loaded = true;
    const id = card.dataset.calendar, f = document.createElement('iframe');
    f.src = 'https://api.leadconnectorhq.com/widget/booking/' + id;
    f.id = id + '_booking';
    f.title = card.querySelector('.booking-title').textContent;
    f.setAttribute('scrolling', 'no');
    const s = document.createElement('script'); // HighLevel's own script: fits the frame's height to the calendar
    s.src = 'https://link.msgsndr.com/js/form_embed.js';
    s.onerror = () => f.setAttribute('scrolling', 'yes');
    frame.append(f, s);
    start.hidden = true; frame.hidden = false;
    document.body.classList.add('calendar-open'); // the floating chat button would cover the time slots
    if (window.track) window.track('calendar_open', { form_page: page });
  }
  document.getElementById('bookingOpen').addEventListener('click', load);
  document.querySelectorAll('a[href$="#book"]').forEach(a => a.addEventListener('click', load));
  window.addEventListener('hashchange', () => { if (location.hash === '#book') load(); });
  if (location.hash === '#book') load();
})();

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
    // Scenes differ in height: once the card scrolls out of view, stop rotating so the page below never shifts
    if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { if (!e.isIntersecting && timer) stop(); }).observe(box);
  }
})();

// ===== Chat-style enquiry: a scripted conversation (no AI) that sends the same lead email as the form =====
(() => {
  const ACCESS_KEY = '5cf7ef0c-5605-467c-b3c2-c99f3d4089e8';
  const tr = k => (window.t ? window.t(k) : k);
  const en = k => (window.tEn ? window.tEn(k) : k);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const fab = document.createElement('button');
  fab.type = 'button'; fab.className = 'chat-fab'; fab.setAttribute('aria-haspopup', 'dialog');
  fab.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg><span data-i18n="chat.open">' + tr('chat.open') + '</span>';
  const panel = document.createElement('section');
  panel.className = 'chat'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-labelledby', 'chatName');
  panel.innerHTML =
    '<header class="chat-top"><span class="chat-avatar" aria-hidden="true"><svg viewBox="0 0 198 264"><path d="M136 0H198L131 130H69Z" fill="#1a6dff"/><path d="M64 140H126L62 264H0Z" fill="#ff6a45"/></svg></span>' +
    '<div><strong id="chatName" data-i18n="chat.name">YU/GROW</strong><small data-i18n="chat.sub">' + tr('chat.sub') + '</small></div>' +
    '<button type="button" class="chat-x" aria-label="' + esc(tr('chat.close')) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>' +
    '<div class="chat-log" aria-live="polite"></div><div class="chat-reply"></div>';
  document.body.append(fab, panel);
  const log = panel.querySelector('.chat-log'), reply = panel.querySelector('.chat-reply');

  const A = {}; // answers: key -> { key, text }
  let started = false, busy = false, strikes = 0, sent = false;
  const notes = [];

  // Light checks against joke answers. They can't stop a determined person, but they ask
  // for a real answer, and leads that needed several retries arrive flagged in the subject.
  const BLOCK = /\b(poop|poo|shit|fuck\w*|fuk|ass|dick|penis|boobs?|sex|porn\w*|xxx|lol|lmao|asdf\w*|qwerty|test(ing)?|kurac|pi[cč]ka|govno|sranje|jebi\w*|scheisse|schei[sß]e|mierda|puta|caca)\b/i;
  function junk(v, kind) {
    const s = v.trim();
    if (BLOCK.test(s)) return true;
    if (/(.)\1{3,}/.test(s)) return true;                       // aaaa, !!!!
    const letters = s.replace(/[^\p{L}]/gu, '');
    if (letters.length >= 4 && !/[aeiouyäöüáéíóúàèìòùâêîôûåæø]/i.test(letters)) return true; // no vowels: sdfghj
    if (kind === 'more') return s.length < 12 || s.split(/\s+/).length < 3;
    if (kind === 'name') return !/^[\p{L}][\p{L}'’ .-]{1,59}$/u.test(s);
    if (kind === 'company') return s.length < 2;
    return false;
  }

  const scroll = () => { log.scrollTop = log.scrollHeight; };
  function bubble(html, who) {
    const b = document.createElement('div');
    b.className = 'chat-msg ' + (who || 'bot');
    b.innerHTML = html; log.appendChild(b); scroll(); return b;
  }
  function say(keys, vars) {
    talking++;
    return keys.reduce((p, k) => p.then(() => new Promise(res => {
      const dots = bubble('<span class="chat-dots"><i></i><i></i><i></i></span>');
      // Type for a moment that grows with the message, like a person would
      // with a little randomness so it never feels mechanical
      const jitter = 0.7 + Math.random() * 0.7;
      // The typing dots stay up from one message to the next, so the visitor can tell the bot is not finished
      const wait = Math.round(Math.min(2600, (700 + tr(k).length * 20) * jitter));
      setTimeout(() => {
        let txt = tr(k); Object.entries(vars || {}).forEach(([a, b]) => { txt = txt.replace('{' + a + '}', esc(b)); });
        dots.innerHTML = txt; scroll(); res();
      }, wait);
    })), Promise.resolve()).then(() => { talking--; setTimeout(() => { if (!talking && queue.length) handle(queue.shift()); }, 0); });
  }
  // One message box stays at the bottom the whole time, like a real chat.
  // On tap-answer steps, typing works too: it matches an option or counts as "Something else".
  const bar = document.createElement('form'); bar.className = 'chat-input'; bar.noValidate = true;
  bar.innerHTML = '<input type="text" autocomplete="off" enterkeyhint="send">' +
    '<button type="submit" class="chat-send"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg></button>';
  reply.appendChild(bar);
  const inp = bar.querySelector('input'), sendBtn = bar.querySelector('.chat-send');
  let pending = null, talking = 0;
  function setBar(type, ac, label) {
    inp.type = type; inp.autocomplete = ac || 'off';
    inp.inputMode = type === 'tel' ? 'tel' : type === 'email' ? 'email' : 'text';
    inp.placeholder = tr('chat.ph'); inp.setAttribute('aria-label', tr(label || 'chat.ph'));
    sendBtn.setAttribute('aria-label', tr('chat.go'));
  }
  setBar('text');
  function pick(id, val, key, wrap, more, typed) {
    A[id] = { val, key }; wrap.remove(); pending = null;
    if (more) { A[id + 'More'] = { val: more }; return next(id); }
    if (!typed) bubble(esc(tr(key)), 'me');
    // "Other" and "Not sure yet" always ask the visitor to say more
    if (val === 'other' || val === 'unsure') say(['chat.qother']).then(() => ask(id + 'More', 'text', { label: 'chat.ph', then: id, check: 'more' }));
    else next(id);
  }
  function choose(id, opts) {
    // Answer buttons sit right under the question, inside the conversation
    const wrap = document.createElement('div'); wrap.className = 'chat-opts chat-inline';
    opts.forEach(([val, key]) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = tr(key);
      b.addEventListener('click', () => pick(id, val, key, wrap));
      wrap.appendChild(b);
    });
    log.appendChild(wrap); scroll();
    pending = { kind: 'choice', id, opts, wrap };
    setBar('text');
  }
  function ask(id, type, opts) {
    pending = { kind: 'input', id, type, opts };
    setBar(type, opts.ac, opts.label);
    inp.focus({ preventScroll: true });
  }
  const norm = v => v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N} ]/gu, '').trim();
  // Visitors can type any time. What they send shows on their side straight away;
  // if the chat is still typing, the message waits its turn and is answered next.
  const queue = [];
  bar.addEventListener('submit', e => {
    e.preventDefault();
    const v = inp.value.trim();
    if (!v) return inp.focus();
    inp.value = ''; bubble(esc(v), 'me');
    if (talking) queue.push(v); else handle(v);
    inp.focus({ preventScroll: true });
  });
  function handle(v) {
    if (!pending) {
      if (sent) return say(['chat.after']);
      if (junk(v, '')) { strikes++; return say(['chat.real']); }
      notes.push(v); return say(['chat.noted']);
    }
    if (pending.kind === 'choice') {
      const { id, opts, wrap } = pending;
      const n = norm(v);
      const hit = opts.find(([, key]) => norm(tr(key)) === n) || (n.length >= 3 && opts.find(([, key]) => norm(tr(key)).startsWith(n)));
      if (hit) return pick(id, hit[0], hit[1], wrap, null, true);
      const other = opts.find(([val]) => val === 'other' || val === 'unsure');
      if (!other) {
        // Their own words are fine here too ("next week", "call after 5pm")
        if (junk(v, '')) { strikes++; return say(['chat.real']); }
        A[id] = { val: 'own', text: v }; wrap.remove(); pending = null; return next(id);
      }
      if (junk(v, 'more')) { strikes++; return say(['chat.vague']); }
      return pick(id, other[0], other[1], wrap, v);
    }
    const { id, type, opts } = pending;
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    // An email typed where we asked for a name: keep it, and still ask for the name
    if (id === 'name' && isEmail) { A.email = { val: v }; say(['chat.gotemail']); return inp.focus(); }
    if (id === 'name' && junk(v, 'name')) { strikes += junk(v, '') ? 1 : 0; say(['chat.badname']); return inp.focus(); }
    if (opts.check && junk(v, opts.check)) { strikes++; say([opts.check === 'more' ? 'chat.vague' : 'chat.real']); return inp.focus(); }
    if (type === 'email' && !isEmail) { say(['chat.bademail']); return inp.focus(); }
    if (type === 'tel' && (v.replace(/\D/g, '').length < 7 || /[^\d\s()+.\-]/.test(v))) { say(['chat.badphone']); return inp.focus(); }
    A[id] = { val: v }; pending = null; setBar('text');
    next(opts.then || id);
  }

  const FOCUS = {
    mk: ['chat.q2mk', [['l', 'chat.mk1'], ['b', 'chat.mk2'], ['a', 'chat.mk3'], ['c', 'chat.mk4'], ['other', 'chat.other']]],
    bd: ['chat.q2bd', [['b', 'chat.bd1'], ['r', 'chat.bd2'], ['c', 'chat.bd3'], ['n', 'chat.bd4'], ['other', 'chat.other']]],
    fa: ['chat.q2fa', [['b', 'chat.fa1'], ['p', 'chat.fa2'], ['c', 'chat.fa3'], ['i', 'chat.fa4'], ['other', 'chat.other']]],
    gen: ['chat.q2gen', [['s', 'chat.g1'], ['g', 'chat.g2'], ['e', 'chat.g3'], ['n', 'chat.g4'], ['other', 'chat.other']]],
  };
  function next(after) {
    const steps = {
      start: () => say(['chat.hi', 'chat.q1']).then(() => choose('goal', [['mk', 'chat.o.mk'], ['bd', 'chat.o.bd'], ['fa', 'chat.o.fa'], ['all', 'chat.o.all'], ['unsure', 'chat.o.unsure']])),
      goal: () => { const f = FOCUS[A.goal.val] || FOCUS.gen; say([f[0]]).then(() => choose('focus', f[1])); },
      focus: () => say(['chat.q4']).then(() => choose('when', [['now', 'chat.w1'], ['soon', 'chat.w2'], ['explore', 'chat.w3']])),
      when: () => say(['chat.q5']).then(() => ask('name', 'text', { ac: 'name', label: 'form.name', check: 'name' })),
      name: () => A.email ? say(['chat.q6b'], { name: A.name.val.split(/\s+/)[0] }).then(() => ask('phone', 'tel', { ac: 'tel', label: 'form.phone' }))
        : say(['chat.q6'], { name: A.name.val.split(/\s+/)[0] }).then(() => ask('email', 'email', { ac: 'email', label: 'contact.email' })),
      email: () => say(['chat.qphone']).then(() => ask('phone', 'tel', { ac: 'tel', label: 'form.phone' })),
      phone: () => say(['chat.qreach']).then(() => choose('reach', [['email', 'chat.r1'], ['call', 'chat.r2'], ['text', 'chat.r3'], ['wa', 'chat.r4']])),
      reach: () => say(['chat.q7']).then(() => ask('website', 'text', { ac: 'organization', label: 'form.website', check: 'company' })),
      website: () => say(['chat.q8']).then(confirm),
    };
    (steps[after] || (() => {}))();
  }
  function confirm() {
    pending = null;
    const box = document.createElement('div'); box.className = 'chat-inline';
    box.innerHTML = '<div class="chat-opts chat-final"><button type="button" class="btn btn-orange">' + esc(tr('chat.send')) + '</button><button type="button" class="chat-ghost">' + esc(tr('chat.restart')) + '</button></div><p class="chat-legal">' + tr('chat.privacy') + '</p>';
    log.appendChild(box); scroll();
    const [send, again] = box.querySelectorAll('button');
    again.addEventListener('click', restart);
    send.addEventListener('click', () => submit(send, box));
  }
  async function submit(btn, box) {
    if (busy) return; busy = true; btn.disabled = true; btn.textContent = tr('chat.sending');
    const interest = en(A.goal.key);
    const label = x => (x.key ? en(x.key) : x.text);
    const details = [
      'Wants to grow: ' + interest + (A.goalMore ? ' (' + A.goalMore.val + ')' : ''),
      'Focus: ' + en(A.focus.key) + (A.focusMore ? ' (' + A.focusMore.val + ')' : ''),
      'Timing: ' + label(A.when),
      'Preferred contact: ' + label(A.reach),
      'Language: ' + (document.documentElement.lang || 'en'),
    ].concat(notes.map(n => 'Note: ' + n)).join('\n');
    const body = {
      access_key: ACCESS_KEY, subject: (strikes >= 2 ? '[Check: possible joke entry] ' : '') + 'New chat lead from yugrowagency.com', from_name: 'YU/GROW website chat',
      name: A.name.val, email: A.email.val, phone: A.phone.val, website: A.website.val, preferred_contact: label(A.reach), interest, details, page: location.pathname,
    };
    try {
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 15000);
      const res = await fetch('https://api.web3forms.com/submit', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
      clearTimeout(tm);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success !== true) throw new Error(data.message || 'HTTP ' + res.status);
      box.remove();
      sent = true; pending = null;
      say(['chat.done'], { name: A.name.val.split(/\s+/)[0] });
      if (window.track) window.track('generate_lead', { form: 'chat', interest, form_page: page });
    } catch (err) {
      busy = false;
      const mail = 'mailto:hello@yugrowagency.com?subject=' + encodeURIComponent('Free strategy call request') + '&body=' + encodeURIComponent('Name: ' + A.name.val + '\nEmail: ' + A.email.val + '\nPhone: ' + ((A.phone && A.phone.val) || '') + '\nWebsite: ' + (A.website.val || '') + '\n' + details);
      box.innerHTML = '<p class="chat-legal">' + esc(tr('chat.fail')) + ' <a href="' + mail + '">' + esc(tr('js.mailto')) + '</a></p>';
      if (window.track) window.track('form_error', { reason: String(err && err.message || 'error').slice(0, 100), form: 'chat' });
    }
  }
  function restart() { queue.length = 0; Object.keys(A).forEach(k => delete A[k]); log.innerHTML = ''; pending = null; inp.value = ''; setBar('text'); busy = false; strikes = 0; sent = false; notes.length = 0; next('start'); }

  let lastFocus = null;
  function open(goal) {
    lastFocus = document.activeElement;
    panel.hidden = false; fab.hidden = true; document.body.classList.add('chat-open');
    if (!started) {
      started = true;
      if (goal) { say(['chat.hi']).then(() => { A.goal = { val: goal, key: 'chat.o.' + goal }; bubble(esc(tr(A.goal.key)), 'me'); next('goal'); }); }
      else next('start');
    } else if (pending && pending.kind === 'input') inp.focus({ preventScroll: true });
    if (window.track) window.track('chat_open', { form_page: page });
  }
  function close() { panel.hidden = true; fab.hidden = false; document.body.classList.remove('chat-open'); if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); }
  fab.addEventListener('click', () => open());
  panel.querySelector('.chat-x').addEventListener('click', close);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) close(); });

  // "Ask us" links open the chat. Booking buttons go to the calendar on the contact page (/contact/#book)
  document.querySelectorAll('a[href$="/contact/"], a[href="#contact"]').forEach(a => {
    if (page === 'contact' || page === 'thank-you') return;
    a.addEventListener('click', e => { e.preventDefault(); if (typeof closeMenu === 'function') closeMenu(); open(a.dataset.i18n === 'pk.cta' ? 'all' : undefined); });
  });
})();

// Financial advisory scene: actual vs budget vs forecast, with tooltips and colour-coded KPI cards
(function () {
  const box = document.querySelector('[data-fa-chart]');
  const tr = k => (window.t ? window.t(k) : k);
  // Sample data in $K. Actual Jan–Sep, forecast Oct–Dec, budget all year.
  const budget = [115, 118, 122, 125, 128, 130, 134, 137, 141, 144, 148, 152];
  const actual = [112, 121, 126, 129, 136, 138, 143, 147, 158];
  const forecast = [null, null, null, null, null, null, null, null, 158, 162, 167, 171];
  // Within half a percent of budget counts as in line (gray)
  const tone = (pct, lowerBetter) => Math.abs(pct) < 0.5 ? 'flat' : ((pct > 0) !== !!lowerBetter ? 'fav' : 'unfav');
  const money = v => '$' + v.toLocaleString('en-US') + 'K';
  const signed = (v, suf) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 1 }) + suf;

  document.querySelectorAll('.kpi').forEach(k => {
    const a = parseFloat(k.dataset.act), b = parseFloat(k.dataset.bud);
    const pct = (a - b) / b * 100, lower = k.hasAttribute('data-lower-better');
    k.classList.add(tone(pct, lower), Math.abs(pct) < 0.5 ? 'flat' : a > b ? 'up' : 'down');
    k.addEventListener('click', () => {
      const open = k.getAttribute('aria-expanded') !== 'true';
      document.querySelectorAll('.kpi').forEach(o => o.setAttribute('aria-expanded', 'false'));
      k.setAttribute('aria-expanded', String(open));
    });
  });
  if (!box) return;

  const svg = box.querySelector('svg'), tip = box.querySelector('.fa-tip');
  const W = 320, H = 140, L = 30, R = 6, T = 6, B = 18, max = 200;
  const pw = W - L - R, ph = H - T - B, slot = pw / 12;
  const x = i => L + slot * i + slot / 2, y = v => T + ph - (v / max) * ph;
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([a, v]) => n.setAttribute(a, v)); (parent || svg).appendChild(n); return n; };
  let months = [];
  const monthNames = () => { months = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(document.documentElement.lang || 'en', { month: 'short' }).format(new Date(2026, i, 15)).replace('.', '')); };
  monthNames();

  const grid = el('g', { class: 'grid' }), ax = el('g', { class: 'ax' });
  [0, 50, 100, 150, 200].forEach(v => {
    el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v) }, grid);
    el('text', { x: L - 4, y: y(v) + 3, 'text-anchor': 'end' }, ax).textContent = '$' + v + 'K';
  });
  const mLabels = months.map((m, i) => el('text', { x: x(i), y: H - 6, 'text-anchor': 'middle' }, ax));
  const label = () => { monthNames(); mLabels.forEach((t, i) => { t.textContent = months[i].slice(0, 3); }); };
  label();
  // Month names follow the language switcher
  new MutationObserver(label).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  const bw = slot * 0.56;
  const bars = actual.map((v, i) => el('rect', { class: 'bar', x: x(i) - bw / 2, y: y(v), width: bw, height: y(0) - y(v), rx: 2, style: 'animation-delay:' + (i * 0.05) + 's' }));
  el('polyline', { class: 'budget', points: budget.map((v, i) => x(i) + ',' + y(v)).join(' ') });
  el('polyline', { class: 'fcast', points: forecast.map((v, i) => v == null ? null : x(i) + ',' + y(v)).filter(Boolean).join(' ') });
  forecast.forEach((v, i) => { if (v != null && i > 8) el('circle', { class: 'dot', cx: x(i), cy: y(v), r: 2.5 }); });

  let hot = -1;
  function show(i) {
    hide(); hot = i;
    const isAct = i < actual.length, v = isAct ? actual[i] : forecast[i], b = budget[i];
    const diff = v - b, pct = diff / b * 100, cls = tone(pct);
    tip.innerHTML = '<b>' + months[i] + ' 2026</b>' +
      '<span>' + tr(isAct ? 'sc.act' : 'sc.fc2') + '<strong>' + money(v) + '</strong></span>' +
      '<span>' + tr('sc.bud') + '<strong>' + money(b) + '</strong></span>' +
      '<span class="' + cls + '">' + tr('sc.var') + '<strong>' + signed(diff, 'K').replace(/^([+−±])/, '$1$$') + ' (' + signed(Math.round(pct * 10) / 10, '%') + ')</strong></span>';
    const r = box.getBoundingClientRect(), s = r.width / W;
    const px = Math.min(Math.max(x(i) * s, 80), r.width - 80);
    tip.style.left = px + 'px'; tip.style.top = (y(Math.max(v, b)) * s) + 'px';
    tip.hidden = false;
    if (bars[i]) bars[i].classList.add('is-hot');
  }
  function hide() { tip.hidden = true; if (bars[hot]) bars[hot].classList.remove('is-hot'); hot = -1; }
  months.forEach((m, i) => {
    const h = el('rect', { class: 'hit', x: L + slot * i, y: T, width: slot, height: ph, tabindex: 0, role: 'button', 'aria-label': m });
    h.addEventListener('pointerenter', () => show(i));
    h.addEventListener('focus', () => show(i));
    h.addEventListener('click', () => (hot === i ? hide() : show(i)));
    h.addEventListener('blur', hide);
  });
  svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); });
})();
