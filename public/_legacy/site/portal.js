/* Customer portal frontend. All data comes through window.VGApi (portal-api.js, backed by Firebase). */
(function () {
  var api = window.VGApi, F = window.VGFire, page = document.body.getAttribute('data-page');
  function h(t, a, k) { var e = document.createElement(t); for (var x in a || {}) { if (x === 'text') e.textContent = a[x]; else e.setAttribute(x, a[x]); } (k || []).forEach(function (c) { e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }); return e; }
  function $(id) { return document.getElementById(id); }
  function fmt(ts) { if (!ts) return 'Never'; var d = new Date(ts); return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  function day(ts) { return ts ? new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : null; }
  function stCls(s) { return s === 'Synced' ? 'ok' : s === 'Sync overdue' ? 'warn' : 'mid'; }
  function stat(s) { return h('span', { class: 'st ' + stCls(s), text: s }); }
  function fld(el, bad) { var f = el.closest('.fld'); if (f) f.classList.toggle('err', bad); return bad; }
  function busy(btn, on) { if (btn) { btn.classList.toggle('busy', on); btn.disabled = on; } }
  function say(el, text, kind) { el.textContent = text || ''; el.className = 'auth-msg' + (kind ? ' ' + kind : ''); }
  var EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  function safeNext() {
    var n = new URLSearchParams(location.search).get('next');
    return n && n.charAt(0) === '/' && n.charAt(1) !== '/' && n.indexOf('\\') < 0 && !/^\/(login|signup)/.test(n) ? n : null;
  }

  /* ---------- auth pages ---------- */
  if (page === 'login' || page === 'signup') {
    var form = $('authForm'), msg = $('authMsg'), submit = form.querySelector('.submit');
    function goHome(profile) { location.assign(safeNext() || F.homeFor(profile)); }
    function after(u, extra) { return F.ensureProfile(u, extra).then(goHome); }
    function fail(e) { busy(submit, false); busy($('googleBtn'), false); say(msg, F.message(e), 'bad'); }
    // already signed in: skip the form
    F.user().then(function (u) { if (u) after(u); }).catch(function () {});
    document.querySelectorAll('[data-eye]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = b.parentNode.querySelector('input'), show = i.type === 'password';
        i.type = show ? 'text' : 'password'; b.setAttribute('aria-pressed', show); b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      });
    });
    $('googleBtn').addEventListener('click', function () {
      say(msg, ''); busy($('googleBtn'), true);
      F.signInWithGoogle().then(function (u) { return after(u); }).catch(fail);
    });
    if (page === 'signup') {
      var meter = form.querySelector('.meter');
      $('pw').addEventListener('input', function () {
        var v = $('pw').value, sc = 0;
        if (v.length >= 8) sc++; if (v.length >= 12) sc++; if (/\d/.test(v) && /[a-z]/i.test(v)) sc++; if (/[^a-z0-9]/i.test(v) && /[A-Z]/.test(v)) sc++;
        meter.setAttribute('data-s', v ? Math.max(1, sc) : 0);
      });
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault(); say(msg, '');
      var em = $('em').value.trim(), bad = fld($('em'), !EMAIL.test(em));
      if (page === 'login') {
        bad = fld($('pw'), !$('pw').value) || bad;
        if (bad) return;
        busy(submit, true);
        F.signIn(em, $('pw').value, $('remember').checked).then(function (u) { return after(u); }).catch(fail);
      } else {
        var nm = $('nm').value.trim();
        bad = fld($('nm'), !nm) || bad;
        bad = fld($('pw'), $('pw').value.length < 8) || bad;
        bad = fld($('pw2'), $('pw2').value !== $('pw').value) || bad;
        var t = $('termsFld'); t.classList.toggle('err', !$('terms').checked); bad = !$('terms').checked || bad;
        if (bad) return;
        busy(submit, true);
        F.signUp(nm, em, $('pw').value).then(function (u) { return after(u, { name: nm }); }).catch(fail);
      }
    });
    if (page === 'login') {
      var lv = $('loginView'), rv = $('resetView');
      $('forgotBtn').addEventListener('click', function () { $('rem').value = $('em').value; lv.hidden = true; rv.hidden = false; $('rem').focus(); });
      $('backBtn').addEventListener('click', function () { rv.hidden = true; lv.hidden = false; say($('resetMsg'), ''); });
      $('resetForm').addEventListener('submit', function (e) {
        e.preventDefault(); var r = $('resetMsg'), btn = this.querySelector('.submit'); say(r, '');
        var v = $('rem').value.trim(); if (fld($('rem'), !EMAIL.test(v))) return;
        busy(btn, true);
        F.resetPassword(v).then(function () { busy(btn, false); say(r, 'If an account exists for ' + v + ', a reset link is on its way. Check your inbox and spam folder.', 'ok'); })
          .catch(function (er) { busy(btn, false); if (er && er.code === 'auth/user-not-found') say(r, 'If an account exists for ' + v + ', a reset link is on its way.', 'ok'); else say(r, F.message(er), 'bad'); });
      });
    }
    return;
  }

  /* ---------- signed-in portal pages ---------- */
  var main = $('main'), loading = h('div', { class: 'p-loading', text: 'Loading your account\u2026' });
  var holder = $('pageStatus'); if (holder) holder.replaceWith(loading); else if (main) main.insertBefore(loading, main.children[2] || null);
  document.querySelectorAll('nav.side a').forEach(function (a) {
    if (a.textContent.trim().toLowerCase() === 'log out') a.addEventListener('click', function (e) { e.preventDefault(); F.signOut().then(function () { location.assign('/login'); }); });
  });
  api.session().then(function (s) {
    loading.remove();
    var nav = document.querySelector('nav.side'), sp = nav && nav.querySelector('.sp');
    if (sp) {
      var nm = s.profile.name || s.user.email, ini = nm.split(/\s+/).map(function (x) { return x[0]; }).join('').slice(0, 2).toUpperCase();
      sp.insertAdjacentElement('afterend', h('div', { class: 'p-user', title: s.user.email }, [h('span', { class: 'av', text: ini }), h('span', { text: nm })]));
    }
    run(s);
  }).catch(function (e) { loading.textContent = F.message(e); loading.className = 'notice warn'; });

  function run(session) {
  /* ---------- overview ---------- */
  if (page === 'account') {
    var first = (session.profile.name || '').split(/\s+/)[0];
    if (first) document.querySelector('main h1').textContent = 'Hi, ' + first;
    if (session.profile.orgId) {
      var orgP = $('orgPanel');
      if (orgP) { orgP.innerHTML = ''; orgP.appendChild(h('h2', { text: 'Your organisation' })); orgP.appendChild(h('p', { text: 'You\u2019re a member of an organisation on VoltGuard. Fleet devices, alerts and reports live in the fleet dashboard.' })); orgP.appendChild(h('a', { class: 'btn p', href: '/dashboard', text: 'Open fleet dashboard' })); }
    }
    Promise.all([api.listDevices(), api.listRecords({ limit: 2000 }), api.listNotifications()]).then(function (r) {
      $('sDev').textContent = r[0].length; $('sRec').textContent = r[1].length;
      $('sAtt').textContent = r[0].filter(function (d) { return d.status === 'Sync overdue'; }).length;
      var ul = $('notes'); ul.textContent = '';
      if (!r[2].length) ul.appendChild(h('li', {}, [h('span', { class: 'muted', text: 'You\u2019re all caught up.' })]));
      r[2].forEach(function (n) { ul.appendChild(h('li', { class: n.read ? '' : 'unread' }, [h('span', { text: n.text }), h('span', { class: 'muted', style: 'font-size:12.5px;white-space:nowrap', text: day(n.created) || '' })])); });
      var unread = r[2].filter(function (n) { return !n.read; }).map(function (n) { return n.id; });
      if (unread.length) setTimeout(function () { api.markNotificationsRead(unread).catch(function () {}); }, 4000);
      if (!r[0].length) $('notes').insertAdjacentElement('beforebegin', h('p', { class: 'muted', style: 'margin:-4px 0 12px' }, ['No devices yet. ', h('a', { href: 'devices/', text: 'Register your first VoltGuard' }), '.']));
    }).catch(function (e) { $('notes').appendChild(h('li', {}, [h('span', { class: 'muted', text: F.message(e) })])); });
  }

  /* ---------- devices ---------- */
  if (page === 'devices') {
    var qid = new URLSearchParams(location.search).get('id');
    if (qid) {
      $('devList-wrap').hidden = true; var box = $('devDetail'); box.hidden = false;
      box.appendChild(h('div', { class: 'p-loading', text: 'Loading device\u2026' }));
      Promise.all([api.getDevice(qid), api.listRecords({ deviceId: qid, limit: 50 })]).then(function (r) {
        var d = r[0]; box.textContent = ''; box.appendChild(h('p', {}, [h('a', { href: './', text: '\u2190 All devices' })]));
        if (!d) { box.appendChild(h('div', { class: 'empty', text: 'Device not found in your account.' })); return; }
        box.appendChild(h('h1', { text: d.name })); box.appendChild(h('p', { class: 'sub', text: 'Serial ' + d.id }));
        var dl = h('dl', { class: 'spec' });
        [['Status', stat(d.status)], ['Last sync', fmt(d.lastSync)], ['Battery', d.battery == null ? 'Not reported yet' : d.battery + '%'], ['Firmware version', d.firmware || 'Not reported yet'], ['Records waiting to upload', d.lastSync ? String(d.pending) : 'Unknown'], ['Registered', day(d.registeredAt) || 'Unknown'], ['Purchase date', day(d.purchaseDate) || 'Not recorded'], ['Warranty until', day(d.warrantyUntil) || 'Not recorded']].forEach(function (p) {
          dl.appendChild(h('div', {}, [h('dt', { text: p[0] }), h('dd', {}, [typeof p[1] === 'string' ? document.createTextNode(p[1]) : p[1]])]));
        });
        var s = h('section', { class: 'panel' }, [h('h2', { text: 'Device details' }), dl]); box.appendChild(s);
        var s2 = h('section', { class: 'panel' }, [h('h2', { text: 'Latest uploaded records' })]);
        if (!r[1].length) s2.appendChild(h('div', { class: 'empty', text: 'No records uploaded from this device yet.' }));
        else { var ul = h('ul', { class: 'dl' }); r[1].slice(0, 5).forEach(function (x) { ul.appendChild(h('li', {}, [h('span', { text: fmt(x.timestamp) }), h('span', { text: 'Adjusted field intensity: ' + x.adjusted + ' raw units' })])); }); s2.appendChild(ul); s2.appendChild(h('a', { class: 'btn', href: '../logs/', text: 'Open all logs' })); }
        box.appendChild(s2);
      }).catch(function (e) { box.textContent = ''; box.appendChild(h('div', { class: 'empty', text: F.message(e) })); });
    } else {
      var list = $('devList');
      var load = function () {
        list.textContent = ''; list.appendChild(h('li', {}, [h('span', { class: 'muted', text: 'Loading\u2026' })]));
        api.listDevices().then(function (ds) {
          list.textContent = '';
          if (!ds.length) { list.appendChild(h('li', {}, [h('div', { class: 'empty', style: 'width:100%', text: 'No devices registered yet. Register one with its serial number above.' })])); return; }
          ds.forEach(function (d) {
            list.appendChild(h('li', {}, [h('div', {}, [h('a', { href: '?id=' + encodeURIComponent(d.id), text: d.name }), h('div', { class: 'muted', style: 'font-size:13px', text: d.id + ' \u00b7 last sync ' + fmt(d.lastSync) + ' \u00b7 battery ' + (d.battery == null ? 'n/a' : d.battery + '%') + ' \u00b7 firmware ' + (d.firmware || 'n/a') })]), stat(d.status)]));
          });
        }).catch(function (e) { list.appendChild(h('li', {}, [h('div', { class: 'empty', style: 'width:100%', text: F.message(e) })])); });
      };
      load();
      $('regForm').addEventListener('submit', function (e) {
        e.preventDefault(); var inp = $('serial'), m = $('regMsg'); m.textContent = '';
        if (fld(inp, !/^[A-Za-z0-9-]{4,32}$/.test(inp.value.trim()))) return;
        var nmEl = $('devName'), btn = $('regForm').querySelector('button[type=submit]'); btn.disabled = true;
        api.registerDevice(inp.value.trim(), nmEl && nmEl.value.trim()).then(function (d) { inp.value = ''; if (nmEl) nmEl.value = ''; m.textContent = d.id + ' is now registered to your account. Readings appear after its first sync.'; load(); })
          .catch(function (er) { m.textContent = F.message(er); }).then(function () { btn.disabled = false; });
      });
    }
  }

  /* ---------- logs ---------- */
  if (page === 'logs') {
    var fDev = $('fDev'), fFrom = $('fFrom'), fTo = $('fTo'), current = [];
    api.listDevices().then(function (ds) { ds.forEach(function (d) { fDev.appendChild(h('option', { value: d.id, text: d.name + ' (' + d.id + ')' })); }); }).catch(function () {});
    var colors = ['#d6a65e', '#7fae45', '#efe9d8', '#e0674a'];
    function chart(recs) {
      var c = $('chart'), lg = $('legend'); c.textContent = ''; lg.textContent = '';
      if (!recs.length) { c.appendChild(h('div', { class: 'empty', text: 'No data to chart.' })); return; }
      var W = 800, H = 240, L = 54, B = 30, T = 26, R = 12, ts = recs.map(function (r) { return Date.parse(r.timestamp); }), t0 = Math.min.apply(0, ts), t1 = Math.max.apply(0, ts), mx = Math.max.apply(0, recs.map(function (r) { return r.adjusted; })) || 1;
      var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Line chart of adjusted field intensity in raw units over time. The same values are in the table below.');
      function s(n, a) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); return e; }
      function X(t) { return L + (t1 === t0 ? (W - L - R) / 2 : (t - t0) / (t1 - t0) * (W - L - R)); } function Y(v) { return T + (1 - v / mx) * (H - T - B); }
      for (var i = 0; i <= 4; i++) { var v = mx * i / 4; svg.appendChild(s('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: 'rgba(214,166,94,.18)' })); var tx = s('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end', fill: '#a9a48f', 'font-size': 11 }); tx.textContent = Math.round(v); svg.appendChild(tx); }
      var yl = s('text', { x: 12, y: 14, fill: '#a9a48f', 'font-size': 11 }); yl.textContent = 'Raw units'; svg.appendChild(yl);
      [t0, t1].forEach(function (t, i) { var tx = s('text', { x: X(t), y: H - 8, 'text-anchor': i ? 'end' : 'start', fill: '#a9a48f', 'font-size': 11 }); tx.textContent = new Date(t).toISOString().slice(0, 10); svg.appendChild(tx); });
      var ids = []; recs.forEach(function (r) { if (ids.indexOf(r.deviceId) < 0) ids.push(r.deviceId); });
      ids.forEach(function (id, i) {
        var pts = recs.filter(function (r) { return r.deviceId === id; }).sort(function (a, b) { return a.timestamp < b.timestamp ? -1 : 1; });
        svg.appendChild(s('polyline', { points: pts.map(function (p) { return X(Date.parse(p.timestamp)) + ',' + Y(p.adjusted); }).join(' '), fill: 'none', stroke: colors[i % 4], 'stroke-width': 2 }));
        pts.forEach(function (p) { svg.appendChild(s('circle', { cx: X(Date.parse(p.timestamp)), cy: Y(p.adjusted), r: 3, fill: colors[i % 4] })); });
        lg.appendChild(h('span', {}, [h('i', { style: 'background:' + colors[i % 4] }), id]));
      });
      c.appendChild(svg);
    }
    function render() {
      api.listRecords({ deviceId: fDev.value, from: fFrom.value, to: fTo.value }).then(function (recs) {
        current = recs; var tb = $('rows'); tb.textContent = ''; $('noRows').hidden = recs.length > 0; $('cnt').textContent = '(' + recs.length + ')';
        recs.forEach(function (r) {
          var cells = [r.deviceId, fmt(r.timestamp), r.raw, r.baseline, r.adjusted, r.peak, r.samples + ' samples, ' + r.mode, r.battery == null ? '' : r.battery + '%', r.firmware || '', r.location ? r.location : 'Not recorded', r.note || ''];
          var tr = h('tr'); cells.forEach(function (c, i) { tr.appendChild(h('td', { class: [2, 3, 4, 5, 7].indexOf(i) >= 0 ? 'n' : '', text: String(c) })); }); tb.appendChild(tr);
        });
        chart(recs);
      }).catch(function (e) { $('noRows').hidden = false; $('noRows').textContent = F.message(e); });
    }
    [fDev, fFrom, fTo].forEach(function (x) { x.addEventListener('change', render); });
    $('fReset').addEventListener('click', function () { fDev.value = ''; fFrom.value = ''; fTo.value = ''; render(); });
    function q(v) { v = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
    $('csv').addEventListener('click', function () {
      var head = ['device_id', 'timestamp_utc', 'raw_adc', 'baseline', 'adjusted_field_intensity_raw_units', 'peak_field_intensity_raw_units', 'sample_count', 'mode', 'battery_percent', 'firmware_version', 'location', 'operator_note'];
      var lines = [head.join(',')].concat(current.map(function (r) { return [r.deviceId, r.timestamp, r.raw, r.baseline, r.adjusted, r.peak, r.samples, r.mode, r.battery, r.firmware, r.location || '', r.note].map(q).join(','); }));
      var blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), a = h('a', { href: URL.createObjectURL(blob), download: 'voltguard-logs-' + new Date().toISOString().slice(0, 10) + '.csv' });
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });
    render();
  }

  /* ---------- support ---------- */
  if (page === 'support') {
    var tl = $('tickets');
    var lt = function () { tl.textContent = ''; api.listTickets().then(function (ts) { if (!ts.length) tl.appendChild(h('li', {}, [h('div', { class: 'empty', style: 'width:100%', text: 'No support requests yet.' })])); ts.forEach(function (t) { tl.appendChild(h('li', {}, [h('span', {}, [t.subject, h('span', { class: 'muted', text: '  ' + t.created })].concat(t.reply ? [h('div', { class: 'muted', style: 'font-size:13.5px;margin-top:4px', text: 'Reply: ' + t.reply })] : [])), h('span', { class: 'tag', text: t.status })])); }); }).catch(function (e) { tl.appendChild(h('li', {}, [h('span', { class: 'muted', text: F.message(e) })])); }); };
    lt();
    $('tkForm').addEventListener('submit', function (e) {
      e.preventDefault(); var m = $('tkMsg'); m.textContent = '';
      var b1 = fld($('tkS'), !$('tkS').value.trim()), b2 = fld($('tkM'), !$('tkM').value.trim()); if (b1 || b2) return;
      var btn = $('tkForm').querySelector('button[type=submit]'); btn.disabled = true;
      api.createTicket({ subject: $('tkS').value.trim(), message: $('tkM').value.trim() }).then(function () { $('tkS').value = ''; $('tkM').value = ''; m.textContent = 'Request sent. We\u2019ll reply here and by email.'; lt(); })
        .catch(function (er) { m.textContent = F.message(er); }).then(function () { btn.disabled = false; });
    });
  }

  /* ---------- settings ---------- */
  if (page === 'settings') {
    var u = session.user, pr = session.profile;
    $('pfName').value = pr.name || u.displayName || '';
    $('pfEmail').value = u.email || '';
    $('pfSince').textContent = day(pr.createdAt) || 'Unknown';
    var google = (u.providerData || []).some(function (p) { return p.providerId === 'google.com'; });
    var hasPw = (u.providerData || []).some(function (p) { return p.providerId === 'password'; });
    $('pfMethod').textContent = google && hasPw ? 'Email and password, Google' : google ? 'Google' : 'Email and password';
    if (!hasPw) { $('pwPanel').querySelector('form').hidden = true; $('pwNote').textContent = 'You sign in with Google, so your password is managed by your Google account.'; }
    $('pfForm').addEventListener('submit', function (e) {
      e.preventDefault(); var m = $('pfMsg'), v = $('pfName').value.trim(); m.textContent = '';
      if (fld($('pfName'), !v)) return;
      api.updateProfile({ name: v }).then(function () { m.textContent = 'Profile saved.'; }).catch(function (er) { m.textContent = F.message(er); });
    });
    $('pwForm').addEventListener('submit', function (e) {
      e.preventDefault(); var m = $('pwMsg'); m.textContent = '';
      var b1 = fld($('pwCur'), !$('pwCur').value), b2 = fld($('pwNew'), $('pwNew').value.length < 8), b3 = fld($('pwNew2'), $('pwNew2').value !== $('pwNew').value);
      if (b1 || b2 || b3) return;
      F.changePassword($('pwCur').value, $('pwNew').value).then(function () { ['pwCur', 'pwNew', 'pwNew2'].forEach(function (i) { $(i).value = ''; }); m.textContent = 'Password updated.'; })
        .catch(function (er) { m.textContent = F.message(er); });
    });
    $('resetLink').addEventListener('click', function () { F.resetPassword(u.email).then(function () { $('pwMsg').textContent = 'Reset link sent to ' + u.email + '.'; }).catch(function (er) { $('pwMsg').textContent = F.message(er); }); });
    api.listDevices().then(function (ds) {
      var box = $('warranty'); box.textContent = '';
      if (!ds.length) { box.appendChild(h('div', { class: 'empty', text: 'Register a device to see its purchase and warranty details.' })); return; }
      var dl = h('dl', { class: 'spec' });
      ds.forEach(function (d) { dl.appendChild(h('div', {}, [h('dt', { text: d.name + ' (' + d.id + ')' }), h('dd', { text: 'Purchased ' + (day(d.purchaseDate) || 'not recorded') + ' \u00b7 warranty ' + (d.warrantyUntil ? 'until ' + day(d.warrantyUntil) : 'not recorded') })])); });
      box.appendChild(dl);
    }).catch(function (e) { $('warranty').textContent = F.message(e); });
  }
  }
})();
