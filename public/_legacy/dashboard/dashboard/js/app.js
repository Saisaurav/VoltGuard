/* VoltGuard Fleet Dashboard (Website B) - shared shell and helpers.
   Every page sets <body data-page="..."> and contains <aside id="sidebar"></aside> and <header id="topbar"></header>.
   This file renders the ONE sidebar used by every page, the top bar, dropdowns, search, toasts, modals,
   CSV/PDF helpers and the small SVG chart kit (VGC). */
window.VG.ready.then(function () {
  'use strict';
  const V = window.VG;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const ic = (n, c) => `<svg class="icon${c ? ' ' + c : ''}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const pad2 = n => String(n).padStart(2, '0');
  const fmtShort = d => `${pad2(d.getDate())} ${MONTHS[d.getMonth()]}`;
  const fmtDT = d => `${pad2(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const fmtUTC = ms => { const d = new Date(ms); return `${pad2(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`; };
  const ago = h => h == null ? 'Never' : h < 1 ? Math.max(1, Math.round(h * 60)) + ' min ago' : h < 24 ? Math.round(h) + ' h ago' : Math.floor(h / 24) === 1 ? '1 day ago' : Math.floor(h / 24) + ' days ago';
  const agoMs = ms => ago((V.NOW.getTime() - ms) / 3600e3);
  const num = n => Number(n).toLocaleString('en-GB');

  /* Query string / hash work both as normal files and inside the single-file preview */
  const params = new URLSearchParams(window.__VG_SEARCH != null ? window.__VG_SEARCH : location.search);
  const hash = window.__VG_HASH != null ? window.__VG_HASH : location.hash;
  function go(url) { if (window.__VG_NAV) window.__VG_NAV(url); else location.href = url; }
  function replaceUrl(url) { if (window.__VG_NAV) return; try { history.replaceState(null, '', url); } catch (e) { /* ignore */ } }

  /* ---------- Icon sprite (Lucide-style strokes) ---------- */
  const ICONS = {
    grid: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    device: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2M10 6h4"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 16v-5M12 16V8M17 16v-8"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.7 3 2.5 3.5 5.2"/>',
    log: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    settings: '<path d="M12.2 2h-.4a2 2 0 0 0-2 2v.2a2 2 0 0 1-1 1.7l-.4.3a2 2 0 0 1-2 0l-.2-.1a2 2 0 0 0-2.7.7l-.2.4a2 2 0 0 0 .7 2.7l.2.1a2 2 0 0 1 1 1.7v.6a2 2 0 0 1-1 1.7l-.2.1a2 2 0 0 0-.7 2.7l.2.4a2 2 0 0 0 2.7.7l.2-.1a2 2 0 0 1 2 0l.4.3a2 2 0 0 1 1 1.7v.2a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.2a2 2 0 0 1 1-1.7l.4-.3a2 2 0 0 1 2 0l.2.1a2 2 0 0 0 2.7-.7l.2-.4a2 2 0 0 0-.7-2.7l-.2-.1a2 2 0 0 1-1-1.7v-.6a2 2 0 0 1 1-1.7l.2-.1a2 2 0 0 0 .7-2.7l-.2-.4a2 2 0 0 0-2.7-.7l-.2.1a2 2 0 0 1-2 0l-.4-.3a2 2 0 0 1-1-1.7V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    chevr: '<path d="m9 6 6 6-6 6"/>',
    sync: '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16M3 12A9 9 0 0 1 18.5 5.8L21 8"/><path d="M21 3v5h-5M3 21v-5h5"/>',
    battery: '<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 11v2M6 10v4"/>',
    offline: '<path d="m2 2 20 20M8.5 16.5a5 5 0 0 1 7 0M5 12.5a10 10 0 0 1 5-2.7M19 12.5a10 10 0 0 0-2.5-1.8M12 20h.01"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    tick: '<path d="m5 12 5 5 9-10"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
    upload: '<path d="M12 21V9M7 14l5-5 5 5M4 3h16"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    pin: '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    logout: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>',
    activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    building: '<path d="M4 21V5l8-3 8 3v16"/><path d="M9 21v-5h6v5M9 9h.01M15 9h.01M9 13h.01M15 13h.01"/>',
    assign: '<circle cx="9" cy="8" r="4"/><path d="M2 21c1-4 3.5-6 7-6s6 2 7 6M19 8v6M16 11h6"/>',
    file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
    more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'
  };
  document.body.insertAdjacentHTML('afterbegin',
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    Object.keys(ICONS).map(k => `<symbol id="i-${k}" viewBox="0 0 24 24">${ICONS[k]}</symbol>`).join('') +
    '</defs></svg>');

  /* ---------- The one sidebar ---------- */
  const page = document.body.dataset.page;
  const NAV = [
    { label: 'Main' },
    { key: 'overview', href: 'index.html', icon: 'grid', text: 'Overview' },
    { key: 'devices', href: 'devices.html', icon: 'device', text: 'Devices' },
    { key: 'alerts', href: 'alerts.html', icon: 'alert', text: 'Alerts & Events', badge: true },
    { key: 'map', href: 'map.html', icon: 'map', text: 'Map' },
    { key: 'analytics', href: 'analytics.html', icon: 'chart', text: 'Analytics & Reports' },
    { label: 'Management' },
    { key: 'team', href: 'team.html', icon: 'users', text: 'Team & Access' },
    { key: 'audit', href: 'audit-log.html', icon: 'log', text: 'Audit Log' },
    { key: 'settings', href: 'settings.html', icon: 'settings', text: 'Settings' }
  ];
  const active = page === 'device-detail' ? 'devices' : page;
  const openCritical = () => V.alerts().filter(a => a.status === 'open' && a.sev === 'critical').length;
  const sb = $('#sidebar');
  if (sb) {
    sb.className = 'sidebar';
    sb.setAttribute('aria-label', 'Main navigation');
    const crit = openCritical();
    sb.innerHTML = `
      <a class="brand" href="index.html" aria-label="VoltGuard Fleet Dashboard home">
        <svg class="brand-mark" viewBox="0 0 20 24" aria-hidden="true"><path d="M10 1 19 4v7c0 6-4 10-9 12C5 21 1 17 1 11V4z" fill="#12150b" stroke="#d6a65e" stroke-width="1.4"/><path d="M11 5 6 13h4l-1 6 5-8h-4z" fill="#d6a65e"/></svg>
        <div><div class="brand-name">VoltGuard</div><div class="brand-sub">Fleet Dashboard</div></div>
      </a>
      <nav class="nav">${NAV.map(n => n.label ? `<div class="nav-label">${n.label}</div>` :
        `<a href="${n.href}"${n.key === active ? ' class="active" aria-current="page"' : ''}>${ic(n.icon)}<span>${esc(n.text)}</span>${n.badge && crit ? `<span class="badge" id="navAlertBadge" title="${crit} unusual readings awaiting review">${crit}</span>` : ''}</a>`).join('')}</nav>
      <div class="sb-foot">
        <div class="sb-org">${ic('building', 'sm')}<div><strong>${esc(V.ORG.name)}</strong><span>${esc(V.ORG.units)}</span></div></div>
        <div class="sb-user">
          <span class="avatar">${V.USER.initials}</span>
          <div class="sb-user-meta"><strong>${esc(V.USER.name)}</strong><span class="role-tag">${esc(V.USER.role)}</span></div>
          <button class="icon-btn sm" type="button" id="logoutBtn" aria-label="Log out" data-tip="Log out">${ic('logout', 'sm')}</button>
        </div>
      </div>`;
    sb.insertAdjacentHTML('afterend', '<div class="backdrop" id="backdrop"></div>');
  }

  /* ---------- Top bar ---------- */
  const tb = $('#topbar');
  if (tb) {
    tb.className = 'topbar';
    tb.innerHTML = `
      <button class="icon-btn menu-btn" id="menuBtn" type="button" aria-label="Open navigation">${ic('menu')}</button>
      <form class="search" id="searchForm" role="search" autocomplete="off">
        ${ic('search', 'sm')}
        <label for="searchInput" class="sr-only">Search devices</label>
        <input id="searchInput" type="search" placeholder="Search devices, serials or people…">
        <kbd>/</kbd>
        <div class="search-results" id="searchResults"></div>
      </form>
      <div class="top-right">
        <div class="dd" data-dd>
          <button class="icon-btn" type="button" data-dd-toggle aria-label="Notifications">${ic('bell')}<span class="notif-dot" id="notifDot"></span></button>
          <div class="dd-menu right notif-menu">
            <div class="dd-head">Notifications <button id="markRead" type="button">Mark all as read</button></div>
            <div id="notifList"></div>
            <div class="dd-sep"></div>
            <a class="dd-item" href="alerts.html">${ic('arrow', 'sm')}View all alerts &amp; events</a>
          </div>
        </div>
      </div>`;
  }
  document.body.insertAdjacentHTML('beforeend', '<div class="toast" id="toast" role="status" aria-live="polite"></div><div class="chart-tip" id="chartTip" role="tooltip"></div><div class="ui-tip" id="uiTip" role="tooltip"></div>');

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg, kind) {
    const t = $('#toast');
    t.className = 'toast' + (kind ? ' ' + kind : '');
    t.innerHTML = ic(kind === 'bad' ? 'alert' : 'check', 'sm') + '<span>' + esc(msg) + '</span>';
    requestAnimationFrame(() => t.classList.add('show'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3400);
  }

  /* ---------- Hover tooltips for [data-tip] ---------- */
  const uiTip = $('#uiTip');
  document.addEventListener('mouseover', e => {
    const el = e.target.closest('[data-tip]'); if (!el) { uiTip.classList.remove('show'); return; }
    uiTip.textContent = el.dataset.tip;
    const r = el.getBoundingClientRect();
    uiTip.classList.add('show');
    const w = uiTip.offsetWidth;
    uiTip.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    uiTip.style.top = (r.bottom + 8) + 'px';
  });
  document.addEventListener('scroll', () => uiTip.classList.remove('show'), true);

  /* ---------- Dropdowns ---------- */
  const closeAll = except => $$('[data-dd]').forEach(d => { if (d !== except) d.classList.remove('open'); });
  function bindDropdowns(root) {
    $$('[data-dd]', root || document).forEach(dd => {
      if (dd.dataset.bound) return; dd.dataset.bound = '1';
      $('[data-dd-toggle]', dd).addEventListener('click', e => { e.stopPropagation(); closeAll(dd); dd.classList.toggle('open'); });
      $('.dd-menu', dd).addEventListener('click', e => e.stopPropagation());
    });
  }
  bindDropdowns();
  document.addEventListener('click', () => { closeAll(); const sr = $('#searchResults'); if (sr) sr.classList.remove('show'); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeAll(); document.body.classList.remove('nav-open'); }
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { const si = $('#searchInput'); if (si) { e.preventDefault(); si.focus(); } }
  });
  document.addEventListener('click', e => { const b = e.target.closest('[data-toast]'); if (b) { toast(b.dataset.toast); closeAll(); } });
  const lo = $('#logoutBtn'); if (lo) lo.addEventListener('click', () => { window.VGFire.signOut().then(() => location.assign('/login')); });

  /* ---------- Links inside the single-file preview ---------- */
  document.addEventListener('click', e => {
    if (!window.__VG_NAV) return;
    const a = e.target.closest('a[href]'); if (!a) return;
    const h = a.getAttribute('href');
    if (/^[\w-]+\.html([?#].*)?$/.test(h)) { e.preventDefault(); go(h); }
    else if (h === '#') e.preventDefault();
  });

  /* ---------- Notifications (derived from the shared alerts) ---------- */
  if ($('#notifList')) {
    const open = V.alerts().filter(a => a.status === 'open' && a.sev !== 'info').slice(0, 5);
    const icoFor = a => a.type === 'Low battery' ? 'battery' : a.type === 'Offline' ? 'offline' : a.type === 'Sync overdue' ? 'clock' : 'activity';
    $('#notifList').innerHTML = open.length ? open.map(a => `<a class="notif" href="device-detail.html?id=${a.device}"><span class="mini sev-${a.sev}">${ic(icoFor(a), 'sm')}</span><div><p><b>${a.device}</b> · ${esc(a.type)}</p><small>${esc(a.title)} · ${agoMs(a.ms)}</small></div></a>`).join('')
      : '<div class="search-empty">You are all caught up.</div>';
    if (!open.length) $('#notifDot').style.display = 'none';
    $('#markRead').addEventListener('click', () => { $('#notifDot').style.display = 'none'; toast('Notifications marked as read.'); });
  }

  /* ---------- Global device search ---------- */
  const si = $('#searchInput'), sr = $('#searchResults');
  if (si) {
    const find = q => { q = q.trim().toLowerCase(); if (!q) return []; return V.devices().filter(d => [d.id, d.serial, d.assignedTo, d.name, d.team].join(' ').toLowerCase().includes(q)).slice(0, 6); };
    si.addEventListener('input', () => {
      const q = si.value.trim();
      if (!q) { sr.classList.remove('show'); return; }
      const res = find(q);
      sr.innerHTML = res.length ? res.map(d => `<a class="dd-item" href="device-detail.html?id=${d.id}">${ic('device', 'sm')}<span><strong>${d.id}</strong> · ${esc(d.assignedTo)}</span><small>${esc(V.statusOf(d).label)}</small></a>`).join('')
        : `<div class="search-empty">No devices match “${esc(q)}”.</div>`;
      sr.classList.add('show');
    });
    si.addEventListener('click', e => e.stopPropagation());
    $('#searchForm').addEventListener('submit', e => {
      e.preventDefault();
      const res = find(si.value);
      if (res.length === 1) go(`device-detail.html?id=${res[0].id}`);
      else go('devices.html?q=' + encodeURIComponent(si.value.trim()));
    });
  }

  /* ---------- Mobile drawer ---------- */
  const mb = $('#menuBtn');
  if (mb) {
    mb.addEventListener('click', e => { e.stopPropagation(); document.body.classList.add('nav-open'); });
    $('#backdrop').addEventListener('click', () => document.body.classList.remove('nav-open'));
  }

  /* ---------- Modal helpers ---------- */
  function openModal(id) {
    const m = document.getElementById(id); if (!m) return;
    m.classList.add('open'); document.body.style.overflow = 'hidden';
    const f = m.querySelector('input:not([type=file]):not([type=checkbox]):not([type=radio]),select,textarea'); if (f) setTimeout(() => f.focus(), 30);
  }
  function closeModal(m) { if (typeof m === 'string') m = document.getElementById(m); if (!m) return; m.classList.remove('open'); document.body.style.overflow = ''; }
  document.addEventListener('click', e => { const t = e.target.closest('[data-close]'); if (t) closeModal(t.closest('.modal')); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $$('.modal.open').forEach(closeModal); });

  /* ---------- Segmented controls ---------- */
  function seg(el, onChange) {
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.classList.contains('active')) return;
      $$('button', el).forEach(x => x.classList.toggle('active', x === b));
      onChange(b.dataset.v, b);
    });
  }

  /* ---------- CSV + PDF helpers ---------- */
  function downloadCSV(filename, rows) {
    const csv = rows.map(r => r.map(c => { c = String(c == null ? '' : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  /* PDF: renders a print-only report and opens the browser's print dialog ("Save as PDF"). */
  function printReport(title, html) {
    let p = $('#printArea');
    if (!p) { p = document.createElement('div'); p.id = 'printArea'; document.body.appendChild(p); }
    p.innerHTML = `<div class="pr-head"><div><h1>${esc(title)}</h1><p>${esc(V.ORG.name)} · generated ${fmtDT(V.NOW)} by ${esc(V.USER.name)}</p></div><strong>VoltGuard</strong></div>${html}
      <p class="pr-foot">Readings are electric-field intensity in raw units, not voltage. VoltGuard is a warning aid, not a certified voltage tester.</p>`;
    document.body.classList.add('printing');
    setTimeout(() => {
      try { window.print(); } catch (e) { toast('Printing is blocked here. Open the files locally to save as PDF.', 'bad'); }
      setTimeout(() => document.body.classList.remove('printing'), 400);
    }, 60);
  }

  /* ---------- Chart kit (plain SVG, dark theme) ---------- */
  const C = { accent: '#d6a65e', ok: '#7fae45', warn: '#d9893f', bad: '#e0674a', info: '#6fa3b8', neutral: '#7d7a68', grid: 'rgba(214,166,94,.12)', axis: '#a9a48f', surface: '#181c10' };
  const tipEl = () => $('#chartTip');
  function showTip(html, x, y) {
    const t = tipEl(); t.innerHTML = html; t.classList.add('show');
    const w = t.offsetWidth, h = t.offsetHeight;
    t.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, x + 14)) + 'px';
    t.style.top = Math.max(8, y - h - 10) + 'px';
  }
  const hideTip = () => tipEl().classList.remove('show');
  const nice = v => { if (v <= 4) return 4; const st = v / 4, p = Math.pow(10, Math.floor(Math.log10(st))), f = st / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p * 4; };
  function frame(svg, h) {
    const W = Math.max(260, svg.clientWidth || svg.parentNode.clientWidth || 600);
    svg.setAttribute('viewBox', `0 0 ${W} ${h}`); svg.style.height = h + 'px';
    return W;
  }
  function yAxis(g, max, pad, W, H, title, fmt) {
    for (let s = 0; s <= 4; s++) {
      const v = max * s / 4, y = pad.t + (H - pad.t - pad.b) * (1 - s / 4);
      g.push(`<line x1="${pad.l}" x2="${W - pad.r}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${C.grid}"/><text class="ax" x="${pad.l - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end">${fmt ? fmt(v) : Math.round(v)}</text>`);
    }
    if (title) g.push(`<text class="ax-title" transform="translate(11 ${(pad.t + (H - pad.b)) / 2}) rotate(-90)" text-anchor="middle">${title}</text>`);
  }
  const watchers = [];
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => watchers.forEach(f => f()), 140); });

  /* bars: { labels, series:[{label,color,values}], stacked, height, yTitle, every, tip(i) } */
  function bars(svg, o) {
    const H = o.height || 240, W = frame(svg, H), pad = { l: o.yTitle ? 52 : 38, r: 10, t: 12, b: 26 };
    const n = o.labels.length, S = o.series;
    const totals = o.labels.map((_, i) => o.stacked ? S.reduce((a, s) => a + (s.values[i] || 0), 0) : Math.max(...S.map(s => s.values[i] || 0)));
    const max = nice(Math.max(1, ...totals));
    const g = []; yAxis(g, max, pad, W, H, o.yTitle);
    const bw = (W - pad.l - pad.r) / n, inner = Math.min(bw * (o.stacked || S.length === 1 ? .62 : .8), o.maxBar || 42);
    const every = o.every || Math.ceil(n / Math.max(3, Math.floor((W - pad.l) / 64)));
    const ph = H - pad.t - pad.b;
    o.labels.forEach((lab, i) => {
      const cx = pad.l + i * bw + bw / 2;
      if (o.stacked) {
        let acc = 0;
        S.forEach(s => { const v = s.values[i] || 0; if (!v) return; const h = ph * v / max, y = H - pad.b - ph * (acc + v) / max; g.push(`<rect x="${(cx - inner / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${inner.toFixed(1)}" height="${Math.max(0, h - 1).toFixed(1)}" fill="${s.color}" rx="1.5"/>`); acc += v; });
      } else {
        const w = inner / S.length;
        S.forEach((s, k) => { const v = s.values[i] || 0; const h = ph * v / max; g.push(`<rect x="${(cx - inner / 2 + k * w + .5).toFixed(1)}" y="${(H - pad.b - h).toFixed(1)}" width="${Math.max(1, w - 1).toFixed(1)}" height="${h.toFixed(1)}" fill="${(o.colorAt && o.colorAt(i, k)) || s.color}" rx="1.5"/>`); });
      }
      if ((n - 1 - i) % every === 0) g.push(`<text class="ax" x="${cx.toFixed(1)}" y="${H - 8}" text-anchor="middle">${esc(lab)}</text>`);
    });
    g.push(`<rect class="hover-band" id="hb" x="0" y="${pad.t}" width="${bw.toFixed(1)}" height="${ph}" opacity="0"/>`);
    svg.innerHTML = g.join('');
    svg.onpointermove = e => {
      const rect = svg.getBoundingClientRect(), sc = rect.width / W;
      const i = Math.floor(((e.clientX - rect.left) / sc - pad.l) / bw);
      if (i < 0 || i >= n) return hideTip();
      const hb = $('#hb', svg); hb.setAttribute('x', pad.l + i * bw); hb.setAttribute('opacity', 1);
      showTip(o.tip ? o.tip(i) : `<strong>${esc(o.labels[i])}</strong>${S.map(s => `<span class="tt-row"><i style="background:${s.color}"></i>${esc(s.label)}<b>${num(s.values[i] || 0)}</b></span>`).join('')}`, e.clientX, e.clientY);
    };
    svg.onpointerleave = () => { hideTip(); const hb = $('#hb', svg); if (hb) hb.setAttribute('opacity', 0); };
  }

  /* lines: { labels, series:[{label,color,values,area,dash}], height, yTitle, max, fmt } */
  function lines(svg, o) {
    const H = o.height || 240, W = frame(svg, H), pad = { l: o.yTitle ? 52 : 38, r: 12, t: 12, b: 26 };
    const n = o.labels.length, S = o.series;
    const max = o.max || nice(Math.max(1, ...S.map(s => Math.max(...s.values.filter(v => v != null)))));
    const x = i => pad.l + (n === 1 ? 0 : i / (n - 1)) * (W - pad.l - pad.r);
    const y = v => pad.t + (H - pad.t - pad.b) * (1 - v / max);
    const g = []; yAxis(g, max, pad, W, H, o.yTitle, o.fmt);
    const every = Math.ceil(n / Math.max(3, Math.floor((W - pad.l) / 70)));
    o.labels.forEach((lab, i) => { if ((n - 1 - i) % every === 0) g.push(`<text class="ax" x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}">${esc(lab)}</text>`); });
    S.forEach((s, k) => {
      const pts = s.values.map((v, i) => v == null ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`).filter(Boolean);
      if (s.area) g.push(`<defs><linearGradient id="lg${k}${svg.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity=".22"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient></defs><polygon points="${x(0)},${H - pad.b} ${pts.join(' ')} ${x(n - 1)},${H - pad.b}" fill="url(#lg${k}${svg.id})"/>`);
      g.push(`<polyline points="${pts.join(' ')}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2}" ${s.dash ? 'stroke-dasharray="4 4"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`);
    });
    g.push(`<line id="hl" y1="${pad.t}" y2="${H - pad.b}" stroke="rgba(239,233,216,.18)" opacity="0"/>`);
    S.forEach((s, k) => g.push(`<circle id="hd${k}" r="4" fill="${C.surface}" stroke="${s.color}" stroke-width="2" opacity="0"/>`));
    svg.innerHTML = g.join('');
    svg.onpointermove = e => {
      const rect = svg.getBoundingClientRect(), sc = rect.width / W;
      const i = Math.round(((e.clientX - rect.left) / sc - pad.l) / ((W - pad.l - pad.r) / Math.max(1, n - 1)));
      if (i < 0 || i >= n) return;
      const hl = $('#hl', svg); hl.setAttribute('x1', x(i)); hl.setAttribute('x2', x(i)); hl.setAttribute('opacity', 1);
      S.forEach((s, k) => { const d = $('#hd' + k, svg), v = s.values[i]; if (v == null) { d.setAttribute('opacity', 0); return; } d.setAttribute('cx', x(i)); d.setAttribute('cy', y(v)); d.setAttribute('opacity', 1); });
      showTip(o.tip ? o.tip(i) : `<strong>${esc(o.labels[i])}</strong>${S.map(s => `<span class="tt-row"><i style="background:${s.color}"></i>${esc(s.label)}<b>${s.values[i] == null ? '–' : (o.fmt ? o.fmt(s.values[i]) : num(s.values[i]))}</b></span>`).join('')}`, e.clientX, e.clientY);
    };
    svg.onpointerleave = () => { hideTip(); const hl = $('#hl', svg); if (hl) hl.setAttribute('opacity', 0); S.forEach((s, k) => { const d = $('#hd' + k, svg); if (d) d.setAttribute('opacity', 0); }); };
  }

  /* donut: segments [{label,value,color}] -> SVG markup in a 120x120 box */
  function donut(svg, segs, opts) {
    const total = segs.reduce((a, s) => a + s.value, 0) || 1, R = 50, w = (opts && opts.width) || 11, circ = 2 * Math.PI * R;
    let off = 0;
    svg.setAttribute('viewBox', '0 0 120 120');
    svg.innerHTML = `<circle cx="60" cy="60" r="${R}" fill="none" stroke="rgba(239,233,216,.05)" stroke-width="${w}"/>` + segs.filter(s => s.value).map(s => {
      const len = circ * s.value / total, gap = segs.filter(x => x.value).length > 1 ? 1.6 : 0;
      const el = `<circle cx="60" cy="60" r="${R}" fill="none" stroke="${s.color}" stroke-width="${w}" stroke-dasharray="${Math.max(0, len - gap)} ${circ}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"><title>${esc(s.label)}: ${s.value}</title></circle>`;
      off += len; return el;
    }).join('');
  }

  /* horizontal bar list (HTML) */
  function hbars(items, o) {
    const max = (o && o.max) || Math.max(1, ...items.map(i => i.value));
    return `<div class="hbars">${items.map(i => `<${i.href ? `a href="${i.href}"` : 'div'} class="hbar-row"><span class="hb-label">${i.label}</span><span class="hb-track"><span style="width:${(i.value / max * 100).toFixed(1)}%;background:${i.color || C.accent}"></span></span><b>${i.display || num(i.value)}</b></${i.href ? 'a' : 'div'}>`).join('')}</div>`;
  }
  const legend = items => `<div class="legend-row">${items.map(i => `<span><i style="background:${i.color}${i.dash ? ';height:2px' : ''}"></i>${esc(i.label)}</span>`).join('')}</div>`;

  /* Bucket records into day / week / month periods ending now */
  function periods(kind, count) {
    const out = [], NOW = V.NOW;
    if (kind === 'day') for (let i = count - 1; i >= 0; i--) { const s = new Date(NOW); s.setHours(0, 0, 0, 0); s.setDate(s.getDate() - i); const e = new Date(s); e.setDate(e.getDate() + 1); out.push({ from: s.getTime(), to: e.getTime(), label: fmtShort(s) }); }
    if (kind === 'week') for (let i = count - 1; i >= 0; i--) { const e = new Date(NOW); e.setHours(24, 0, 0, 0); e.setDate(e.getDate() - i * 7); const s = new Date(e); s.setDate(s.getDate() - 7); out.push({ from: s.getTime(), to: e.getTime(), label: fmtShort(s) }); }
    if (kind === 'month') for (let i = count - 1; i >= 0; i--) { const s = new Date(NOW.getFullYear(), NOW.getMonth() - i, 1); const e = new Date(NOW.getFullYear(), NOW.getMonth() - i + 1, 1); out.push({ from: s.getTime(), to: Math.min(e.getTime(), NOW.getTime() + 1), label: MONTHS[s.getMonth()] + (i === 0 ? ' (MTD)' : '') }); }
    return out;
  }
  const countIn = (recs, ps, pred) => ps.map(p => recs.filter(r => r.ms >= p.from && r.ms < p.to && (!pred || pred(r))).length);

  window.VGUI = { $, $$, ic, esc, toast, ago, agoMs, num, fmtShort, fmtDT, fmtUTC, pad2, MONTHS, openModal, closeModal, downloadCSV, printReport, seg, params, hash, go, replaceUrl, bindDropdowns, closeAll };
  window.VGC = { C, bars, lines, donut, hbars, legend, watch: f => watchers.push(f), periods, countIn, showTip, hideTip, yAxis, nice };
});
