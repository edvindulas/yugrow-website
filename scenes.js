// Signature pieces: the slash field in the hero, the story cards and the growth calculator.
// Each block returns early when its markup isn't on the page. Without JavaScript or WebGL the
// text, the cards and the calculator's starting numbers are still there.

// ===== Hero: a field of slashes, cut at the logo's angle, that rises once like a growth line =====
// Blue is what we measure; the one orange row is the growth line. It plays once, from left to
// right on one curve, then stays still. Nothing here follows the finger or the scroll.
(() => {
  const canvas = document.getElementById('slashField');
  if (!canvas) return;
  const hero = canvas.closest('.hero');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
  if (!gl) return;
  const COLS = 24, ROWS = 7, COUNT = COLS * ROWS, LINE = 3;
  const RISE = 1.1, SWEEP = .6, TOTAL = RISE + SWEEP; // seconds

  const VS = `#version 300 es
  in vec3 p; in vec3 n; in vec3 a; in vec2 id;   // a = column (x, z, height), id = (how far right, orange row)
  uniform mat4 vp; uniform float t, light;
  out vec3 col; out float fade;
  void main() {
    float u = id.x, line = id.y;
    float k = clamp((t - u * ${SWEEP.toFixed(2)}) / ${RISE.toFixed(2)}, 0., 1.);
    k = 1. - pow(1. - k, 4.);
    float h = a.z * k, y = p.y * h;
    gl_Position = vp * vec4(p.x * .23 + a.x + .515 * y, y, p.z * .24 + a.y, 1.);
    vec3 blue = vec3(.102, .427, 1.), orange = vec3(1., .416, .271);
    vec3 navy = light > .5 ? vec3(.55, .68, .95) : vec3(.05, .15, .42);
    vec3 c = mix(mix(navy, blue, smoothstep(.05, .85, u) * .9), orange, line);
    float shade = n.y > .5 ? 1.18 : (n.z > .5 ? .88 : .5);
    if (light > .5) shade = n.y > .5 ? 1.08 : (n.z > .5 ? .96 : .74);
    col = c * shade;
    fade = smoothstep(-.15, .9, y + .12 + line * .25);              // the foot sinks into the page
    fade *= mix(mix(.45, 1., smoothstep(-6.5, 0., a.y)), 1., line); // and so do the far rows
    fade *= smoothstep(0., .25, k);
  }`;
  const FS = `#version 300 es
  precision mediump float; in vec3 col; in float fade; uniform vec3 bg; out vec4 o;
  void main() { o = vec4(mix(bg, min(col, vec3(1.)), fade), 1.); }`;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); return; }
  gl.useProgram(prog);

  // one box, only the four faces the camera can see
  const quad = (a, b, c, d, n) => [a, b, c, a, c, d].flatMap(v => [...v, ...n]);
  const box = [
    ...quad([-.5, 0, .5], [.5, 0, .5], [.5, 1, .5], [-.5, 1, .5], [0, 0, 1]),
    ...quad([-.5, 1, .5], [.5, 1, .5], [.5, 1, -.5], [-.5, 1, -.5], [0, 1, 0]),
    ...quad([.5, 0, .5], [.5, 0, -.5], [.5, 1, -.5], [.5, 1, .5], [1, 0, 0]),
    ...quad([-.5, 0, -.5], [-.5, 0, .5], [-.5, 1, .5], [-.5, 1, -.5], [-1, 0, 0]),
  ];
  const inst = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const u = c / (COLS - 1), line = r === LINE ? 1 : 0;
    // rows in front stay low so the orange line shows; every row follows the same clean curve
    const depth = r < LINE ? .2 + r * .12 : .62;
    inst.push((u - .5) * 11.5, 1.5 - r * .72, line ? .3 + 3.5 * Math.pow(u, 1.9) : .1 + 3.4 * Math.pow(u, 2) * depth, u, line);
  }
  const buf = (data, stride, defs, div) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    let off = 0;
    for (const [name, size] of defs) {
      const loc = gl.getAttribLocation(prog, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, off * 4);
      gl.vertexAttribDivisor(loc, div); off += size;
    }
  };
  buf(box, 6, [['p', 3], ['n', 3]], 0);
  buf(inst, 5, [['a', 3], ['id', 2]], 1);
  const U = Object.fromEntries(['vp', 't', 'light', 'bg'].map(k => [k, gl.getUniformLocation(prog, k)]));
  gl.enable(gl.DEPTH_TEST);

  // camera: perspective * lookAt, column-major
  const mul = (a, b) => { const o = []; for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o.push(a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]); return o; };
  const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
  function view(eye, at, f, aspect, dy) {
    const z = unit(sub(eye, at)), x = unit(cross([0, 1, 0], z)), y = cross(z, x), n = .1, r = 60;
    // dy slides the whole picture up or down the canvas without bending the perspective
    return mul([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, -dy, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0],
      [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
  }

  let W = 0, H = 0, t = 0, start = 0;
  function theme() {
    const c = getComputedStyle(hero).backgroundColor.match(/[\d.]+/g).map(Number);
    gl.uniform3fv(U.bg, c.slice(0, 3).map(v => v / 255));
    gl.uniform1f(U.light, document.documentElement.dataset.theme === 'light' ? 1 : 0);
  }
  function size() {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    const w = Math.round(W * d), h = Math.round(H * d);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    if (!W || !H) return;
    const aspect = W / H, tall = aspect < 1.1;
    gl.uniformMatrix4fv(U.vp, false, tall
      ? view([1.7, 3.6, 11.2], [1.7, 1.5, 0], 2.63 * aspect, aspect, -.47)
      : view([-1.1, 2.9, 9.6], [-.5, 1.75, 0], Math.min(2.6, 1.36 * aspect), aspect, -.34));
  }
  function draw() {
    if (!W || !H) return;
    gl.uniform1f(U.t, t);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, box.length / 6, COUNT);
  }
  // follows the clock, so a slow moment skips ahead instead of dragging the movement out
  function frame(now) {
    start = start || now;
    t = Math.min(TOTAL, (now - start) / 1000);
    draw();
    if (t < TOTAL) requestAnimationFrame(frame);
  }
  theme(); size();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) t = TOTAL;
  draw(); hero.classList.add('has-field');
  new ResizeObserver(() => { size(); draw(); }).observe(canvas);
  new MutationObserver(() => { theme(); draw(); }).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  canvas.addEventListener('webglcontextlost', () => hero.classList.remove('has-field'));
  // wait until the page has finished loading, so nothing competes with the movement
  const go = () => { if (t < TOTAL) Promise.resolve(document.fonts && document.fonts.ready).then(() => setTimeout(() => requestAnimationFrame(frame), 120)); };
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
})();

