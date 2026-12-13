// Shared behaviour for the home page and every project page.
// Loaded after /assets/projects.js, which defines `projects`.
// The look is an old computer desktop: a taskbar along the top, and everything else in windows.

// ============ ANALYTICS ============
const isBot = /bot|crawl|spider|slurp|googlebot|bingbot|yandex|baidu|duckduck|facebookexternalhit|twitterbot|linkedinbot|semrush|ahref/i.test(navigator.userAgent);
function track(eventName, props) {
  if (isBot) return;
  if (typeof window.va === 'function') window.va('event', Object.assign({ name: eventName }, props || {}));
}
function trackPageView(pageName) {
  if (isBot) return;
  if (typeof window.va === 'function') window.va('pageview', { path: '/' + pageName });
}

// ============ IMAGES ============
// imgur refuses images to a page served from localhost (a local preview) unless the request
// carries no referrer. Only images get this: YouTube embeds need the referrer to play.
function noRef(html) {
  return html.replace(/<img(?![^>]*referrerpolicy)/g, '<img referrerpolicy="no-referrer"');
}
// imgur keeps smaller copies of every upload: a size letter before the extension (l = 640px)
function coverThumb(url) {
  const m = /^(https:\/\/i\.imgur\.com\/\w+)\.\w+$/.exec(url || '');
  return m ? m[1] + 'l.jpg' : url;
}

// ============ PIXEL ICONS ============
// Little 16x16 icons for the desktop, the Start menu and window title bars.
const PIXEL_ICONS = {
  folder: '<path d="M1.5 3.5h5l1 1.5h7v9.5h-13z" fill="#F4C842" stroke="#3a2a00"/><path d="M2 7.5h12" stroke="#FFF1A8"/>',
  archive: '<rect x="1.5" y="5.5" width="13" height="9" fill="#C89A5B" stroke="#3a2410"/><rect x=".5" y="2.5" width="15" height="3" fill="#E3B97E" stroke="#3a2410"/><rect x="6" y="7.5" width="4" height="2" fill="#3a2410"/>',
  chip: '<path d="M5 1v2.5M8 1v2.5M11 1v2.5M5 12.5V15M8 12.5V15M11 12.5V15M1 5h2.5M1 8h2.5M1 11h2.5M12.5 5H15M12.5 8H15M12.5 11H15" stroke="#E0B84A"/><rect x="3.5" y="3.5" width="9" height="9" fill="#1F7A3A" stroke="#0b3018"/><rect x="5.5" y="5.5" width="5" height="5" fill="#1b1b1b"/>',
  doc: '<path d="M3.5 1.5h6l3 3v10h-9z" fill="#fff" stroke="#222"/><path d="M9.5 1.5v3h3" fill="none" stroke="#222"/><path d="M5 6.5h5M5 8h5" stroke="#999"/><rect x="3.5" y="10" width="9" height="3" fill="#D02020"/>',
  record: '<circle cx="8" cy="8" r="6.5" fill="#151515" stroke="#000"/><circle cx="8" cy="8" r="4.5" fill="none" stroke="#3a3a3a"/><circle cx="8" cy="8" r="2.4" fill="#E8452C"/><circle cx="8" cy="8" r=".8" fill="#fff"/>',
  briefcase: '<path d="M5.5 5.5v-2h5v2" fill="none" stroke="#2a1608"/><rect x="1.5" y="5.5" width="13" height="8" fill="#8B5A2B" stroke="#2a1608"/><path d="M1.5 9h13" stroke="#2a1608"/><rect x="7" y="8" width="2" height="2" fill="#E0B84A"/>',
  mail: '<rect x="1.5" y="3.5" width="13" height="9" fill="#fff" stroke="#222"/><path d="M1.5 3.5L8 9l6.5-5.5" fill="none" stroke="#222"/>',
  phone: '<path d="M4.5 1.5h3l1 3-2 1.5c.8 2 2 3.2 4 4l1.5-2 3 1v3c0 1-1 1.5-2 1.5C6.5 13 3 9.5 3 3.5c0-1 .5-2 1.5-2z" fill="#E8452C" stroke="#222"/>',
  computer: '<rect x="2.5" y="2.5" width="11" height="8" fill="#0B1DB8" stroke="#222"/><path d="M4 4h4" stroke="#7FA0FF"/><rect x="6" y="10.5" width="4" height="1.5" fill="#555"/><rect x="3.5" y="12" width="9" height="2.5" fill="#C3C3C3" stroke="#222"/>',
};
function pixelIcon(name) {
  return `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">${PIXEL_ICONS[name] || PIXEL_ICONS.doc}</svg>`;
}

