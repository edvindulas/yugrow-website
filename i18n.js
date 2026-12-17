// YU/GROW language switcher.
// English lives in the pages themselves. Other languages live in /i18n/<lang>.json and are
// only downloaded when a visitor picks that language. Edit the text, keep the keys.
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
  "chat.online": "Replies within one business day",
  "chat.preview": "Hi! What would you like to grow?",
  "chat.startbtn": "Start the chat",
  "chat.formalt": "Takes about 2 minutes. Prefer a form? <a href=\"/contact/\" data-form-link>Use the contact page</a>.",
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
  "chat.done": "Sent. Thanks, {name}! We'll reach out within one business day, the way you prefer, to book your free 30-minute consultation.",
  "chat.fail": "We couldn't send that automatically."
 }
};
  const LANGS = ["en", "bs", "de", "es"];
  const VERSION = (document.currentScript && document.currentScript.src.split("v=")[1]) || "";

  // Capture the English text straight from the page so it never needs duplicating here.
  document.querySelectorAll('[data-i18n]').forEach(el => {
    if (!(el.dataset.i18n in T.en)) T.en[el.dataset.i18n] = el.innerHTML;
  });
  const page = document.body.dataset.page || 'home';
  const md = document.querySelector('meta[name="description"]');
  T.en['meta.' + page + '.title'] = document.title;
  if (md) T.en['meta.' + page + '.desc'] = md.getAttribute('content');

  let current = 'en';
  const t = key => (T[current] && T[current][key]) || T.en[key] || key;

  // fetch a language's translations on demand, then apply them
  const loading = {};
  function load(lang) {
    if (T[lang]) return Promise.resolve();
    if (!loading[lang]) loading[lang] = fetch('/i18n/' + lang + '.json?v=' + VERSION)
      .then(r => r.json()).then(d => { T[lang] = d; }).catch(() => {});
    return loading[lang];
  }
  let wanted = 'en';
  function setLang(lang) {
    if (!LANGS.includes(lang)) lang = 'en';
    wanted = lang;
    if (T[lang]) return apply(lang);
    load(lang).then(() => { if (wanted === lang) apply(T[lang] ? lang : 'en'); });
  }

  function apply(lang) {
    if (!T[lang]) lang = 'en';
    current = lang;
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const v = t(el.dataset.i18n);
      if (el.innerHTML !== v) el.innerHTML = v;
    });
    document.title = t('meta.' + page + '.title');
    if (md) md.setAttribute('content', t('meta.' + page + '.desc'));
    const y = document.getElementById('year');
    if (y) y.textContent = new Date().getFullYear();
    document.getElementById('langCurrent').textContent = lang.toUpperCase();
    document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.lang === lang)));
  }

  function initialLang() {
    const fromUrl = new URLSearchParams(location.search).get('lang');
    if (LANGS.includes(fromUrl)) return fromUrl;
    try { const saved = localStorage.getItem('yugrow-lang'); if (LANGS.includes(saved)) return saved; } catch (e) {}
    for (const l of navigator.languages || [navigator.language || 'en']) {
      const code = l.slice(0, 2).toLowerCase();
      if (code === 'hr' || code === 'sr') return 'bs';
      if (LANGS.includes(code)) return code;
    }
    return 'en';
  }

  // Dropdown
  const wrap = document.getElementById('lang');
  const btn = document.getElementById('langBtn');
  const close = () => { wrap.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', e => {
    e.stopPropagation();
    const open = wrap.classList.toggle('open');
    btn.setAttribute('aria-expanded', String(open));
  });
  wrap.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => {
    setLang(b.dataset.lang);
    if (window.track) window.track('language_change', { language: b.dataset.lang });
    try { localStorage.setItem('yugrow-lang', b.dataset.lang); } catch (e) {}
    close();
    btn.focus();
  }));
  document.addEventListener('click', e => { if (!wrap.contains(e.target)) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  window.t = t;
  window.tEn = key => T.en[key] || key;
  apply('en');
  const first = initialLang();
  if (first !== 'en') setLang(first);
})();
