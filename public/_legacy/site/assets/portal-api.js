/* Customer portal data adapter (Website A), backed by Firestore.
   Every read and write is scoped to the signed-in user: users/{uid}/... (see FIREBASE_SCHEMA.md). */
(function () {
  'use strict';
  var F = window.VGFire, api = window.VGApi = window.VGApi || {};
  var SYNC_OVERDUE_H = 72;
  var session = null;
  api.session = function () {
    if (!session) session = F.requireUser();
    return session;
  };
  function base() { return api.session().then(function (s) { return 'users/' + s.user.uid; }); }
  function iso(ms) { return ms == null ? null : new Date(ms).toISOString(); }
  function status(d) {
    if (d.lastSyncAt == null) return 'Not yet synced';
    return (Date.now() - d.lastSyncAt) / 3600e3 > SYNC_OVERDUE_H ? 'Sync overdue' : 'Synced';
  }
  function device(d) {
    return { id: d.id, name: d.name || 'Unnamed device', status: status(d), lastSync: iso(d.lastSyncAt),
      battery: d.battery == null ? null : d.battery, firmware: d.firmware || null, pending: d.pendingRecords || 0,
      purchaseDate: iso(d.purchaseDate), warrantyUntil: iso(d.warrantyUntil), registeredAt: iso(d.registeredAt) };
  }
  function record(r) {
    return { id: r.id, deviceId: r.deviceId, seq: r.seq, timestamp: iso(r.timestamp), raw: r.raw, baseline: r.baseline,
      adjusted: r.adjusted, peak: r.peak, samples: r.samples, mode: r.mode, battery: r.battery, firmware: r.firmware,
      location: r.location || null, note: r.note || '' };
  }
  api.listDevices = function () {
    return base().then(function (b) { return F.list(b + '/devices'); }).then(function (ds) {
      return ds.map(device).sort(function (a, c) { return a.name.localeCompare(c.name); });
    });
  };
  api.getDevice = function (id) {
    return base().then(function (b) { return F.get(b + '/devices/' + id); }).then(function (d) { return d ? device(d) : null; });
  };
  api.listRecords = function (o) {
    o = o || {};
    return base().then(function (b) {
      return F.list(b + '/records', function (q) {
        if (o.deviceId) q = q.where('deviceId', '==', o.deviceId);
        if (o.from) q = q.where('timestamp', '>=', F.since(Date.parse(o.from + 'T00:00:00Z')));
        if (o.to) q = q.where('timestamp', '<', F.since(Date.parse(o.to + 'T00:00:00Z') + 864e5));
        return q.orderBy('timestamp', 'desc').limit(o.limit || 2000);
      });
    }).then(function (rs) { return rs.map(record); });
  };
  api.registerDevice = function (serial, name) {
    serial = serial.toUpperCase();
    return api.session().then(function (s) {
      var uid = s.user.uid;
      return F.get('deviceRegistry/' + serial).catch(function () { return null; }).then(function (reg) {
        if (reg && reg.ownerUid === uid) throw new Error('That serial number is already in your list.');
        if (reg) throw new Error('That serial number is registered to another account. Contact support if this is your unit.');
        return F.set('deviceRegistry/' + serial, { ownerUid: uid, registeredAt: new Date() });
      }).then(function () {
        return F.set('users/' + uid + '/devices/' + serial, { name: name || 'Unnamed device', registeredAt: new Date(), lastSyncAt: null, battery: null, firmware: null, pendingRecords: 0 });
      }).then(function () { return api.getDevice(serial); });
    });
  };
  api.renameDevice = function (id, name) { return base().then(function (b) { return F.update(b + '/devices/' + id, { name: name }); }); };
  api.listTickets = function () {
    return base().then(function (b) { return F.list(b + '/tickets', function (q) { return q.orderBy('createdAt', 'desc').limit(50); }); })
      .then(function (ts) { return ts.map(function (t) { return { id: t.id, subject: t.subject, status: t.status || 'Open', created: iso(t.createdAt).slice(0, 10), reply: t.reply || '' }; }); });
  };
  api.createTicket = function (t) {
    return api.session().then(function (s) {
      return F.add('users/' + s.user.uid + '/tickets', { subject: t.subject, message: t.message, status: 'Open', createdAt: new Date(), email: s.user.email });
    });
  };
  api.listNotifications = function () {
    return base().then(function (b) { return F.list(b + '/notifications', function (q) { return q.orderBy('createdAt', 'desc').limit(20); }); })
      .then(function (ns) { return ns.map(function (n) { return { id: n.id, text: n.text, kind: n.kind || 'info', read: !!n.read, created: iso(n.createdAt) }; }); });
  };
  api.markNotificationsRead = function (ids) {
    return base().then(function (b) { return Promise.all(ids.map(function (id) { return F.update(b + '/notifications/' + id, { read: true }); })); });
  };
  api.updateProfile = function (patch) {
    return api.session().then(function (s) {
      var p = s.user.updateProfile && patch.name ? s.user.updateProfile({ displayName: patch.name }) : Promise.resolve();
      return p.then(function () { return F.set('users/' + s.user.uid, patch, true); });
    });
  };
})();