// ============ TASKBAR (every page) ============
// Name on the left (opens the Start menu), clock on the right.
function buildTaskbar() {
  if (document.getElementById('taskbar')) return;
  const home = document.body.classList.contains('home');
  const RESUME = '/Alexander_Loker_Resume (10).pdf';
  const item = (icon, label, attrs) => `<li><a class="tb-item" ${attrs}>${pixelIcon(icon)}<span>${label}</span></a></li>`;
  let items;
  if (home) {
    items = [
      item('folder', 'Projects', 'href="#" data-open="projects"'),
      item('archive', 'Archived', 'href="#" data-open="archived"'),
      item('chip', 'PCB Gallery', 'href="#" data-open="gallery"'),
    ].join('');
  } else {
    items = item('computer', 'Desktop', 'href="/"') + '<li class="tb-sep" role="separator"></li>' +
      projects.filter(p => !p.archived).map(p => item('record', p.displayName, `href="/${p.slug}"`)).join('') +
      '<li class="tb-sep" role="separator"></li>' +
      projects.filter(p => p.archived).map(p => item('archive', p.displayName, `href="/${p.slug}"`)).join('');
  }
  items += '<li class="tb-sep" role="separator"></li>' +
    item('doc', 'Resume.pdf', `href="${RESUME}" target="_blank" rel="noopener" data-track="resume_viewed"`);

  document.body.insertAdjacentHTML('afterbegin', `
    <div class="taskbar" id="taskbar">
      <div class="tb-start-wrap">
        <button class="tb-btn tb-start" id="tb-start" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="tb-menu">Alexander Loker</button>
        <ul class="tb-menu" id="tb-menu" hidden>${items}</ul>
      </div>
      <span class="tb-spacer"></span>
      <span class="tb-btn tb-clock" id="tb-clock" aria-label="Time"></span>
    </div>`);

  const start = document.getElementById('tb-start'), menu = document.getElementById('tb-menu');
  const setMenu = open => {
    menu.hidden = !open;
    start.setAttribute('aria-expanded', String(open));
    start.classList.toggle('is-down', open);
  };
  start.addEventListener('click', e => { e.stopPropagation(); setMenu(menu.hidden); });
  menu.addEventListener('click', e => {
    const a = e.target.closest('.tb-item');
    if (!a) return;
    if (a.dataset.track) track(a.dataset.track);
    if (a.dataset.open) { e.preventDefault(); if (window.openWindow) window.openWindow(a.dataset.open); }
    setMenu(false);
  });
  document.addEventListener('click', e => { if (!menu.hidden && !e.target.closest('.tb-start-wrap')) setMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); start.focus(); } });

  const clock = document.getElementById('tb-clock');
  const tick = () => { clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }); };
  tick();
  setInterval(tick, 10000);
}

// A window's title bar: icon, title, close box
function titleBarHtml(icon, label, closeAttrs) {
  return `<div class="win-title">
      <span class="win-icon">${pixelIcon(icon)}</span>
      <span class="win-label">${label}</span>
      <button class="win-close" type="button" aria-label="Close" ${closeAttrs}></button>
    </div>`;
}

// ============ COLLAPSIBLE SECTIONS ============
function toggleSection(id, btn) {
  const el = document.getElementById(id);
  const showing = el.style.display !== 'block';
  el.style.display = showing ? 'block' : 'none';
  if (btn) {
    btn.classList.toggle('is-open', showing);
    btn.setAttribute('aria-expanded', showing);
    if (btn.dataset.staticLabel) return;   // label stays put, the x carries the open/closed state
    if (!btn.dataset.showLabel) btn.dataset.showLabel = btn.textContent;
    if (!btn.dataset.hideLabel) btn.dataset.hideLabel = 'Hide ' + btn.textContent.replace(/^Show\s+/i, '');
    btn.textContent = showing ? btn.dataset.hideLabel : btn.dataset.showLabel;
  }
}

