/* VoltGuard Fleet Dashboard (Website B) - shared data layer, backed by Firebase (Auth + Firestore).
   On load it signs the user in (or redirects to /login), loads their organisation from Firestore into memory
   and resolves VG.ready. Pages call VG.ready.then(...) and then use the synchronous getters below.
   Writes update the in-memory copy immediately and are saved to Firestore in the background.
   Readings are electric-field intensity in raw ADC units, never voltage. Structure: FIREBASE_SCHEMA.md. */
(function () {
  'use strict';
  const F = window.VGFire;

  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  const SETTINGS_DEFAULT = { syncThresholdH: 72, offlineDays: 7, lowBattery: 20 };
  const SETTINGS = Object.assign({}, SETTINGS_DEFAULT);
  const ORG = { id: null, name: '', type: '', units: '', plan: '', domain: '' };
  const USER = { uid: null, name: '', initials: '', role: 'Operator', email: '', team: '' };
  const TEAMS = [];
  const SITES = [];
  const PALETTE = ['#7fae45', '#d6a65e', '#6fa3b8', '#c98bb9', '#e0674a', '#9a8cf0'];
  const HIGH_ADJ = 300; // adjusted value treated as "unusually high" for review
  const REVIEW = {
    unreviewed: { label: 'Not reviewed', cls: 'neutral' },
    pending:    { label: 'Pending review', cls: 'warn' },
    reviewed:   { label: 'Reviewed, no action', cls: 'ok' },
    fence:      { label: 'Confirmed: illegal fence', cls: 'bad' },
    conductor:  { label: 'Confirmed: live conductor', cls: 'bad' },
    false:      { label: 'False alarm', cls: 'neutral' }
  };
  const LABELS = { confirmed: 'Confirmed detection', false: 'False alarm' };
  const ROLES = {
    Admin:    { desc: 'Manage users, devices and organisation settings.', perms: ['Manage users', 'Manage devices', 'Change settings', 'Export data'] },
    Manager:  { desc: 'View all devices, export information and assign devices.', perms: ['View all devices', 'Export data', 'Assign devices'] },
    Operator: { desc: 'Read-only access to devices assigned to them.', perms: ['View assigned devices'] }
  };

  /* ---- in-memory copy of the organisation ---- */
  const db = { devices: [], records: [], syncs: [], audit: [], alertState: {}, members: [], invites: [], prefs: {}, orgSettings: {} };
  let RECORD_DAYS = 400; // how far back records are loaded

  const now = () => Date.now();
  const hoursSince = ms => ms == null ? null : Math.max(0, (now() - ms) / 3600e3);
  const orgPath = p => 'orgs/' + ORG.id + (p ? '/' + p : '');
  function save(p) {
    return Promise.resolve(p).catch(err => {
      console.error(err);
      if (window.VGUI) window.VGUI.toast('Couldn\u2019t save: ' + F.message(err), 'bad');
    });
  }

  /* ---- devices ---- */
  function shapeDevice(d) {
    return {
      id: d.id, serial: d.serial || '', name: d.name || '', team: d.team || '', assignedTo: d.assignedTo || '',
      battery: d.battery == null ? null : d.battery, firmware: d.firmware || null, storage: d.storage || 0,
      lastSyncAt: d.lastSyncAt == null ? null : d.lastSyncAt, homeSite: d.homeSite || null,
      state: d.state || 'active', note: d.note || '', added: true, addedAt: d.addedAt || null, fwRequested: d.fwRequested || null
    };
  }
  function devices() {
    return db.devices.map(d => Object.assign({}, d, { hours: hoursSince(d.lastSyncAt) }));
  }
  const byId = id => devices().find(d => d.id === id);
  function addDevices(arr) {
    arr.forEach(a => {
      const d = shapeDevice(Object.assign({ battery: null, firmware: null, storage: 0, lastSyncAt: null, state: 'active', addedAt: now() }, a));
      db.devices.push(d);
      const doc = Object.assign({}, d); delete doc.id; delete doc.added;
      doc.addedAt = new Date(); doc.addedBy = USER.uid;
      save(F.set(orgPath('devices/' + d.id), doc));
    });
  }
  function editDevice(id, patch) {
    const d = db.devices.find(x => x.id === id); if (!d) return;
    Object.assign(d, patch);
    const doc = Object.assign({}, patch); delete doc.hours;
    save(F.set(orgPath('devices/' + id), doc, true));
  }
  function nextDeviceId() {
    const nums = db.devices.map(d => parseInt(d.id.replace(/\D/g, ''), 10)).filter(n => !isNaN(n));
    return 'VG-' + String(Math.max(0, ...nums) + 1).padStart(3, '0');
  }

  /* ---- audit trail (append-only) ---- */
  const CATEGORY = a => /export/i.test(a) ? 'Report' : /invite|role|member|access|user/i.test(a) ? 'User' : /setting|threshold|notification|retention/i.test(a) ? 'Settings' : /review|alert|label/i.test(a) ? 'Review' : 'Device';
  function audit(action, resource, desc) {
    const e = { t: now(), user: USER.name, uid: USER.uid, action, resource: String(resource), desc: String(desc || ''), cat: CATEGORY(action) };
    db.audit.unshift(e);
    save(F.add(orgPath('audit'), Object.assign({}, e, { t: new Date(e.t) })));
  }
  function auditEntries() { return db.audit.slice().sort((a, b) => b.t - a.t); }

  /* ---- log records ---- */
  function shapeRecord(r) {
    const ms = r.timestamp;
    return {
      docId: r.id, ms, deviceId: r.deviceId, seq: r.seq, key: r.deviceId + '#' + r.seq,
      baseline: r.baseline, adjusted: r.adjusted, raw: r.raw != null ? r.raw : (r.baseline || 0) + (r.adjusted || 0), peak: r.peak,
      mode: r.mode || 'Standard', samples: r.samples || 32, battery: r.battery == null ? null : r.battery, firmware: r.firmware || '',
      timeUncertain: !!r.timeUncertain, unstable: !!r.unstable, site: r.site || null,
      // Location captured on the device (Device API v1). Legacy records have none of these.
      locCode: r.locCode || null, locListVer: r.locListVer == null ? null : r.locListVer,
      locStatus: r.locStatus || (r.locCode ? 'unknown' : 'missing'), resolvedLocCode: r.resolvedLocCode || null,
      unusual: r.unusual == null ? r.adjusted >= HIGH_ADJ : !!r.unusual, extra: r.extra || null, serial: r.serial || '',
      review: r.review || (r.adjusted >= HIGH_ADJ ? 'pending' : 'unreviewed'), note: r.note || '', reviewedBy: r.reviewedBy || ''
    };
  }
  const recIndex = {};
  function indexRecords() {
    Object.keys(recIndex).forEach(k => delete recIndex[k]);
    db.records.sort((a, b) => a.ms - b.ms).forEach(r => { (recIndex[r.deviceId] = recIndex[r.deviceId] || []).push(r); });
  }
  function recordsFor(id) { return (recIndex[id] || []).map(x => Object.assign({}, x)); }
  function allRecords() { return db.records.map(x => Object.assign({}, x)); }
  function setReview(key, patch) {
    const r = db.records.find(x => x.key === key); if (!r) return;
    Object.assign(r, patch, { reviewedBy: USER.name });
    const doc = Object.assign({}, patch, { reviewedBy: USER.name, reviewedByUid: USER.uid, reviewedAt: new Date() });
    save(F.update(orgPath('records/' + r.docId), doc));
  }

  /* ---- sync history: one document per upload session ---- */
  function syncHistory(id) {
    const list = db.syncs.filter(s => s.deviceId === id && s.ms > now() - 30 * 864e5).sort((a, b) => a.ms - b.ms);
    return list.map((s, i) => ({ ms: s.ms, records: s.records, ok: s.ok, gapH: i ? (s.ms - list[i - 1].ms) / 3600e3 : 0 }));
  }

  /* ---- status rules (shared by every page) ---- */
  function statusOf(d) {
    if (d.state === 'retired') return { key: 'retired', label: 'Retired', cls: 'neutral' };
    if (d.state === 'lost') return { key: 'lost', label: 'Marked lost', cls: 'bad' };
    if (d.hours == null) return { key: 'new', label: 'Awaiting first sync', cls: 'neutral' };
    if (d.hours > SETTINGS.offlineDays * 24) return { key: 'offline', label: 'Offline', cls: 'bad' };
    if (d.hours > SETTINGS.syncThresholdH) return { key: 'overdue', label: 'Sync overdue', cls: 'warn' };
    if (d.battery != null && d.battery < SETTINGS.lowBattery) return { key: 'lowbatt', label: 'Low battery', cls: 'warn' };
    return { key: 'ok', label: 'Syncing normally', cls: 'ok' };
  }

  /* ---- alerts & events, derived from records and device status ---- */
  function alerts() {
    const NOW = now(), out = [], st = db.alertState;
    devices().forEach(d => {
      const s = statusOf(d);
      const add = (key, sev, type, title, ms, extra) => {
        const a = Object.assign({ key, sev, type, title, device: d.id, team: d.team, ms, site: null, reading: null, status: 'open', label: null }, extra || {});
        if (st[key]) Object.assign(a, st[key]);
        out.push(a);
      };
      if (d.hours != null) {
        const lastMs = d.lastSyncAt;
        if (s.key === 'offline') add('off-' + d.id + '-' + lastMs, 'warning', 'Offline', `No sync for ${Math.floor(d.hours / 24)} days`, lastMs + SETTINGS.offlineDays * 864e5);
        else if (s.key === 'overdue') add('ovd-' + d.id + '-' + lastMs, 'warning', 'Sync overdue', `Last sync ${Math.round(d.hours)} h ago`, lastMs + SETTINGS.syncThresholdH * 3600e3);
        if (d.battery != null && d.battery < SETTINGS.lowBattery && d.state === 'active') add('bat-' + d.id + '-' + lastMs, 'warning', 'Low battery', `Battery at ${d.battery}%`, lastMs);
        if (d.firmware && FIRMWARE.current && d.firmware !== FIRMWARE.current && d.state === 'active') add('fw-' + d.id + '-' + d.firmware, 'info', 'Firmware', `Running ${d.firmware}, ${FIRMWARE.current} available`, Math.max(lastMs, FIRMWARE.releasedAt || 0));
      }
      if (d.state === 'lost') add('lost-' + d.id, 'critical', 'Device lost', 'Marked lost by an administrator', d.lostAt || NOW);
      const recs = recIndex[d.id] || [];
      const highs = recs.filter(x => x.adjusted >= HIGH_ADJ);
      highs.forEach(x => {
        const rv = x.review;
        const status = rv === 'pending' || rv === 'unreviewed' ? 'open' : 'reviewed';
        const label = rv === 'fence' || rv === 'conductor' ? 'confirmed' : rv === 'false' ? 'false' : null;
        out.push({ key: x.key, rec: x.key, sev: 'critical', type: 'Unusual reading', title: `Adjusted ${x.adjusted} raw units (peak ${x.peak})`,
          device: d.id, team: d.team, ms: x.ms, site: x.site, loc: x.resolvedLocCode || null, reading: { raw: x.raw, adjusted: x.adjusted, peak: x.peak, baseline: x.baseline, mode: x.mode },
          status, label, review: rv, note: x.note });
      });
      // repeated detections: 2+ unusually high readings within 14 days on the same device
      for (let i = 1; i < highs.length; i++) {
        if (highs[i].ms - highs[i - 1].ms <= 14 * 864e5) {
          add('rep-' + highs[i].key, 'warning', 'Repeated detection', `${d.id} logged high readings ${Math.max(1, Math.round((highs[i].ms - highs[i - 1].ms) / 864e5))} day(s) apart`, highs[i].ms + 60e3, { site: highs[i].site });
        }
      }
      recs.filter(x => x.unstable && NOW - x.ms < 21 * 864e5).forEach(x => add('uns-' + x.key, 'info', 'Unstable signal', `Record ${x.seq} flagged as unstable`, x.ms, { site: x.site, reading: { raw: x.raw, adjusted: x.adjusted, peak: x.peak, baseline: x.baseline, mode: x.mode } }));
    });
    return out.sort((a, b) => b.ms - a.ms);
  }
  function setAlert(a, patch) {
    if (a.rec) {
      const map = { reviewed: 'reviewed', confirmed: 'fence', false: 'false', open: 'pending' };
      const review = patch.review || (patch.label ? map[patch.label] : patch.status === 'reviewed' ? 'reviewed' : map.open);
      setReview(a.rec, { review });
    } else {
      db.alertState[a.key] = Object.assign({}, db.alertState[a.key] || {}, patch);
      save(F.set(orgPath('alertState/' + encodeURIComponent(a.key)), Object.assign({}, patch, { by: USER.uid, at: new Date() }), true));
    }
  }

  /* ---- team members ----
     Joined people live in orgs/{org}/members/{uid}; pending invites in invites/{email}. */
  function members() {
    const joined = db.members.map(m => ({ id: m.id, name: m.name || m.email, email: m.email, role: m.role || 'Operator', team: m.team || '', status: m.status || 'Active', lastH: hoursSince(m.lastActiveAt), you: m.id === USER.uid }));
    const invited = db.invites.map(i => ({ id: 'inv:' + i.id, name: i.name || i.id, email: i.id, role: i.role || 'Operator', team: i.team || '', status: 'Invited', lastH: null }));
    return joined.concat(invited);
  }
  function saveMembers(list) {
    const before = members();
    const ids = new Set(list.map(m => m.id));
    before.filter(m => !ids.has(m.id)).forEach(m => {
      if (m.status === 'Invited') { db.invites = db.invites.filter(i => 'inv:' + i.id !== m.id); save(F.remove('invites/' + m.email)); }
      else { db.members = db.members.filter(x => x.id !== m.id); save(F.set(orgPath('members/' + m.id), { status: 'Removed', role: 'Operator', removedAt: new Date() }, true)); }
    });
    list.forEach(m => {
      const old = before.find(b => b.id === m.id);
      if (m.status === 'Invited') {
        const email = m.email.toLowerCase();
        if (!old || old.role !== m.role || old.team !== m.team || old.name !== m.name) {
          const inv = { name: m.name, role: m.role, team: m.team, orgId: ORG.id, orgName: ORG.name, invitedBy: USER.uid, invitedAt: new Date() };
          const ix = db.invites.findIndex(i => i.id === email);
          if (ix >= 0) Object.assign(db.invites[ix], inv); else db.invites.push(Object.assign({ id: email }, inv));
          m.id = 'inv:' + email;
          save(F.set('invites/' + email, inv));
        }
      } else if (old && (old.role !== m.role || old.team !== m.team || old.status !== m.status)) {
        const x = db.members.find(y => y.id === m.id); if (x) Object.assign(x, { role: m.role, team: m.team, status: m.status });
        save(F.set(orgPath('members/' + m.id), { role: m.role, team: m.team, status: m.status }, true));
      }
    });
  }

  /* ---- preferences (settings page) ----
     Organisation-wide values live on orgs/{org}; personal ones on the member document. */
  const ORG_KEYS = ['orgName', 'orgType', 'tz', 'autoFw', 'retention'];
  function prefs() {
    const o = db.orgSettings;
    return Object.assign({}, db.prefs, { orgName: ORG.name, orgType: ORG.type, tz: o.tz, autoFw: o.autoFw, retention: o.retention, userName: USER.name, userEmail: USER.email });
  }
  function savePrefs(p) {
    const orgDoc = { settings: Object.assign({}, db.orgSettings) }, mine = {};
    Object.keys(p).forEach(k => {
      if (k === 'thresholds') { Object.assign(SETTINGS, p.thresholds); Object.assign(orgDoc.settings, p.thresholds); }
      else if (k === 'orgName') { ORG.name = p.orgName; orgDoc.name = p.orgName; }
      else if (k === 'orgType') { ORG.type = p.orgType; orgDoc.type = p.orgType; }
      else if (ORG_KEYS.includes(k)) orgDoc.settings[k] = p[k];
      else if (k === 'userName') { USER.name = p.userName; mine.name = p.userName; }
      else if (k !== 'userEmail') { db.prefs[k] = p[k]; }
    });
    db.orgSettings = orgDoc.settings;
    mine.prefs = Object.assign({}, db.prefs);
    if (USER.role === 'Admin') save(F.set(orgPath(), orgDoc, true));
    save(F.set(orgPath('members/' + USER.uid), mine, true));
    if (mine.name) save(F.set('users/' + USER.uid, { name: mine.name }, true));
  }

  /* ---- locations & institution maps (Part 3) ----
     orgs/{org}/maps/{mapId}             name, imagePath, contentType, size, width, height, imageVersion, createdAt/By, updatedAt/By
     orgs/{org}/locations/{code}         see js/locations.js
     orgs/{org}/locationAliases/{code}   targetCode, note, createdAt, createdBy
     orgs/{org}/locationStats/{code}     written only by the Device API (read-only here)
     orgs/{org}.locationVersion          bumped in the SAME batch as every location change, so devices
                                         know to re-download their list (GET /api/device/v1/locations). */
  const L = () => window.VGLoc;
  const LOC = { maps: [], locations: new Map(), aliases: new Map(), stats: new Map(), version: 0, loadError: null };
  const canEditLocations = () => USER.role === 'Admin' || USER.role === 'Manager';
  const canAdminMaps = () => USER.role === 'Admin';
  function needEditor() { if (!canEditLocations()) { const e = new Error('permission-denied'); e.code = 'permission-denied'; throw e; } }
  const versionBump = () => ({ op: 'update', path: orgPath(), data: { locationVersion: F.inc(1) } });
  function shapeLoc(d) {
    return { code: d.id, name: d.name || d.id, type: d.type || 'location', parentCode: d.parentCode || null, mapId: d.mapId || null,
      x: d.x == null ? null : d.x, y: d.y == null ? null : d.y, active: d.active !== false, createdAt: d.createdAt || null, updatedAt: d.updatedAt || null };
  }
  function shapeMap(d) {
    return { id: d.id, name: d.name || 'Map', imagePath: d.imagePath || '', contentType: d.contentType || '', size: d.size || 0,
      width: d.width || 0, height: d.height || 0, imageVersion: d.imageVersion || 1, createdAt: d.createdAt || null, updatedAt: d.updatedAt || null };
  }
  const locList = opts => [...LOC.locations.values()].filter(l => (opts && opts.includeInactive) || l.active).map(l => Object.assign({}, l));
  function commitLocations(ops) {
    // Locations changes always carry the version bump; Firestore rules reject a location write without it.
    return F.batch(ops.concat([versionBump()])).then(() => { LOC.version += 1; });
  }
  /** Create (isNew) or update a location. Resolves the saved location; rejects with { fields } on validation errors. */
  function saveLocation(input, isNew) {
    return Promise.resolve().then(() => {
      needEditor();
      const err = L().validateLocation(input, { isNew, locs: LOC.locations, aliases: LOC.aliases });
      if (Object.keys(err).length) { const e = new Error('invalid'); e.fields = err; throw e; }
      const doc = L().toDoc(input), old = LOC.locations.get(doc.code);
      const data = Object.assign({}, doc, { updatedAt: new Date(), updatedBy: USER.uid });
      if (isNew) Object.assign(data, { createdAt: new Date(), createdBy: USER.uid });
      return commitLocations([{ op: 'set', path: orgPath('locations/' + doc.code), data, merge: !isNew }]).then(() => {
        const saved = shapeLoc(Object.assign({ id: doc.code }, old || {}, data));
        LOC.locations.set(doc.code, saved);
        const what = isNew ? 'Location created' : old && (old.x !== saved.x || old.y !== saved.y) && old.name === saved.name && old.type === saved.type && old.parentCode === saved.parentCode ? 'Location moved' : 'Location updated';
        audit(what, doc.code, `${saved.name} (${L().typeLabel(saved.type)})${saved.parentCode ? ' under ' + saved.parentCode : ''}`);
        return Object.assign({}, saved);
      });
    });
  }
  /** Places or moves one marker (used after dragging or 'Place on map'). */
  function moveLocation(code, mapId, x, y) {
    const l = LOC.locations.get(code); if (!l) return Promise.reject(new Error('This location no longer exists.'));
    return saveLocation(Object.assign({}, l, { mapId, x, y }), false);
  }
  const unplaceLocation = code => { const l = LOC.locations.get(code); return l ? saveLocation(Object.assign({}, l, { mapId: null, x: null, y: null }), false) : Promise.resolve(); };
  /** Archiving keeps the code reserved and history resolvable; devices stop receiving it. */
  function setLocationActive(code, active) {
    const l = LOC.locations.get(code); if (!l) return Promise.resolve();
    return saveLocation(Object.assign({}, l, { active }), false).then(r => { audit(active ? 'Location restored' : 'Location archived', code, l.name); return r; });
  }
  /** Why a location cannot be permanently deleted ('' when it can). */
  function deleteBlocker(code) {
    if (L().descendants(code, LOC.locations).length) return 'It has child locations. Move or delete them first.';
    if ([...LOC.aliases.values()].some(a => a.targetCode === code)) return 'Aliases point to it. Remove those aliases first.';
    const st = LOC.stats.get(code);
    if ((st && st.readingCount) || db.records.some(r => r.resolvedLocCode === code || r.locCode === code)) return 'Readings were recorded here. Archive it instead so history stays linked.';
    return '';
  }
  function deleteLocation(code) {
    return Promise.resolve().then(() => {
      needEditor();
      const why = deleteBlocker(code); if (why) throw new Error(why);
      const l = LOC.locations.get(code);
      return commitLocations([{ op: 'delete', path: orgPath('locations/' + code) }]).then(() => {
        LOC.locations.delete(code);
        audit('Location deleted', code, l ? l.name : '');
      });
    });
  }
  /* aliases */
  function saveAlias(aliasCode, targetCode, note) {
    return Promise.resolve().then(() => {
      needEditor();
      const err = L().validateAlias(aliasCode, targetCode, { locs: LOC.locations, aliases: LOC.aliases });
      if (Object.keys(err).length) { const e = new Error('invalid'); e.fields = err; throw e; }
      const a = L().normCode(aliasCode), t = L().normCode(targetCode);
      const data = { targetCode: t, note: String(note || '').trim().slice(0, 200), createdAt: new Date(), createdBy: USER.uid };
      return commitLocations([{ op: 'set', path: orgPath('locationAliases/' + a), data }]).then(() => {
        LOC.aliases.set(a, Object.assign({ code: a }, data));
        audit('Location alias added', a, `${a} \u2192 ${t}${data.note ? ' (' + data.note + ')' : ''}`);
      });
    });
  }
  function removeAlias(aliasCode) {
    return Promise.resolve().then(() => {
      needEditor();
      const a = LOC.aliases.get(aliasCode);
      return commitLocations([{ op: 'delete', path: orgPath('locationAliases/' + aliasCode) }]).then(() => {
        LOC.aliases.delete(aliasCode);
        audit('Location alias removed', aliasCode, a ? `${aliasCode} \u2192 ${a.targetCode}` : '');
      });
    });
  }
  /* maps (images in Firebase Storage) */
  const mapPath = (mapId, version, ext) => orgPath('maps/' + mapId + '/' + version + '.' + ext);
  function readImageSize(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => { res({ width: img.naturalWidth, height: img.naturalHeight }); URL.revokeObjectURL(url); };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('That file could not be read as an image.')); };
      img.src = url;
    });
  }
  function newMapId() { return 'map-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  /** Uploads an image and creates the map document. */
  function createMap(name, file, onProgress) {
    return Promise.resolve().then(() => {
      if (!canAdminMaps()) { const e = new Error('permission-denied'); e.code = 'permission-denied'; throw e; }
      const bad = L().validateImageFile(file); if (bad) throw new Error(bad);
      const nm = String(name || '').trim().slice(0, 80) || 'Site map';
      const id = newMapId(), ext = L().IMAGE_TYPES[file.type];
      return readImageSize(file).then(size => F.upload(mapPath(id, 1, ext), file, { contentType: file.type, customMetadata: { uploadedBy: USER.uid } }, onProgress)
        .then(up => {
          const data = { name: nm, imagePath: up.path, contentType: file.type, size: up.size, width: size.width, height: size.height, imageVersion: 1,
            createdAt: new Date(), createdBy: USER.uid, updatedAt: new Date(), updatedBy: USER.uid };
          return F.set(orgPath('maps/' + id), data).catch(err => F.removeFile(up.path).catch(() => {}).then(() => { throw err; }))
            .then(() => { const m = shapeMap(Object.assign({ id }, data)); LOC.maps.push(m); audit('Map uploaded', id, nm); return Object.assign({}, m); });
        }));
    });
  }
  /** Replaces the image; locations keep their positions (fractions of the image). */
  function replaceMapImage(mapId, file, onProgress) {
    return Promise.resolve().then(() => {
      if (!canAdminMaps()) { const e = new Error('permission-denied'); e.code = 'permission-denied'; throw e; }
      const m = LOC.maps.find(x => x.id === mapId); if (!m) throw new Error('This map no longer exists.');
      const bad = L().validateImageFile(file); if (bad) throw new Error(bad);
      const ver = (m.imageVersion || 1) + 1, ext = L().IMAGE_TYPES[file.type], oldPath = m.imagePath;
      return readImageSize(file).then(size => F.upload(mapPath(mapId, ver, ext), file, { contentType: file.type, customMetadata: { uploadedBy: USER.uid } }, onProgress)
        .then(up => {
          const patch = { imagePath: up.path, contentType: file.type, size: up.size, width: size.width, height: size.height, imageVersion: ver, updatedAt: new Date(), updatedBy: USER.uid };
          return F.update(orgPath('maps/' + mapId), patch).catch(err => F.removeFile(up.path).catch(() => {}).then(() => { throw err; }))
            .then(() => {
              Object.assign(m, patch);
              audit('Map image replaced', mapId, `${m.name} (version ${ver})`);
              // the old object is only removed once the document points at the new one
              return (oldPath && oldPath !== up.path ? F.removeFile(oldPath) : Promise.resolve())
                .then(() => ({ map: Object.assign({}, m), oldFileRemoved: true }), err => { console.warn('Old map image not removed', oldPath, err); return { map: Object.assign({}, m), oldFileRemoved: false }; });
            });
        }));
    });
  }
  function renameMap(mapId, name) {
    const m = LOC.maps.find(x => x.id === mapId); if (!m) return Promise.reject(new Error('This map no longer exists.'));
    const nm = String(name || '').trim().slice(0, 80); if (!nm) return Promise.reject(new Error('Give the map a name.'));
    if (!canAdminMaps()) { const e = new Error('permission-denied'); e.code = 'permission-denied'; return Promise.reject(e); }
    return F.update(orgPath('maps/' + mapId), { name: nm, updatedAt: new Date(), updatedBy: USER.uid }).then(() => { const old = m.name; m.name = nm; audit('Map renamed', mapId, `${old} \u2192 ${nm}`); });
  }
  /** Deletes a map: its markers are unplaced (never deleted), then the document and image are removed. */
  function deleteMap(mapId) {
    return Promise.resolve().then(() => {
      if (!canAdminMaps()) { const e = new Error('permission-denied'); e.code = 'permission-denied'; throw e; }
      const m = LOC.maps.find(x => x.id === mapId); if (!m) return { unplaced: 0, fileRemoved: true };
      const placed = [...LOC.locations.values()].filter(l => l.mapId === mapId);
      const now = new Date(), chunks = [];
      for (let i = 0; i < placed.length; i += 400) chunks.push(placed.slice(i, i + 400));
      let p = Promise.resolve();
      chunks.forEach(ch => { p = p.then(() => commitLocations(ch.map(l => ({ op: 'update', path: orgPath('locations/' + l.code), data: { mapId: null, x: null, y: null, updatedAt: now, updatedBy: USER.uid } })))
        .then(() => ch.forEach(l => Object.assign(LOC.locations.get(l.code), { mapId: null, x: null, y: null })))); });
      return p.then(() => F.remove(orgPath('maps/' + mapId))).then(() => {
        LOC.maps = LOC.maps.filter(x => x.id !== mapId);
        audit('Map deleted', mapId, `${m.name}; ${placed.length} marker${placed.length === 1 ? '' : 's'} unplaced`);
        return F.removeFile(m.imagePath).then(() => true, err => { console.warn('Map image not removed', m.imagePath, err); return false; })
          .then(fileRemoved => ({ unplaced: placed.length, fileRemoved }));
      });
    });
  }
  /** Records whose location resolves to `code` (newest first). */
  function recordsAt(code) {
    return db.records.filter(r => (r.resolvedLocCode || (r.locStatus === 'matched' ? r.locCode : null)) === code)
      .sort((a, b) => b.ms - a.ms).map(x => Object.assign({}, x));
  }

  /* ---- firmware ---- */
  const FIRMWARE = { current: '', releasedAt: null };

  /* ---- loading ---- */
  function loadingScreen(on, text) {
    let el = document.getElementById('vgLoading');
    if (on && !el) {
      const css = document.createElement('style');
      css.textContent = '#vgLoading{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;gap:14px;align-items:center;justify-content:center;background:#12150b;color:#a9a48f;font:14px Inter,sans-serif;transition:opacity .35s}#vgLoading i{width:26px;height:26px;border-radius:50%;border:2px solid rgba(214,166,94,.25);border-top-color:#d6a65e;animation:vgl .8s linear infinite}#vgLoading.out{opacity:0;pointer-events:none}#vgLoading a{color:#d6a65e}@keyframes vgl{to{transform:rotate(360deg)}}';
      document.head.appendChild(css);
      el = document.createElement('div'); el.id = 'vgLoading'; el.setAttribute('role', 'status');
      el.innerHTML = '<i></i><span>Loading your fleet\u2026</span>';
      document.body.appendChild(el);
    }
    if (el && text) el.querySelector('span').innerHTML = text;
    if (el && !on) { el.classList.add('out'); setTimeout(() => el.remove(), 400); }
  }

  const ready = (function () {
    loadingScreen(true);
    return F.requireUser().then(({ user, profile }) => {
      if (!profile.orgId) { location.replace('/account'); return new Promise(() => {}); }
      ORG.id = profile.orgId;
      return Promise.all([F.get(orgPath()), F.get(orgPath('members/' + user.uid))]).then(([org, me]) => {
        if (!org || !me || me.status === 'Suspended' || me.status === 'Removed') {
          loadingScreen(true, 'Your access to this organisation is not active. Ask an admin to restore it, or <a href="/account">go to your personal account</a>.');
          return new Promise(() => {});
        }
        Object.assign(ORG, { name: org.name || 'Organisation', type: org.type || '', plan: org.plan || '', domain: org.domain || '' });
        db.orgSettings = org.settings || {};
        ['syncThresholdH', 'offlineDays', 'lowBattery'].forEach(k => { if (db.orgSettings[k] != null) SETTINGS[k] = db.orgSettings[k]; });
        FIRMWARE.current = (org.firmware && org.firmware.current) || '';
        LOC.version = typeof org.locationVersion === 'number' ? org.locationVersion : 0;
        FIRMWARE.releasedAt = (org.firmware && org.firmware.releasedAt) || null;
        Object.assign(USER, { uid: user.uid, name: me.name || profile.name || user.email, email: user.email, role: me.role || 'Operator', team: me.team || '' });
        USER.initials = USER.name.replace(/^Dr\. /, '').split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();
        db.prefs = me.prefs || {};
        const since = F.since(now() - RECORD_DAYS * 864e5);
        const isAdmin = USER.role === 'Admin';
        return Promise.all([
          F.list(orgPath('teams'), q => q.orderBy('order')).catch(() => F.list(orgPath('teams'))),
          F.list(orgPath('sites')),
          F.list(orgPath('devices')),
          F.list(orgPath('records'), q => q.where('timestamp', '>=', since).orderBy('timestamp')),
          F.list(orgPath('syncs'), q => q.where('at', '>=', F.since(now() - 31 * 864e5))),
          F.list(orgPath('audit'), q => q.orderBy('t', 'desc').limit(500)).catch(() => []),
          F.list(orgPath('alertState')),
          F.list(orgPath('members')),
          isAdmin ? F.list('invites', q => q.where('orgId', '==', ORG.id)).catch(() => []) : Promise.resolve([]),
          // Location data must never block the rest of the dashboard (e.g. before the new rules are deployed)
          Promise.all([F.list(orgPath('maps')), F.list(orgPath('locations')), F.list(orgPath('locationAliases')), F.list(orgPath('locationStats')).catch(() => [])])
            .catch(err => { console.error(err); LOC.loadError = err; return [[], [], [], []]; })
        ]);
      }).then(([teams, sites, devs, recs, syncs, aud, alertState, mems, invites, locData]) => {
        const [maps, locs, aliases, stats] = locData;
        LOC.maps = maps.map(shapeMap);
        locs.forEach(d => LOC.locations.set(d.id, shapeLoc(d)));
        aliases.forEach(a => LOC.aliases.set(a.id, { code: a.id, targetCode: a.targetCode, note: a.note || '', createdAt: a.createdAt || null }));
        stats.forEach(s => LOC.stats.set(s.id, s));
        teams.forEach((t, i) => TEAMS.push({ key: t.id, name: t.name, short: t.short || t.name.split(' ')[0], color: t.color || PALETTE[i % PALETTE.length], ops: t.ops || [] }));
        ORG.units = TEAMS.length + ' division' + (TEAMS.length === 1 ? '' : 's');
        sites.forEach(s => SITES.push({ id: s.id, name: s.name, team: s.team, x: s.x, y: s.y }));
        db.devices = devs.map(shapeDevice);
        // Operators only see the devices assigned to them
        if (USER.role === 'Operator') db.devices = db.devices.filter(d => d.assignedTo === USER.name || d.assignedToUid === USER.uid);
        const visible = new Set(db.devices.map(d => d.id));
        db.records = recs.map(shapeRecord).filter(r => visible.has(r.deviceId));
        indexRecords();
        db.syncs = syncs.map(s => ({ deviceId: s.deviceId, ms: s.at, records: s.records || 0, ok: s.ok !== false }));
        db.audit = aud.map(e => Object.assign({}, e, { t: e.t }));
        alertState.forEach(a => { db.alertState[decodeURIComponent(a.id)] = { status: a.status, label: a.label }; });
        db.members = mems.filter(m => m.status !== 'Removed');
        db.invites = invites;
        save(F.set(orgPath('members/' + USER.uid), { lastActiveAt: new Date() }, true));
        loadingScreen(false);
      });
    }).catch(err => {
      console.error(err);
      loadingScreen(true, 'Couldn\u2019t load the dashboard: ' + F.message(err).replace(/</g, '&lt;') + ' <a href="">Try again</a>');
      return new Promise(() => {});
    });
  })();

  window.VG = {
    ready, rng, get NOW() { return new Date(); }, SETTINGS, SETTINGS_DEFAULT, ORG, USER, TEAMS, SITES, ROLES, LABELS,
    get FIRMWARE_CURRENT() { return FIRMWARE.current; },
    devices, byId, addDevices, editDevice, statusOf, nextDeviceId,
    recordsFor, allRecords, setReview, syncHistory, REVIEW, HIGH_ADJ, audit, auditEntries,
    alerts, setAlert, members, saveMembers, prefs, savePrefs, STORAGE_CAPACITY: 2000,
    LOC: {
      get version() { return LOC.version; }, get loadError() { return LOC.loadError; },
      maps: () => LOC.maps.map(m => Object.assign({}, m)), mapById: id => { const m = LOC.maps.find(x => x.id === id); return m ? Object.assign({}, m) : null; },
      list: locList, byCode: c => { const l = LOC.locations.get(c); return l ? Object.assign({}, l) : null; },
      aliases: () => [...LOC.aliases.values()].map(a => Object.assign({}, a)), stats: c => LOC.stats.get(c) || null,
      canEdit: canEditLocations, canAdminMaps, imageURL: m => F.fileURL(m.imagePath),
      saveLocation, moveLocation, unplaceLocation, setLocationActive, deleteBlocker, deleteLocation,
      saveAlias, removeAlias, createMap, replaceMapImage, renameMap, deleteMap, recordsAt
    },
    siteById: id => SITES.find(s => s.id === id),
    teamByKey: k => TEAMS.find(t => t.key === k),
    teamByName: n => TEAMS.find(t => t.name === n)
  };
})();
