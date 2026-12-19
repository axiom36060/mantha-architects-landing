const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canHover = matchMedia('(hover: hover)').matches;
document.getElementById('yr').textContent = new Date().getFullYear();

/* scroll reveals */
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { rootMargin: '0px 0px -8% 0px' });
const startReveals = () => document.querySelectorAll('[data-reveal]').forEach(el => io.observe(el));

/* loader: count up through the build stages, wait for the page (max ~5s), then lift the sheet */
const loader = document.getElementById('loader');
if (!document.documentElement.classList.contains('is-loading')) { loader.remove(); startReveals(); }
else {
  const count = loader.querySelector('.loader__count'), stage = loader.querySelector('.loader__stage');
  const stages = ['Surveying the plot', 'Setting out the grid', 'Raising the walls', 'Handing over the keys'];
  const MIN = reduce ? 300 : 2700, MAX = 5000, t0 = performance.now();
  let loaded = document.readyState === 'complete', shown = 0;
  addEventListener('load', () => { loaded = true; });
  (function tick(now) {
    const t = now - t0;
    // eases to 90% on time alone; the last 10% waits for the page to finish loading
    const target = Math.min(t / MIN, 1) * (loaded || t > MAX ? 100 : 90);
    shown += (target - shown) * .12;
    const n = Math.round(shown);
    count.textContent = String(n).padStart(3, '0');
    stage.textContent = stages[Math.min(3, n / 25 | 0)];
    loader.style.setProperty('--lp', shown / 100);
    if (n < 100) return requestAnimationFrame(tick);
    setTimeout(() => {
      loader.classList.add('out');
      startReveals();
      loader.addEventListener('transitionend', () => {
        loader.remove();
        document.documentElement.classList.remove('is-loading');
      }, { once: true });
    }, reduce ? 0 : 250);
  })(t0);
}

/* hero: the drawing becomes the building, on a 3D-tilting card */
const card = document.getElementById('heroCard');
const LENS = 165; // lens radius in px
let px = null, py = null, tiltX = 0, tiltY = 0, s = 0, p = .3, visible = false, running = false;
if (canHover) {
  card.addEventListener('pointermove', e => {
    const r = card.getBoundingClientRect();
    px = (e.clientX - r.left) / r.width; py = (e.clientY - r.top) / r.height;
    tiltY = (px - .5) * 10; tiltX = (.5 - py) * 8;
  });
  card.addEventListener('pointerleave', () => { px = py = null; tiltX = tiltY = 0; });
}

// desktop: the lens only follows the real cursor and shrinks away when it leaves; the card tilts back on scroll
function heroFrame() {
  if (!visible) { running = false; return; }
  const inside = px !== null;
  s += ((inside ? LENS : 0) - s) * .15;
  if (inside) {
    card.style.setProperty('--x', px * 100 + '%');
    card.style.setProperty('--y', py * 100 + '%');
  }
  const sc = Math.min(Math.max(-card.getBoundingClientRect().top / innerHeight, 0), 1);
  if (!canHover) {
    // phones: starts a third built, fully built after ~300px of scroll
    p += (Math.min(.3 + scrollY / 420, 1) - p) * .12;
    card.style.setProperty('--p', p.toFixed(3));
  }
  card.style.setProperty('--s', s.toFixed(1) + 'px');
  card.style.setProperty('--rx', tiltX + sc * 14 + 'deg');
  card.style.setProperty('--ry', tiltY + 'deg');
  requestAnimationFrame(heroFrame);
}
new IntersectionObserver(([e]) => {
  visible = e.isIntersecting;
  if (visible && !reduce && !running) { running = true; requestAnimationFrame(heroFrame); }
}).observe(card);
if (reduce) { card.style.setProperty('--s', '200%'); card.style.setProperty('--p', '1'); }

/* work cards: halftone print that develops into the photo on hover */
function halftone(img) {
  const box = img.parentElement, c = document.createElement('canvas');
  const w = box.clientWidth, h = box.clientHeight, dpr = Math.min(devicePixelRatio, 2), step = w < 500 ? 5 : 7;
  c.width = w * dpr; c.height = h * dpr;
  const cols = Math.ceil(w / step), rows = Math.ceil(h / step);
  const sm = document.createElement('canvas'); sm.width = cols; sm.height = rows;
  const sx = sm.getContext('2d', { willReadFrequently: true });
  // object-fit: cover into the sample grid
  const k = Math.max(cols / img.naturalWidth, rows / img.naturalHeight);
  const dw = img.naturalWidth * k, dh = img.naturalHeight * k;
  sx.drawImage(img, (cols - dw) / 2, (rows - dh) / 2, dw, dh);
  let px;
  try { px = sx.getImageData(0, 0, cols, rows).data; } catch { return; } // file:// taints canvas
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  g.fillStyle = '#f7f5f0'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1b1d';
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = (y * cols + x) * 4, lum = (px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11) / 255;
    const r = (1 - lum) * step * .62;
    if (r > .4) { g.beginPath(); g.arc(x * step + step / 2, y * step + step / 2, r, 0, 7); g.fill(); }
  }
  box.appendChild(c);
}
if (!reduce) document.querySelectorAll('.card__img img').forEach(img => {
  img.complete && img.naturalWidth ? halftone(img) : img.addEventListener('load', () => halftone(img), { once: true });
});
// touch screens have no hover: develop the photo when the card reaches the middle of the screen
if (!canHover) {
  document.querySelector('.hint').textContent = 'Swipe through the projects.';
  const dev = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('dev', e.isIntersecting)),
    { rootMargin: '-30% -25% -30% -25%' });
  document.querySelectorAll('.card').forEach(c => dev.observe(c));
}

/* enquiry form -> FormSubmit (free, no backend). First submission sends an activation email to the inbox. */
const form = document.getElementById('enquiryForm');
const status = form.querySelector('.form__status');
form.addEventListener('submit', async e => {
  e.preventDefault();
  let ok = true;
  form.querySelectorAll('[required], [pattern], [type=email]').forEach(f => {
    f.classList.toggle('bad', !f.checkValidity()); ok &&= f.checkValidity();
  });
  if (!ok) { status.className = 'form__status err'; status.textContent = 'Please fill in your name, a valid phone number and the project type.'; return; }
  const btn = form.querySelector('button'); btn.disabled = true;
  status.className = 'form__status'; status.textContent = 'Sending…';
  const data = Object.fromEntries(new FormData(form));
  data._subject = `New enquiry: ${data.project_type} — ${data.name}`;
  data._template = 'table';
  try {
    const res = await fetch('https://formsubmit.co/ajax/manthaarchitects@gmail.com', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error(res.status);
    form.reset();
    status.className = 'form__status ok';
    status.textContent = 'Thank you. We have your enquiry and will call you within a working day.';
  } catch {
    status.className = 'form__status err';
    status.innerHTML = 'Could not send right now. Please call <a href="tel:+919980879103">99808 79103</a> or <a href="https://wa.me/919980879103">WhatsApp us</a>.';
  } finally { btn.disabled = false; }
});

/* section menu: native <dialog> gives focus trapping and Esc-to-close */
const menu = document.getElementById('menu');
document.querySelector('.nav .nav__menu').addEventListener('click', () => menu.showModal());
menu.querySelector('.menu__close').addEventListener('click', () => menu.close());
menu.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', () => menu.close()));
// highlight the section you are currently in
const links = [...menu.querySelectorAll('.menu__list a')];
const spy = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) links.forEach(a => a.hash === '#' + e.target.id ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'));
}), { rootMargin: '-45% 0px -50% 0px' });
links.forEach(a => spy.observe(document.querySelector(a.hash)));