// ============ LIGHTBOX ============
// Built on demand so a page only needs to mark images `zoomable`.
// Scroll (or pinch-scroll on a trackpad) zooms around the cursor, a click toggles
// zoom at that spot, dragging pans; clicking the dark backdrop or Esc closes.
const LB_MAX = 6, LB_CLICK_ZOOM = 2.5;
const lb = { s: 1, x: 0, y: 0, down: null, moved: false };

function lightboxEl() {
  let box = document.getElementById('lightbox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'lightbox';
    box.innerHTML = '<img id="lightbox-img" src="" alt="" draggable="false" referrerpolicy="no-referrer">' +
      '<button id="lightbox-close" aria-label="Close"></button>' +
      '<div id="lightbox-hint">Scroll or click to zoom · drag to pan</div>';
    const img = box.querySelector('#lightbox-img');
    box.addEventListener('click', e => { if (e.target === box) closeLightbox(); });
    box.querySelector('#lightbox-close').addEventListener('click', closeLightbox);
    box.addEventListener('wheel', e => {
      e.preventDefault();
      lbZoomAt(lb.s * Math.exp(-e.deltaY * 0.0022), e.clientX, e.clientY);
    }, { passive: false });
    img.addEventListener('pointerdown', e => {
      lb.down = { px: e.clientX, py: e.clientY, x: lb.x, y: lb.y };
      lb.moved = false;
      img.setPointerCapture(e.pointerId);
    });
    img.addEventListener('pointermove', e => {
      if (!lb.down) return;
      const dx = e.clientX - lb.down.px, dy = e.clientY - lb.down.py;
      if (!lb.moved && Math.hypot(dx, dy) < 4) return;
      lb.moved = true;
      if (lb.s > 1) {
        box.classList.add('dragging');
        lb.x = lb.down.x + dx; lb.y = lb.down.y + dy;
        lbApply();
      }
    });
    const endDrag = e => {
      if (!lb.down) return;
      const wasClick = !lb.moved;
      lb.down = null;
      box.classList.remove('dragging');
      if (wasClick && e.type === 'pointerup') {
        if (lb.s > 1) lbReset();
        else lbZoomAt(LB_CLICK_ZOOM, e.clientX, e.clientY);
      }
    };
    img.addEventListener('pointerup', endDrag);
    img.addEventListener('pointercancel', endDrag);
    document.body.appendChild(box);
  }
  return box;
}

function lbApply() {
  const img = document.getElementById('lightbox-img');
  img.style.transform = `translate(${lb.x}px,${lb.y}px) scale(${lb.s})`;
  document.getElementById('lightbox').classList.toggle('zoomed', lb.s > 1);
}

function lbReset() { lb.s = 1; lb.x = 0; lb.y = 0; lbApply(); }

// zoom to scale `s`, keeping the image point under (cx, cy) fixed on screen
function lbZoomAt(s, cx, cy) {
  s = Math.min(LB_MAX, Math.max(1, s));
  if (s === 1) { lbReset(); return; }
  const rect = document.getElementById('lightbox-img').getBoundingClientRect();
  const bx = rect.left - lb.x, by = rect.top - lb.y;   // untransformed position
  const u = (cx - rect.left) / lb.s, v = (cy - rect.top) / lb.s;
  lb.x = cx - bx - s * u;
  lb.y = cy - by - s * v;
  lb.s = s;
  lbApply();
}

function openLightbox(src, alt) {
  const box = lightboxEl();
  const img = document.getElementById('lightbox-img');
  img.src = src;
  img.alt = alt || '';
  lbReset();
  box.classList.add('open');
  track('image_zoomed', { image: alt || src });
}

function closeLightbox() {
  const box = document.getElementById('lightbox');
  if (box) box.classList.remove('open');
}

// ============ SUBPAGE ============
// A project can carry a `subpage` of extra markup (Companion Robot's subassemblies).
function openSubpage() {
  const sp = document.getElementById('subpage-detail');
  if (!sp) return;
  sp.style.display = 'block';
  sp.style.animation = 'winOpen .25s steps(5) forwards';
  sp.scrollTop = 0;
  track('subassemblies_opened');
  trackPageView('project/robot/subassemblies');
}

function closeSubpage() {
  const sp = document.getElementById('subpage-detail');
  if (sp) sp.style.display = 'none';
  track('subassemblies_closed');
}