// ===== Story cards: a native sideways scroller; the arrows are for mouse and keyboard =====
document.querySelectorAll('[data-cards]').forEach(box => {
  const row = box.querySelector('.cards'), [prev, next] = box.querySelectorAll('.cards-nav button');
  const step = () => row.children[1].offsetLeft - row.children[0].offsetLeft;
  const mark = () => {
    const end = row.scrollWidth - row.clientWidth;
    box.classList.toggle('fits', end < 4);
    prev.disabled = row.scrollLeft < 4; next.disabled = row.scrollLeft > end - 4;
  };
  prev.addEventListener('click', () => row.scrollBy({ left: -step(), behavior: 'smooth' }));
  next.addEventListener('click', () => row.scrollBy({ left: step(), behavior: 'smooth' }));
  row.addEventListener('scroll', mark, { passive: true });
  new ResizeObserver(mark).observe(row);
});

// ===== Growth calculator: plain arithmetic on the visitor's own numbers =====
(() => {
  const calc = document.getElementById('calc');
  if (!calc) return;
  const $ = id => document.getElementById(id);
  const ids = ['cBudget', 'cCpl', 'cClose', 'cSale', 'cBetter'];
  const usd = n => '$' + Math.round(n).toLocaleString('en-US');
  const show = { cBudget: usd, cCpl: usd, cClose: n => n + '%', cSale: usd, cBetter: n => n + '%' };
  function run() {
    const [budget, cpl, close, sale, better] = ids.map(i => +$(i).value);
    ids.forEach(i => {
      const el = $(i), txt = show[i](+el.value);
      $(i + 'Out').textContent = txt; el.setAttribute('aria-valuetext', txt);
      el.style.setProperty('--fill', (el.value - el.min) / (el.max - el.min) * 100 + '%');
    });
    const b = better / 100;
    const leads = budget / cpl, leads2 = budget / (cpl * (1 - b));
    const now = leads * close / 100 * sale;
    const then = leads2 * Math.min(1, close / 100 * (1 + b)) * sale;
    $('cNow').textContent = usd(now); $('cThen').textContent = usd(then);
    $('cGain').textContent = '+' + usd(Math.round(then) - Math.round(now));
    $('cLeads').textContent = Math.round(leads); $('cLeads2').textContent = Math.round(leads2);
    calc.style.setProperty('--then', then / now * .42); // today's bar stays put, the orange one grows
  }
  calc.addEventListener('input', run);
  run();
})();
