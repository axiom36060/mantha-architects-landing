const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canHover = matchMedia('(hover: hover)').matches;
document.getElementById('yr').textContent = new Date().getFullYear();

/* scroll reveals */
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('[data-reveal]').forEach(el => io.observe(el));

/* hero: the drawing becomes the building, on a 3D-tilting card */
const card = document.getElementById('heroCard');
if (!canHover) document.querySelector('.caption').lastChild.textContent = ' Touch the drawing — it becomes the building.';
let px = null, py = null, tiltX = 0, tiltY = 0, s = 0;
card.addEventListener('pointermove', e => {
  const r = card.getBoundingClientRect();
  px = (e.clientX - r.left) / r.width; py = (e.clientY - r.top) / r.height;
  tiltY = (px - .5) * 10; tiltX = (.5 - py) * 8;
});
card.addEventListener('pointerleave', () => { px = py = null; tiltX = tiltY = 0; });

function heroFrame(t) {
  const inside = px !== null;
  // idle: the lens wanders by itself so phones and first-time visitors see the effect
  const x = inside ? px : .5 + .28 * Math.sin(t / 1700);
  const y = inside ? py : .5 + .2 * Math.sin(t / 1100);
  s += ((inside ? 210 : 150) - s) * .08;
  const sc = Math.min(Math.max(-card.getBoundingClientRect().top / innerHeight, 0), 1);
  card.style.setProperty('--x', x * 100 + '%');
  card.style.setProperty('--y', y * 100 + '%');
  card.style.setProperty('--s', s + 'px');
  card.style.setProperty('--rx', tiltX + sc * 14 + 'deg');
  card.style.setProperty('--ry', tiltY + 'deg');
  requestAnimationFrame(heroFrame);
}
if (reduce) card.style.setProperty('--s', '200%');
else requestAnimationFrame(heroFrame);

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