// ============ BACK TO THE DESKTOP ============
// The back button inside each project's markup calls this. Going back through
// history keeps the home page's scroll position; a direct visit just goes home.
function closeDetail() {
  track('back_to_home');
  const cameFromSite = document.referrer && document.referrer.indexOf(location.origin) === 0;
  if (cameFromSite && history.length > 1) history.back();
  else location.href = '/';
}

// ============ LOCKED PROJECTS ============
const GATE_PASSWORD = '9724';
function isUnlocked(key) {
  return localStorage.getItem('unlocked_' + key) === '1';
}

function tryUnlock(slug) {
  const proj = projects.find(p => p.slug === slug);
  const input = document.getElementById('gate-pw');
  if (input.value === GATE_PASSWORD) {
    localStorage.setItem('unlocked_' + proj.trackKey, '1');
    track('project_unlocked', { project: proj.displayName });
    renderProjectPage(slug);
  } else {
    document.getElementById('gate-err').classList.add('show');
    input.value = '';
    track('project_unlock_failed', { project: proj.displayName });
  }
}

// ============ PROJECT PAGE ============
// Each /<slug>/ page calls this; the content comes from /assets/projects.js.
// The page is one big window on the desktop: title bar, then the project's own content.
function renderProjectPage(slug) {
  const proj = projects.find(p => p.slug === slug);
  const container = document.getElementById('detail-inner');
  if (!proj) { location.href = '/'; return; }

  let inner;
  if (proj.locked && !isUnlocked(proj.trackKey)) {
    const tagsHtml = proj.tags.map(t => `<span class="detail-tag">${t}</span>`).join('');
    inner = `
      <button class="detail-back" onclick="closeDetail()">← Back to Desktop</button>
      <h2 class="detail-title">${proj.displayName}</h2>
      <div class="detail-tags" style="margin-bottom:30px">${tagsHtml}</div>
      <div class="lock-gate">
        <div class="lock-gate-wip">WIP</div>
        <div class="lock-gate-form">
          <input type="password" id="gate-pw" class="lock-gate-input" placeholder="password" onkeydown="if(event.key==='Enter') tryUnlock('${proj.slug}')">
          <button class="lock-gate-btn" onclick="tryUnlock('${proj.slug}')">Unlock</button>
        </div>
        <div class="lock-gate-error" id="gate-err">incorrect password</div>
      </div>`;
  } else {
    inner = noRef(proj.html);
  }
  container.classList.add('win', 'win-page');
  container.innerHTML = titleBarHtml(proj.archived ? 'archive' : 'record', proj.displayName, 'onclick="closeDetail()"') +
    `<div class="win-body">${inner}</div>`;

  const title = container.querySelector('.detail-title');
  if (proj.dates && title) title.insertAdjacentHTML('afterend', `<p class="detail-dates">${proj.dates}</p>`);

  if (proj.subpage && !document.getElementById('subpage-detail')) {
    document.body.insertAdjacentHTML('beforeend', noRef(proj.subpage));
    const dc = document.querySelector('#subpage-detail .detail-content');
    if (dc) {
      dc.classList.add('win', 'win-page');
      dc.innerHTML = titleBarHtml('folder', 'Subassemblies · In Depth', 'onclick="closeSubpage()"') + `<div class="win-body">${dc.innerHTML}</div>`;
    }
  }

  track('project_opened', { project: proj.displayName });
  trackPageView('project/' + proj.trackKey);
}

// ============ ESCAPE ============
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const lbox = document.getElementById('lightbox');
  const pcb = document.getElementById('pcb-gallery');
  const sp = document.getElementById('subpage-detail');
  const icm = document.getElementById('ic-modal');
  const menu = document.getElementById('tb-menu');
  if (menu && !menu.hidden) return;   // the Start menu closes itself
  if (lbox && lbox.classList.contains('open')) closeLightbox();
  else if (icm && icm.classList.contains('open')) closeIcBrowser();
  else if (pcb && pcb.classList.contains('open')) closePcbGallery();
  else if (sp && sp.style.display === 'block') closeSubpage();
  else if (document.getElementById('detail-inner')) closeDetail();
});

// every page gets the taskbar
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildTaskbar);
else buildTaskbar();
