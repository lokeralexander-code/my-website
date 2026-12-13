// The home page: a desktop. Windows open from the icons, the menus and the Start menu,
// and can be dragged by their title bars. Projects are listed like tour dates.
// Needs /assets/projects.js (projects) and /assets/site.js (track, pixelIcon, coverThumb, noRef).

(function () {
'use strict';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const WIDE = matchMedia('(min-width: 900px)');   // below this the windows stack instead of floating

// ============ ANALYTICS ============
const params = new URLSearchParams(location.search);
track('portfolio_loaded', {
  referrer: document.referrer || 'direct',
  utm_source: params.get('utm_source') || '',
  utm_medium: params.get('utm_medium') || '',
});
trackPageView('home');

// icons drawn from site.js
$$('[data-icon]').forEach(el => { el.innerHTML = pixelIcon(el.dataset.icon); });

// ============ PROJECTS, LISTED LIKE TOUR DATES ============
function rowHtml(p) {
  const flags = [p.wip && ['WIP', 'flag-wip'], p.wet && ['WET', ''], p.warg && ['WARG', '']]
    .filter(Boolean).map(([t, c]) => `<i class="flag ${c}">${t}</i>`).join('');
  return `<li><a class="row" href="/${p.slug}">
      <span class="row-date">${p.dates || p.year}</span>
      <span class="row-main"><span class="row-name">${p.displayName}${flags}</span><span class="row-sub">${p.tags.join(' · ')}</span></span>
      <span class="row-go">Open</span>
    </a></li>`;
}
const main = projects.filter(p => !p.archived), archived = projects.filter(p => p.archived);
$('#rows-main').innerHTML = main.map(rowHtml).join('');
$('#rows-archived').innerHTML = archived.map(rowHtml).join('');
$('#rows-more').textContent = `Archived · older & smaller projects (${archived.length})`;

// ============ THE BANNER: each render, pixelated, one after another ============
(() => {
  const banner = $('#banner'), canvas = $('#banner-canvas'), now = $('#banner-now');
  const ctx = canvas.getContext('2d');
  const slides = main.filter(p => p.cover);
  if (!slides.length) return;
  const W = canvas.width, H = canvas.height;
  const images = slides.map(p => {
    const im = new Image();
    im.referrerPolicy = 'no-referrer';
    im.decoding = 'async';
    im.src = coverThumb(p.cover);
    return im;
  });
  // the next picture is drawn off-screen, then copied over in random blocks: a pixel dissolve
  const next = document.createElement('canvas');
  next.width = W; next.height = H;
  const nctx = next.getContext('2d');
  const B = 11, cols = Math.ceil(W / B), rows = Math.ceil(H / B);
  let index = 0, timer = 0, dissolving = 0, paused = false;

  function paint(target, i) {
    const im = images[i], p = slides[i];
    target.fillStyle = '#000';
    target.fillRect(0, 0, W, H);
    if (!im.complete || !im.naturalWidth) return false;
    const s = Math.max(W / im.naturalWidth, H / im.naturalHeight);
    const w = im.naturalWidth * s, h = im.naturalHeight * s;
    const [px, py] = (p.coverPos || '50% 50%').split(' ').map(v => parseFloat(v) / 100);
    target.drawImage(im, (W - w) * px, (H - h) * py, w, h);
    return true;
  }
  function label(i) {
    const p = slides[i];
    now.textContent = `${p.catalog} · ${p.displayName}`;
    banner.href = '/' + p.slug;
    banner.setAttribute('aria-label', `Open ${p.displayName}`);
  }
  function show(i, instant) {
    index = i;
    label(i);
    if (!paint(nctx, i)) {   // not loaded yet: draw it when it is
      images[i].addEventListener('load', () => { if (index === i) show(i, true); }, { once: true });
      if (instant) ctx.drawImage(next, 0, 0);
      return;
    }
    cancelAnimationFrame(dissolving);
    if (instant || REDUCED) { ctx.drawImage(next, 0, 0); return; }
    const blocks = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) blocks.push([x * B, y * B]);
    for (let k = blocks.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [blocks[k], blocks[j]] = [blocks[j], blocks[k]]; }
    const perFrame = Math.ceil(blocks.length / 14);
    const step = () => {
      for (const [x, y] of blocks.splice(0, perFrame)) ctx.drawImage(next, x, y, B, B, x, y, B, B);
      if (blocks.length) dissolving = requestAnimationFrame(step);
    };
    step();
  }
  function schedule() {
    clearTimeout(timer);
    if (REDUCED || slides.length < 2) return;
    timer = setTimeout(() => { if (!paused && !document.hidden) show((index + 1) % slides.length); schedule(); }, 3800);
  }
  banner.addEventListener('pointerenter', () => { paused = true; });
  banner.addEventListener('pointerleave', () => { paused = false; });
  banner.addEventListener('click', () => track('banner_opened', { project: slides[index].displayName }));
  show(0, true);
  schedule();
})();

// ============ RECORDS ROLLING ALONG THE HORIZON LINES ============
// One on each line, drawn as pixel art like the trees: every frame the record is redrawn
// pixel by pixel at its current angle on a tiny grid, then shown at 2 screen pixels a cell.
// A record rolls, it doesn't slide: it turns by the distance travelled over its radius.
(() => {
  const desk = document.getElementById('desktop');
  const BLUE = [11, 29, 184], WHITE = [255, 255, 255];
  const CELL = 2;
  const RECORDS = [{ R: 15, speed: 64, phase: 0 }, { R: 12, speed: 50, phase: .55 }];
  const lines = $$('.horizon');
  const rollers = lines.map((line, i) => {
    const spec = RECORDS[i], n = spec.R * 2 + 1;
    const el = document.createElement('div');
    el.className = 'roller';
    const cv = document.createElement('canvas');
    cv.width = cv.height = n;
    cv.style.width = cv.style.height = n * CELL + 'px';
    el.appendChild(cv);
    line.appendChild(el);
    return { el, ctx: cv.getContext('2d'), img: new ImageData(n, n), n, R: spec.R, spec, step: -1 };
  });

  // what colour each cell is, for a record turned by `angle`
  function paint(r, angle) {
    const { img, n, R } = r, d = img.data, c = R, label = R * .38, TAU = 2 * Math.PI;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const dx = i - c, dy = j - c, rr = Math.hypot(dx, dy);
        let col = null;
        if (rr <= R + .45) {
          let a = Math.atan2(dy, dx) - angle;
          a = ((a % TAU) + TAU) % TAU;                                      // 0..2π, turning with the record
          if (rr > R - .55) col = WHITE;                                    // the rim
          else if (rr <= 1.1) col = BLUE;                                   // spindle hole
          else if (rr <= label + .5) {                                      // the label, with a notch
            col = (a > 4.45 && a < 4.98 && rr > label * .4 && rr < label - .3) ? BLUE : WHITE;
          } else if (rr < label + 1.5) col = BLUE;                         // gap round the label
          else {
            const groove = Math.abs(rr - (R - 3)) < .5 || Math.abs(rr - (R - 6)) < .5 || (R > 13 && Math.abs(rr - (R - 9)) < .5);
            const glint = a > 2.1 && a < 2.5 && rr > label + 2 && rr < R - 1.5;
            col = (groove || glint) ? WHITE : BLUE;
          }
        }
        const k = (j * n + i) * 4;
        if (col) { d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = 255; }
        else d[k + 3] = 0;
      }
    }
    r.ctx.putImageData(img, 0, 0);
  }

  const t0 = performance.now();
  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - last < 33) return;                                            // ~30 fps is plenty
    last = now;
    const width = desk.clientWidth;
    for (const r of rollers) {
      const size = r.n * CELL, run = Math.max(0, width - size);
      if (!run) continue;
      const T = run / r.spec.speed * 1000;                                  // one pass, in ms
      const p = ((now - t0) / T + r.spec.phase * 2) % 2;
      const u = p < 1 ? p : 2 - p;                                          // there and back
      const x = run * (1 - Math.cos(Math.PI * u)) / 2;                      // easing in and out at each end
      r.el.style.transform = `translateX(${Math.round(x / CELL) * CELL}px)`;
      const angle = x / (r.R * CELL);                                       // radians rolled
      const step = Math.round(angle / (Math.PI / 48));                      // redraw only when it visibly turns
      if (step !== r.step) { r.step = step; paint(r, step * Math.PI / 48); }
    }
  }
  if (REDUCED) rollers.forEach(r => paint(r, 0));
  else requestAnimationFrame(frame);
})();

