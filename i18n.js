// YU/GROW language switcher.
// Every language has its own pages (/, /bs/, /de/, /es/), written by _src/build.py from /i18n/<lang>.json.
// This file sends visitors to their language and translates what the scripts add (chat, form messages).
// Any key missing from a language falls back to English.
(function () {
  const T = {
 "en": {
  "js.error2": "We couldn't send your request automatically.",
  "js.mailto": "Send it by email instead",
  "js.sending": "Sending…",
  "js.thanks": "Thanks! We will be in touch within one business day.",
  "js.error": "Something went wrong. Please email hello@yugrowagency.com.",
  "chat.open": "Chat with us",
  "chat.name": "YU/GROW",
  "chat.sub": "A few quick questions, then we take it from here",
  "chat.close": "Close chat",
  "chat.restart": "Start over",
  "chat.hi": "Hi! Let's find the right place to start.",
  "chat.q1": "What would you like to grow?",
  "chat.o.mk": "More customers",
  "chat.o.bd": "New clients and deals",
  "chat.o.fa": "Clearer numbers",
  "chat.o.all": "All three",
  "chat.o.unsure": "Not sure yet",
  "chat.q2mk": "What matters most right now?",
  "chat.mk1": "More leads",
  "chat.mk2": "Brand awareness",
  "chat.mk3": "Paid ads",
  "chat.mk4": "CRM and tracking",
  "chat.q2bd": "Who do you sell to?",
  "chat.bd1": "Other businesses",
  "chat.bd2": "Retailers and distributors",
  "chat.bd3": "Consumers",
  "chat.bd4": "A new market",
  "chat.q2fa": "What do you need help with?",
  "chat.fa1": "Budget and forecast",
  "chat.fa2": "Pricing and margins",
  "chat.fa3": "Cash flow",
  "chat.fa4": "An investment decision",
  "chat.q2gen": "Which best describes your business?",
  "chat.g1": "Just starting",
  "chat.g2": "Growing fast",
  "chat.g3": "Established",
  "chat.g4": "Entering a new market",
  "chat.other": "Something else",
  "chat.qother": "Could you tell us a bit more? A sentence or two is plenty.",
  "chat.vague": "Could you add a bit more detail about your business or what you're hoping for? That helps us prepare.",
  "chat.real": "Hmm, that doesn't look quite right. Could you check it?",
  "chat.pick": "Tap one of the options above, or type your answer in your own words.",
  "chat.noted": "Got it, I've added that to your message.",
  "chat.after": "Thanks! Your details are already with our team. For anything else, email hello@yugrowagency.com.",
  "chat.q3": "How big is your team?",
  "chat.s1": "1 to 10",
  "chat.s2": "11 to 50",
  "chat.s3": "51 to 200",
  "chat.s4": "More than 200",
  "chat.q4": "When would you like to start?",
  "chat.w1": "As soon as possible",
  "chat.w2": "In the next 3 months",
  "chat.w3": "Just exploring",
  "chat.q5": "Got it. What's your name?",
  "chat.q6": "Nice to meet you, {name}. What's the best email to reach you?",
  "chat.gotemail": "Thanks, I've saved your email. And what's your name?",
  "chat.badname": "Just your name is perfect, for example Ana Kovač.",
  "chat.q6b": "Nice to meet you, {name}. And what's your phone number?",
  "chat.qphone": "Thanks. And your phone number?",
  "chat.badphone": "That number doesn't look right. Could you check it?",
  "chat.qreach": "How would you prefer we reach you?",
  "chat.r1": "Email",
  "chat.r2": "Phone call",
  "chat.r3": "Text message",
  "chat.r4": "WhatsApp",
  "chat.q7": "Last one: your company name or website?",
  "chat.skip": "Skip",
  "chat.bademail": "That email doesn't look right. Could you check it?",
  "chat.q8": "That's everything. Ready to send it to our team?",
  "chat.send": "Send",
  "chat.privacy": "We use your details only to reply to you. <a href=\"/privacy/\">Privacy policy</a>",
  "chat.ph": "Type here",
  "chat.go": "Send message",
  "chat.sending": "Sending…",
  "chat.done": "Sent. Thanks, {name}! We'll reach out within one business day, the way you prefer, to book your free 30-minute strategy call.",
  "chat.fail": "We couldn't send that automatically."
 }
};
  const LANGS = ["en", "bs", "de", "es"];
  const VERSION = (document.currentScript && document.currentScript.src.split("v=")[1]) || "";
  const current = LANGS.includes(document.documentElement.lang) ? document.documentElement.lang : 'en';
  const prefix = current === 'en' ? '' : '/' + current;
  const menu = document.getElementById('langMenu');
  const link = lang => menu.querySelector('[data-lang="' + lang + '"]');
  const save = lang => { try { localStorage.setItem('yugrow-lang', lang); } catch (e) {} };

  // The language a visitor asked for: a ?lang= link, their earlier choice, then their browser
  function preferred() {
    try { const saved = localStorage.getItem('yugrow-lang'); if (LANGS.includes(saved)) return saved; } catch (e) {}
    for (const l of navigator.languages || [navigator.language || 'en']) {
      const code = l.slice(0, 2).toLowerCase();
      if (code === 'hr' || code === 'sr') return 'bs';
      if (LANGS.includes(code)) return code;
    }
    return 'en';
  }
  const params = new URLSearchParams(location.search);
  const asked = params.get('lang');
  const translated = menu.dataset.translated === '1';
  // Only English pages forward, so a link to a translated page always opens in that language
  const go = translated ? (LANGS.includes(asked) ? asked : current === 'en' ? preferred() : current) : current;
  if (go !== current) {
    params.delete('lang');
    const rest = params.toString();
    location.replace(link(go).getAttribute('href') + (rest ? '?' + rest : '') + location.hash);
  }

  // Texts already on the page, used until (or if) the language file can't be loaded
  const onPage = {};
  document.querySelectorAll('[data-i18n]').forEach(el => { onPage[el.dataset.i18n] = el.innerHTML; });
  if (current === 'en') Object.assign(T.en, onPage);
  const t = key => (T[current] && T[current][key]) || onPage[key] || T.en[key] || key;

  const ready = new Set(document.querySelectorAll('[data-i18n]'));
  if (current !== 'en') fetch('/i18n/' + current + '.json?v=' + VERSION).then(r => r.json()).then(d => {
    Object.keys(d).forEach(k => { d[k] = d[k].replace(/href="\/privacy\/"/g, 'href="' + prefix + '/privacy/"'); });
    T[current] = d;
    // parts added by scripts before the file arrived, such as the chat button
    document.querySelectorAll('[data-i18n]').forEach(el => { if (!ready.has(el)) el.innerHTML = t(el.dataset.i18n); });
  }).catch(() => {});

  const y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();

  // Dropdown
  const wrap = document.getElementById('lang');
  const btn = document.getElementById('langBtn');
  const close = () => { wrap.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', e => {
    e.stopPropagation();
    const open = wrap.classList.toggle('open');
    btn.setAttribute('aria-expanded', String(open));
  });
  wrap.querySelectorAll('[data-lang]').forEach(a => a.addEventListener('click', () => {
    save(a.dataset.lang);
    if (window.track) window.track('language_change', { language: a.dataset.lang });
  }));
  document.addEventListener('click', e => { if (!wrap.contains(e.target)) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  window.t = t;
  window.tEn = key => T.en[key] || key;
  window.langPrefix = prefix;
})();
