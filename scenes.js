// Signature pieces: the slash field in the hero, the scroll stories and the growth calculator.
// Each block returns early when its markup isn't on the page. Without JavaScript or WebGL the
// text, the finished story and the calculator's starting numbers are still there.

// ===== Hero: the logo's slash comes apart into a field of slashes that rises like a growth line =====
// Blue is what we measure; the one orange row is the growth line. It draws only while something moves.
(() => {
  const canvas = document.getElementById('slashField');
  if (!canvas) return;
  const hero = canvas.closest('.hero');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COLS = 30, ROWS = 8, COUNT = COLS * ROWS, LINE = 4;

  const VS = `#version 300 es
  in vec3 p; in vec3 n; in vec4 a; in vec3 s; in vec2 id;
  uniform mat4 vp; uniform float t, grow, aspect, force, light; uniform vec2 ptr; uniform vec3 slashAt;
  out vec3 col; out float fade;
  const float K = .515;
  void main() {
    // a = resting column (x, z, height, delay); s = its slice of the logo slash (x, y, z)
    float k = clamp((t - a.w) / 1.15, 0., 1.);
    k = k * k * k * (k * (k * 6. - 15.) + 10.);
    float u = id.x, line = id.y;
    vec4 c0 = vp * vec4(a.x, a.z * .5, a.y, 1.);
    vec2 d = (c0.xy / c0.w - ptr) * vec2(aspect, 1.);
    float lift = force * exp(-dot(d, d) * 9.);
    float h1 = a.z * grow + lift * 1.1;
    vec3 size = mix(vec3(.233, .167, .23), vec3(.17, h1, .2), k);
    vec3 base = mix(s + slashAt, vec3(a.x, 0., a.y), k);
    base.y += sin(k * 3.14159) * (.5 + u * .9);
    float y = p.y * size.y;
    // sheared by height, exactly like the logo, so the slices tile into one clean slash
    vec3 w = vec3(p.x * size.x + base.x + K * (base.y + y - mix(slashAt.y, 0., k)), base.y + y, p.z * size.z + base.z);
    gl_Position = vp * vec4(w, 1.);
    vec3 blue = vec3(.102, .427, 1.), orange = vec3(1., .416, .271);
    vec3 navy = light > .5 ? vec3(.55, .68, .95) : vec3(.05, .15, .42);
    vec3 field = mix(navy, blue, smoothstep(.05, .85, u) * .9 + lift * .5);
    vec3 rest = mix(field, orange, line);
    vec3 logo = s.y > 2.02 ? blue : orange;
    float shade = n.y > .5 ? 1.18 : (n.z > .5 ? .88 : .5);
    if (light > .5) shade = n.y > .5 ? 1.08 : (n.z > .5 ? .96 : .74);
    col = mix(logo, rest, k) * shade;
    // the foot of every column sinks into the page
    fade = mix(1., smoothstep(-.15, .9, p.y * size.y + .12 + line * .25), k);
    fade *= mix(1., mix(.45, 1., smoothstep(-6.5, 0., base.z)), k * (1. - line));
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
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
    const u = c / (COLS - 1), line = r === LINE ? 1 : 0;
    const wobble = .5 + .5 * Math.sin(c * 1.7 + r * 2.9) * Math.cos(c * .6 - r * 1.3);
    const depth = r < LINE ? .22 + r * .1 : .5 + (r - LINE) * .06;     // rows in front stay low so the line shows
    const h = line ? .3 + 3.5 * Math.pow(u, 1.9) : .1 + 3.4 * Math.pow(u, 2) * depth * (.7 + .6 * wobble);
    // slice of the logo: 24 thin layers up, the rest thickens it; the gap between the halves is left open
    const layer = c % 24, half = layer >= 12 ? .16 : 0;
    inst.push((u - .5) * 11.5, 1.6 - r * .62, h, (1 - u) * .5 + r * .03 + .35,
      (r - 3.5) * .23, layer * .165 + half, c >= 24 ? -.02 : 0, u, line);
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
  buf(inst, 9, [['a', 4], ['s', 3], ['id', 2]], 1);
  const U = Object.fromEntries(['vp', 't', 'grow', 'aspect', 'force', 'light', 'ptr', 'slashAt', 'bg'].map(k => [k, gl.getUniformLocation(prog, k)]));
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

  let W = 0, H = 0, raf = 0, t0 = 0, last = 0, t = still ? 9 : 0, seen = true;
  let scroll = 0, scrollTo = 0, force = 0, forceTo = 0;
  const ptr = [2, 2], ptrTo = [2, 2];
  let bg = [0, 0, 0], light = 0;
  function theme() {
    const c = getComputedStyle(hero).backgroundColor.match(/[\d.]+/g).map(Number);
    bg = c.slice(0, 3).map(v => v / 255);
    light = document.documentElement.dataset.theme === 'light' ? 1 : 0;
  }
  function size() {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * d); canvas.height = Math.round(H * d);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  function draw() {
    if (!W || !H) return;
    const aspect = W / H, tall = aspect < 1.1;
    const eye = tall ? [1.7 + scroll * .5, 3.6 + scroll * .6, 11.2] : [-1.1 + scroll * 1.2, 2.9 + scroll * 1.1, 9.6];
    const at = tall ? [1.7, 1.5, 0] : [-.5, 1.75, 0];
    const f = tall ? 1.95 * aspect * 1.35 : Math.min(2.6, 1.36 * aspect);
    gl.uniformMatrix4fv(U.vp, false, view(eye, at, f, aspect, tall ? -.47 : -.34));
    gl.uniform1f(U.t, t); gl.uniform1f(U.grow, 1 + scroll * .4); gl.uniform1f(U.aspect, aspect);
    gl.uniform1f(U.force, force); gl.uniform1f(U.light, light);
    gl.uniform2fv(U.ptr, ptr); gl.uniform3fv(U.slashAt, tall ? [1.2, .1, 1] : [2.1, .1, 1]); gl.uniform3fv(U.bg, bg);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, box.length / 6, COUNT);
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    if (!still) t += dt;
    const ease = 1 - Math.exp(-dt * 7);
    scroll += (scrollTo - scroll) * ease;
    force += (forceTo - force) * ease;
    ptr[0] += (ptrTo[0] - ptr[0]) * ease * 1.6; ptr[1] += (ptrTo[1] - ptr[1]) * ease * 1.6;
    draw();
    const moving = t < 2.6 || Math.abs(scrollTo - scroll) > .002 || Math.abs(forceTo - force) > .004 ||
      (forceTo && Math.hypot(ptrTo[0] - ptr[0], ptrTo[1] - ptr[1]) > .003);
    if (moving && seen) raf = requestAnimationFrame(frame); else last = 0;
  }
  const wake = () => { if (!raf && seen) raf = requestAnimationFrame(frame); };

  theme(); size(); draw(); hero.classList.add('has-field'); wake();
  new ResizeObserver(() => { size(); draw(); }).observe(canvas);
  new MutationObserver(() => { theme(); draw(); }).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(hero);
  canvas.addEventListener('webglcontextlost', () => hero.classList.remove('has-field'));
  if (still) return;
  addEventListener('scroll', () => { scrollTo = Math.max(0, Math.min(1, scrollY / (hero.offsetHeight || 1))); wake(); }, { passive: true });
  const touch = e => {
    const b = canvas.getBoundingClientRect();
    ptrTo[0] = (e.clientX - b.left) / b.width * 2 - 1; ptrTo[1] = 1 - (e.clientY - b.top) / b.height * 2;
    if (force < .02) { ptr[0] = ptrTo[0]; ptr[1] = ptrTo[1]; }
    forceTo = 1; wake();
  };
  const rest = () => { forceTo = 0; wake(); };
  hero.addEventListener('pointermove', touch); hero.addEventListener('pointerdown', touch);
  for (const ev of ['pointerleave', 'pointerup', 'pointercancel']) hero.addEventListener(ev, e => { if (ev !== 'pointerup' || e.pointerType !== 'mouse') rest(); });
})();

// ===== Scroll stories: the picture stays put while the steps scroll past and move it along =====
document.querySelectorAll('[data-story]').forEach(story => {
  const steps = [...story.querySelectorAll('.story-steps > li')];
  const num = story.querySelector('[data-story-num]');
  // market story: 140 prospects, scattered the same way on every visit
  const field = story.querySelector('.market');
  if (field) {
    const order = Array.from({ length: 140 }, (_, i) => i).sort((a, b) => (a * 89 + 37) % 140 - (b * 89 + 37) % 140);
    const cut = [140, 58, 20, 6];
    const rank = []; order.forEach((cell, i) => { rank[cell] = i; });
    field.innerHTML = rank.map(r => `<i data-keep="${cut.filter(n => r < n).length}"></i>`).join('');
  }
  let cur = -1;
  function set(i) {
    if (i === cur) return;
    cur = i;
    story.dataset.step = i + 1;
    steps.forEach((s, j) => s.classList.toggle('is-on', j === i));
    story.querySelectorAll('[data-at]').forEach(el => el.classList.toggle('is-on', +el.dataset.at === i + 1));
    story.querySelectorAll('.trace i').forEach((el, j) => el.classList.toggle('is-on', j <= i));
    story.querySelectorAll('.market i').forEach(el => el.classList.toggle('is-out', +el.dataset.keep < i + 1));
    if (num) num.textContent = steps[i].dataset.num;
  }
  const pick = () => {
    const phone = innerWidth <= 960, mark = innerHeight * (phone ? .74 : .55);
    let i = 0;
    steps.forEach((s, j) => { if (s.getBoundingClientRect().top < mark) i = j; });
    set(i);
  };
  story.classList.add('is-live');
  addEventListener('scroll', pick, { passive: true });
  addEventListener('resize', pick);
  pick();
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
    calc.style.setProperty('--now', now / then);
  }
  calc.addEventListener('input', run);
  run();
})();