// ============ WINDOWS ============
const desk = $('#desktop');
const wins = Object.fromEntries($$('.dwin').map(w => [w.dataset.win, w]));
let z = 20, cascade = 0;

function focusWin(w) {
  w.style.zIndex = ++z;
}

// where a window first appears, as a fraction of the desktop (it can be dragged anywhere after)
const SPOTS = {
  archived: [0.66, 280],
};
function place(w) {
  if (!WIDE.matches || w.dataset.placed) return;
  const d = desk.getBoundingClientRect();
  const spot = SPOTS[w.dataset.win];
  if (!spot) return;
  const ww = w.offsetWidth;
  let left = d.width * spot[0] - ww / 2 + cascade * 24;
  let top = spot[1] + cascade * 24;
  left = Math.max(8, Math.min(left, d.width - ww - 8));
  w.style.left = left + 'px';
  w.style.top = top + 'px';
  w.dataset.placed = '1';
  cascade = (cascade + 1) % 4;
}

function openWindow(id) {
  if (id === 'gallery') { openPcbGallery(); return; }
  const w = wins[id];
  if (!w) return;
  const wasHidden = w.hidden;
  w.hidden = false;
  if (wasHidden) {
    w.style.animation = 'none'; void w.offsetWidth; w.style.animation = '';   // replay the opening
    place(w);
    track('window_opened', { window: id });
  }
  focusWin(w);
  if (!WIDE.matches) w.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
}
function closeWindow(w) {
  w.hidden = true;
}
window.openWindow = openWindow;   // the Start menu (site.js) opens windows through this

