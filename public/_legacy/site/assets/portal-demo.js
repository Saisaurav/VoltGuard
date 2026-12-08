/* DEMONSTRATION DATA ADAPTER for the customer portal frontend.
   Everything here is invented sample data so the interface can be reviewed. It is NOT real device data.
   Replace this file with a real adapter that calls the authenticated API (same method names, same shapes).
   The real API must return only the signed-in customer's own devices, records, tickets and notifications. */
(function () {
  var api = window.VGApi = window.VGApi || {};
  api.demo = true;
  var devices = [
    { id: 'VG-DEMO-0001', name: 'Demo unit A', status: 'Synced', lastSync: '2026-11-28T09:12:00Z', battery: 82, firmware: '0.0.0-demo', pending: 0 },
    { id: 'VG-DEMO-0002', name: 'Demo unit B', status: 'Sync overdue', lastSync: '2026-11-12T16:40:00Z', battery: 41, firmware: '0.0.0-demo', pending: 3 }
  ];
  var seed = 7; function rnd() { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }
  var notes = ['', '', '', 'Checked after baseline reset', 'Antenna held in hand (unstable)'];
  var records = [];
  function gen(id, n, startDay, span, base) {
    for (var i = 0; i < n; i++) {
      var day = startDay + Math.floor(i * span / n), hr = 6 + Math.floor(rnd() * 12), mi = Math.floor(rnd() * 60);
      var baseline = base + Math.round(rnd() * 12), adj = Math.round(rnd() < .25 ? 300 + rnd() * 900 : rnd() * 160);
      records.push({ deviceId: id, seq: i + 1, timestamp: '2026-11-' + ('0' + day).slice(-2) + 'T' + ('0' + hr).slice(-2) + ':' + ('0' + mi).slice(-2) + ':00Z',
        raw: baseline + adj, baseline: baseline, adjusted: adj, peak: adj + Math.round(rnd() * 120), samples: rnd() < .5 ? 64 : 128,
        mode: rnd() < .7 ? 'Normal' : 'High sensitivity', battery: Math.max(35, 90 - i * 2), firmware: '0.0.0-demo', location: null, note: notes[Math.floor(rnd() * notes.length)] });
    }
  }
  gen('VG-DEMO-0001', 22, 3, 25, 1860); gen('VG-DEMO-0002', 12, 1, 11, 1895);
  records.sort(function (a, b) { return a.timestamp < b.timestamp ? 1 : -1; });
  var tickets = [{ id: 'DEMO-T1', subject: 'Example: question about sensitivity setting', status: 'Demo only', created: '2026-11-20' }];
  var notifications = [
    { id: 'n1', text: 'Demo: a firmware update is available for Demo unit A.', kind: 'firmware' },
    { id: 'n2', text: 'Demo: Demo unit B has not synchronised for a long time.', kind: 'sync' }
  ];
  var P = function (v) { return Promise.resolve(v); };
  api.listDevices = function () { return P(devices.slice()); };
  api.getDevice = function (id) { return P(devices.filter(function (d) { return d.id === id; })[0] || null); };
  api.listRecords = function (o) {
    o = o || [];
    return P(records.filter(function (r) {
      return (!o.deviceId || r.deviceId === o.deviceId) && (!o.from || r.timestamp.slice(0, 10) >= o.from) && (!o.to || r.timestamp.slice(0, 10) <= o.to);
    }));
  };
  api.registerDevice = function (serial) {
    if (devices.some(function (d) { return d.id === serial; })) return Promise.reject(new Error('That serial number is already in this list.'));
    var d = { id: serial, name: 'Unnamed device', status: 'Not yet synced', lastSync: null, battery: null, firmware: null, pending: 0 };
    devices.push(d); return P(d);
  };
  api.listTickets = function () { return P(tickets.slice()); };
  api.createTicket = function (t) { var n = { id: 'DEMO-T' + (tickets.length + 1), subject: t.subject, status: 'Not sent (demo)', created: new Date().toISOString().slice(0, 10) }; tickets.unshift(n); return P(n); };
  api.listNotifications = function () { return P(notifications.slice()); };
})();