// clicks: anything with data-open opens that window; close boxes close theirs
document.addEventListener('click', e => {
  const opener = e.target.closest('[data-open]');
  if (opener && !opener.closest('#tb-menu')) {
    e.preventDefault();
    $$('.icon.is-selected').forEach(i => i.classList.remove('is-selected'));
    if (opener.classList.contains('icon')) opener.classList.add('is-selected');
    openWindow(opener.dataset.open);
    return;
  }
  const close = e.target.closest('.dwin [data-close]');
  if (close) closeWindow(close.closest('.dwin'));
});

// bring a window forward when you touch it; drag it by its title bar
desk.addEventListener('pointerdown', e => {
  const w = e.target.closest('.dwin');
  if (!w) return;
  focusWin(w);
  const bar = e.target.closest('.win-title');
  if (!bar || e.target.closest('button') || !WIDE.matches || e.button !== 0) return;
  e.preventDefault();
  const d = desk.getBoundingClientRect(), r = w.getBoundingClientRect();
  const ox = e.clientX - r.left, oy = e.clientY - r.top;
  w.classList.add('dragging');
  bar.setPointerCapture(e.pointerId);
  const move = ev => {
    const left = Math.max(-r.width + 90, Math.min(ev.clientX - d.left - ox, d.width - 90));
    const top = Math.max(0, Math.min(ev.clientY - d.top - oy, d.height - 40));
    w.style.left = left + 'px';
    w.style.top = top + 'px';
  };
  const end = () => {
    w.classList.remove('dragging');
    w.dataset.placed = '1';
    bar.removeEventListener('pointermove', move);
    bar.removeEventListener('pointerup', end);
    bar.removeEventListener('pointercancel', end);
  };
  bar.addEventListener('pointermove', move);
  bar.addEventListener('pointerup', end);
  bar.addEventListener('pointercancel', end);
});
// clicking the bare desktop deselects icons
desk.addEventListener('click', e => {
  if (!e.target.closest('.icon')) $$('.icon.is-selected').forEach(i => i.classList.remove('is-selected'));
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if ($('#pcb-gallery').classList.contains('open') || ($('#lightbox') && $('#lightbox').classList.contains('open'))) return;
  const open = $$('.dwin:not([hidden])').filter(w => w.dataset.win !== 'projects')
    .sort((a, b) => (+b.style.zIndex || 0) - (+a.style.zIndex || 0));
  if (open[0]) closeWindow(open[0]);
});

// ============ THE CAT ============
// A little pixel cat sits on top of the Co-ops tab. Every so often it hops onto the name,
// walks along the tops of the letters, bats one with its paw, and goes home.
(() => {
  const title = $('.desk-title'), tab = $('.coop-tab');
  // split the name into letters so the cat can bat them one at a time
  title.setAttribute('aria-label', title.textContent.trim());
  title.innerHTML = title.textContent.trim().split(/\s+/).map(w =>
    `<span class="word" aria-hidden="true">${[...w].map(c => `<span class="ltr">${c}</span>`).join('')}</span>`).join(' ');
  const letters = $$('.ltr', title);

  // the cat, drawn on a 22x15 pixel grid, facing right; one group per pose
  const W = '#fff', B = '#0B1DB8';
  const head = [[14,4,6,5],[14,2,2,2],[18,2,2,2],[17,5,1,1,B]];
  const body = [[5,7,10,4],[4,7,1,1],[3,6,1,1],[2,3,1,3]];
  const leg = (x, down) => [x, 11, 1, down ? 4 : 2];
  const POSES = {
    stand: [...body, ...head, leg(5,1), leg(7,1), leg(12,1), leg(14,1)],
    walkA: [...body, ...head, leg(5,1), leg(7,0), leg(12,0), leg(14,1)],
    walkB: [...body, ...head, leg(5,0), leg(7,1), leg(12,1), leg(14,0)],
    paw1:  [...body, ...head, leg(5,1), leg(7,1), leg(12,1), [15,9,2,1], [16,8,1,1]],
    paw2:  [...body, ...head, leg(5,1), leg(7,1), leg(12,1), [15,11,1,1], [16,12,1,3]],
    jump:  [...body, ...head, [3,10,2,1], [2,11,2,1], [15,10,2,1], [16,11,2,1]],
    sit:   [[5,10,10,5],[13,7,6,5],[13,5,2,2],[17,5,2,2],[16,8,1,1,B],[2,13,3,1],[1,11,1,2],[2,10,1,1]],
  };
  const svg = `<svg viewBox="0 0 22 15" shape-rendering="crispEdges">${Object.entries(POSES).map(([name, rects]) =>
    `<g data-p="${name}">${rects.map(([x, y, w, h, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c || W}"/>`).join('')}</g>`).join('')}</svg>`;
  const cat = document.createElement('div');
  cat.className = 'cat';
  cat.setAttribute('aria-hidden', 'true');
  cat.innerHTML = svg;
  desk.appendChild(cat);
  const CW = 55, CH = 38;   // matches .cat in home.css

  let x = 0, y = 0, dir = -1, gen = 0;
  const pose = p => { cat.dataset.pose = p; };
  const put = () => { cat.style.transform = `translate(${(x - CW / 2).toFixed(1)}px,${(y - CH).toFixed(1)}px) scaleX(${dir})`; };
  const nap = ms => new Promise(res => setTimeout(res, ms));
  const rand = (a, b) => a + Math.random() * (b - a);

  // where things are, in desktop coordinates: the tops of the letters (first line only),
  // and the top edge of the Co-ops tab when it's pinned in the corner
  function layout() {
    const d = desk.getBoundingClientRect();
    const cs = getComputedStyle(title);
    const fs = parseFloat(cs.fontSize), lh = parseFloat(cs.lineHeight) || fs;
    const m = Object.assign(document.createElement('canvas').getContext('2d'), { font: `${fs}px VT323` }).measureText('A');
    const capTop = (lh - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent - m.actualBoundingBoxAscent;
    const top0 = letters[0].getBoundingClientRect().top;
    const words = $$('.word', title);
    const row = letters.filter(l => Math.abs(l.getBoundingClientRect().top - top0) < 4).map(l => {
      const r = l.getBoundingClientRect();
      return { el: l, x: r.left - d.left + r.width / 2, left: r.left - d.left, right: r.right - d.left, word: words.indexOf(l.parentElement) };
    });
    // the space between ALEXANDER and LOKER, when both are on the first line: the cat jumps it
    const w0 = row.filter(r => r.word === 0), w1 = row.filter(r => r.word === 1);
    const gap = w0.length && w1.length ? { l: w0[w0.length - 1].right - 12, r: w1[0].left + 12 } : null;
    const floor = top0 - d.top + capTop;
    const rightEnd = row[row.length - 1].right - 14;
    let ledge = null;
    if (getComputedStyle(tab).position === 'absolute') {
      const t = tab.getBoundingClientRect();
      ledge = { y: t.top - d.top, from: t.left - d.left + 26, home: t.right - d.left - 46 };
    }
    return { row, floor, rightEnd, ledge, gap, home: ledge ? { x: ledge.home, y: ledge.y } : { x: rightEnd, y: floor } };
  }

  function walk(toX, g) {
    pose('walkA');
    dir = toX < x ? -1 : 1;
    return new Promise(res => {
      let last = performance.now(), travelled = 0;
      const step = now => {
        if (g !== gen) return res(false);
        const dt = Math.min(.05, (now - last) / 1000); last = now;
        const move = Math.min(Math.abs(toX - x), 78 * dt);
        x += Math.sign(toX - x) * move; travelled += move;
        pose(Math.floor(travelled / 9) % 2 ? 'walkB' : 'walkA');
        put();
        if (Math.abs(toX - x) < .5) { x = toX; put(); pose('stand'); res(true); }
        else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }
  function jump(toX, toY, g) {
    pose('jump');
    dir = toX < x ? -1 : 1;
    const x0 = x, y0 = y, t0 = performance.now(), T = 520;
    const arc = Math.max(10, Math.min(40, (y0 + toY) / 2 - CH - 4));   // stays inside the desktop
    return new Promise(res => {
      const step = now => {
        if (g !== gen) return res(false);
        const t = Math.min(1, (now - t0) / T);
        x = x0 + (toX - x0) * t;
        y = y0 + (toY - y0) * t - arc * Math.sin(Math.PI * t);
        put();
        if (t < 1) requestAnimationFrame(step); else { pose('stand'); res(true); }
      };
      requestAnimationFrame(step);
    });
  }
  async function bat(letter, g) {
    for (let n = 0, swipes = Math.random() < .5 ? 1 : 2; n < swipes; n++) {
      pose('paw1'); await nap(170); if (g !== gen) return;
      pose('paw2');
      letter.classList.remove('batted'); void letter.offsetWidth; letter.classList.add('batted');
      await nap(260); if (g !== gen) return;
    }
    pose('stand');
  }

  async function life(g) {
    let L = layout();
    x = L.home.x; y = L.home.y; dir = -1; pose('sit'); put();
    cat.classList.add('ready');
    if (REDUCED) return;
    let lastLetter = null;
    while (g === gen) {
      await nap(rand(5000, 11000));
      if (g !== gen) return;
      if (document.hidden || $('#pcb-gallery').classList.contains('open')) continue;
      L = layout();
      const choices = L.row.filter(r => r.el !== lastLetter);
      const target = choices[Math.floor(Math.random() * choices.length)];
      lastLetter = target.el;
      pose('stand'); await nap(400);
      if (L.ledge) {
        if (!await walk(L.ledge.from, g)) return;
        if (!await jump(L.rightEnd, L.floor, g)) return;
      }
      const leap = L.gap && target.word === 0;
      if (leap) {
        if (!await walk(L.gap.r, g)) return;
        if (!await jump(L.gap.l, L.floor, g)) return;
      }
      if (!await walk(target.x + (target.x < x ? 16 : -16), g)) return;
      dir = target.x < x ? -1 : 1; put();
      await nap(350); await bat(target.el, g); if (g !== gen) return;
      await nap(rand(400, 900));
      if (leap) {
        if (!await walk(L.gap.l, g)) return;
        if (!await jump(L.gap.r, L.floor, g)) return;
      }
      if (L.ledge) {
        if (!await walk(L.rightEnd, g)) return;
        if (!await jump(L.ledge.from, L.ledge.y, g)) return;
      }
      if (!await walk(L.home.x, g)) return;
      dir = -1; put(); pose('sit');
    }
  }

  // a scratch behind the ears
  cat.addEventListener('click', () => {
    const h = document.createElement('span');
    h.className = 'cat-heart';
    h.textContent = '♥';
    h.style.left = x + 'px';
    h.style.top = (y - CH - 8) + 'px';
    desk.appendChild(h);
    setTimeout(() => h.remove(), 1200);
    track('cat_petted');
  });

  let resizeTimer = 0;
  addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => life(++gen), 250); });
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => life(++gen));
})();

// ============ PCB GALLERY ============
const pcbSlides = [
  {
    title: 'Digital Audio Player',
    date: 'September, 2026 – Present',
    description: "The PCB for the Digital Audio Player project is now past the schematic phase. It uses an ESP32-S3 to read FLAC/MP3 files off a microSD card (uploaded via USB-C), which then communicates over I²S with an ES9038Q2M DAC. The DAC's output passes through an OPA1612 I/V conversion and summing stage, and is finally driven out by a low-impedance OPA1622 headphone output. The full power tree, audio chain and more can be seen on the <a href='/digital-audio-player'>project page</a>.",
    stackup: 'dap',   // adds the PCB 2D Stackup button under the images
    grid: 'dap-quad',   // two columns: the board renders, then the four sheets
    images: [
      { src: 'https://i.imgur.com/8Voxyw5.png', alt: 'PCB Revision 4, top' },
      { src: 'https://i.imgur.com/Kyft4jB.png', alt: 'PCB Revision 4, bottom' },
      { src: 'https://i.imgur.com/mnr3Pr6.png', alt: 'Power schematic' },
      { src: 'https://i.imgur.com/jClROfQ.png', alt: 'Audio schematic' },
      { src: 'https://i.imgur.com/yXlSFoK.png', alt: 'Peripherals schematic' },
      { src: 'https://i.imgur.com/4RgcvhO.png', alt: 'MCU schematic' },
    ],
  },
  {
    title: 'RasPi LTE HAT - WARG',
    date: 'October, 2026 – Present',
    description: "This Raspberry Pi HAT gives the WARG drone an LTE and GPS link, so photos, and maybe some low-res video, can be sent back over cellular. It is built around a SIM7600NA-H modem powered by a TPS7A7002 LDO (5V to 3.8V), with a HEF4053 mux to switch between two SIM cards and a bias tee for an active GPS antenna. There is no MCU, so everything direct-connects to the Pi over UART. More can be seen on the <a href='/raspi-lte-hat'>project page</a>.",
    stackup: 'lte',   // adds the PCB 2D Stackup button under the images
    images: [
      { src: 'https://i.imgur.com/aonQFKS.png', alt: 'PCB Revision B, isometric' },
      { src: 'https://i.imgur.com/FaLorTB.png', alt: 'PCB Revision B, top' },
      { src: 'https://i.imgur.com/zLcbvKO.png', alt: 'PCB Revision B, bottom' },
      { src: 'https://i.imgur.com/tS3h9zc.png', alt: 'Modem schematic' },
      { src: 'https://i.imgur.com/f3pKiXY.png', alt: 'Power schematic' },
      { src: 'https://i.imgur.com/wXBIM0C.png', alt: 'Overall schematic' },
    ],
  },
  {
    title: 'Companion Robot: Custom BMS PCB',
    date: 'September, 2026',
    description: "Before resuming this project this September, I realized something after my time being an intern at WET, that the battery was in grave danger and I had no protection or proper power distribution from the battery, and furthermore, if the servos stall and I'm running them from the raspberry pi, it will overcurrent and potentially break. So, I decided to make a BQ Charger, and two independent boost chips on one PCB for the Companion Robot to keep the battery properly charged and safe, while properly distributing power.",
    hero: { src: '/assets/robot-bms-assembled.jpg', alt: 'Assembled Companion Robot BMS PCB', caption: 'Hand soldered 0402 through 1210 components onto the custom PCB, now fully assembled.' },
    images: [
      { src: 'https://i.imgur.com/8A9O206.png', alt: 'Companion Robot BMS PCB 3D Render' },
      { src: 'https://i.imgur.com/mgEva7n.png', alt: 'Companion Robot BMS Schematic' },
      { src: 'https://i.imgur.com/XmN199r.png', alt: 'Top Layer' },
      { src: 'https://i.imgur.com/2yImrA4.png', alt: 'GND Layer' },
      { src: 'https://i.imgur.com/KkrbtKV.png', alt: 'Power (SYS) Layer' },
      { src: 'https://i.imgur.com/hqRvEFm.png', alt: 'Bottom Layer' },
    ],
  },
  {
    title: 'DMX Handheld Tester',
    date: 'June – August, 2026',
    description: "This board is the brain of the DMX Handheld Tester: it runs a Raspberry Pi CM4 off a BQ25620 battery charger, talks I²C to the BMS and SPI to the onboard LCD, and drives DMX fixtures over UART so anybody can test a full lighting rig via the pre-programmed light fixture settings, or using a USB-A Python inject, can test their light rigs their own way.",
    images: [
      { src: 'https://i.imgur.com/I25zgLJ.png', alt: 'DMX Tester PCB 3D Render 1' },
      { src: 'https://i.imgur.com/JUeLQiT.png', alt: 'DMX Tester PCB 3D Render 2' },
      { src: 'https://i.imgur.com/ylxllao.png', alt: 'DMX Tester PCB 3D Render 3' },
    ],
  },
  {
    title: 'WARG Onboarding: LDO Regulator',
    date: 'August, 2026',
    description: 'I designed this LDO 5V to 3.3V PCB for the WARG onboarding, I decided to challenge myself by using a USB-C, and a more filter-intensive IC.',
    images: [
      { src: 'https://i.imgur.com/YR80CL9.png', alt: 'WARG LDO Schematic' },
      { src: 'https://i.imgur.com/xHXgjE0.png', alt: 'WARG LDO PCB Layout' },
      { src: 'https://i.imgur.com/Y4gwe5D.png', alt: 'WARG LDO PCB 3D Render' },
    ],
  },
  {
    title: 'Biotron: UVLO',
    date: 'March, 2026',
    description: "This under-voltage lockout board was one of my first real PCBs, designed to cut power to the exoskeleton before a low battery could damage the motors. I was pretty inexperienced with Altium and analog design at the time, but it was a great learning opportunity; looking back at it now, I can tell how much I've grown since.",
    images: [
      { src: 'https://i.imgur.com/8sH0tmw.png', alt: 'UVLO Schematic' },
      { src: 'https://i.imgur.com/2eqVgzw.png', alt: 'UVLO PCB Board' },
    ],
  },
  {
    title: 'More to Come',
    date: '',
    description: '',
    images: [],
    placeholder: true,
  },
];

let pcbIndex = 0;

function renderPcbSlide(i) {
  const slide = pcbSlides[i];
  const el = $('#pcb-gallery-content');
  if (slide.placeholder) {
    el.innerHTML = `<div class="pcb-slide-placeholder">${slide.title}</div>`;
  } else {
    const rowClass = slide.grid || (slide.images.length >= 3 ? 'detail-img-row-3' : 'detail-img-row');
    const imagesHtml = slide.images.map(img =>
      `<img class="zoomable" src="${img.src}" alt="${img.alt}" onclick="openLightbox(this.src,this.alt)">`
    ).join('');
    el.innerHTML = noRef(`
      <h2 class="pcb-slide-title">${slide.title}</h2>
      <p class="pcb-slide-date">${slide.date}</p>
      <p class="pcb-slide-desc">${slide.description}</p>
      ${slide.hero ? `<figure class="pcb-photo"><img class="zoomable" src="${slide.hero.src}" alt="${slide.hero.alt}" onclick="openLightbox(this.src,this.alt)"><figcaption>${slide.hero.caption}</figcaption></figure>` : ''}
      <div class="${rowClass}">${imagesHtml}</div>
      ${slide.stackup ? pcbStackupHtml(slide.stackup) : ''}
    `);
  }
  el.classList.remove('pcb-slide-fade');
  void el.offsetWidth;   // restart the animation
  el.classList.add('pcb-slide-fade');
  $('#pcb-gallery-scroll').scrollTop = 0;
  $$('.pcb-gallery-dot').forEach((dot, idx) => dot.classList.toggle('active', idx === i));
  $('#pcb-gallery .win-label').textContent = `PCB Gallery · ${i + 1} of ${pcbSlides.length}`;
}

function buildPcbDots() {
  const container = document.createElement('div');
  container.className = 'pcb-gallery-dots';
  pcbSlides.forEach(() => {
    const dot = document.createElement('div');
    dot.className = 'pcb-gallery-dot';
    container.appendChild(dot);
  });
  // Appended to <body>, not inside #pcb-gallery: that element gets an animated transform
  // (the opening animation), which makes it the containing block for position:fixed children.
  document.body.appendChild(container);
}

function openPcbGallery() {
  pcbIndex = 0;
  if (!$('.pcb-gallery-dots')) buildPcbDots();
  renderPcbSlide(pcbIndex);
  $('#pcb-gallery').classList.add('open');
  $('#pcb-gallery-arrow-left').style.display = 'flex';
  $('#pcb-gallery-arrow-right').style.display = 'flex';
  $('.pcb-gallery-dots').style.display = 'flex';
  document.body.style.overflow = 'hidden';
  track('pcb_gallery_opened');
  trackPageView('pcb-gallery');
}

function closePcbGallery() {
  $('#pcb-gallery').classList.remove('open');
  $('#pcb-gallery-arrow-left').style.display = 'none';
  $('#pcb-gallery-arrow-right').style.display = 'none';
  $('.pcb-gallery-dots').style.display = 'none';
  document.body.style.overflow = '';
  track('pcb_gallery_closed');
  trackPageView('home');
}

function nextPcbSlide() {
  pcbIndex = (pcbIndex + 1) % pcbSlides.length;
  renderPcbSlide(pcbIndex);
  track('pcb_gallery_next', { slide: pcbSlides[pcbIndex].title });
  trackPageView('pcb-gallery/' + pcbIndex);
}

function prevPcbSlide() {
  pcbIndex = (pcbIndex - 1 + pcbSlides.length) % pcbSlides.length;
  renderPcbSlide(pcbIndex);
  track('pcb_gallery_prev', { slide: pcbSlides[pcbIndex].title });
  trackPageView('pcb-gallery/' + pcbIndex);
}

// arrow keys flip through the gallery
document.addEventListener('keydown', e => {
  const lbOpen = $('#lightbox') && $('#lightbox').classList.contains('open');
  if (!$('#pcb-gallery').classList.contains('open') || lbOpen) return;
  if (e.key === 'ArrowRight') nextPcbSlide();
  else if (e.key === 'ArrowLeft') prevPcbSlide();
});

// the inline onclick handlers in index.html (and site.js's Escape key) call these
Object.assign(window, { openPcbGallery, closePcbGallery, nextPcbSlide, prevPcbSlide });
})();
