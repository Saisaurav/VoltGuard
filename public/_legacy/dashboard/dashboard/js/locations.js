/* VoltGuard location model helpers -> window.VGLoc (browser) / module.exports (Node tests).
   Pure functions only: no Firebase, no DOM. Used by the fleet dashboard map editor (Part 3)
   and, later, device assignment, analytics and reports.
   Schema (FIREBASE_SCHEMEA.md §4.2):
     orgs/{org}/locations/{code}       code, name, type, parentCode|null, mapId|null, x, y (0..1|null),
                                       active, createdAt, updatedAt
     orgs/{org}/locationAliases/{code} targetCode, note, createdAt, createdBy
   The code is the document ID, upper-case and immutable. Renaming changes only `name`. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.VGLoc = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Must match LOC_CODE_RE in device-api/src/validation/schemas.ts
  const CODE_RE = /^[A-Z0-9][A-Z0-9._-]{0,31}$/;
  const NAME_MAX = 64;
  const TYPES = [
    { key: 'division', label: 'Division', prefix: 'DIV', color: '#9a8cf0' },
    { key: 'line', label: 'Line', prefix: 'LINE', color: '#6fa3b8' },
    { key: 'pole', label: 'Pole', prefix: 'P', color: '#d6a65e' },
    { key: 'machine', label: 'Machine', prefix: 'M', color: '#c98bb9' },
    { key: 'fence', label: 'Fence', prefix: 'F', color: '#e0674a' },
    { key: 'location', label: 'Location', prefix: 'LOC', color: '#7fae45' },
    { key: 'other', label: 'Other', prefix: 'X', color: '#a9a48f' }
  ];
  const TYPE = Object.fromEntries(TYPES.map(t => [t.key, t]));
  const IMAGE_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
  const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

  const normCode = s => String(s == null ? '' : s).trim().toUpperCase();
  const isCode = s => CODE_RE.test(normCode(s));
  const typeLabel = k => (TYPE[k] || TYPE.other).label;
  const isFrac = v => typeof v === 'number' && isFinite(v) && v >= 0 && v <= 1;
  const clamp01 = v => Math.min(1, Math.max(0, v));
  const round4 = v => Math.round(v * 10000) / 10000; // ~0.01% of the image: plenty, keeps docs small

  /** Map<code, loc> from an array (or returns the Map unchanged). */
  function toMap(locs) {
    if (locs instanceof Map) return locs;
    const m = new Map();
    (locs || []).forEach(l => { if (l && l.code) m.set(l.code, l); });
    return m;
  }

  /** Ancestor codes of `code`, nearest first. Stops on missing parents and on (corrupt) cycles. */
  function ancestors(code, locs) {
    const m = toMap(locs), out = [], seen = new Set([code]);
    let p = m.get(code) && m.get(code).parentCode;
    while (p && m.has(p) && !seen.has(p)) { out.push(p); seen.add(p); p = m.get(p).parentCode; }
    return out;
  }

  /** True when giving `code` the parent `parentCode` would create a loop. */
  function wouldCycle(code, parentCode, locs) {
    if (!parentCode) return false;
    if (parentCode === code) return true;
    return ancestors(parentCode, locs).includes(code);
  }

  /** children: Map<parentCode|'' , code[]> sorted by code. */
  function childIndex(locs) {
    const m = toMap(locs), idx = new Map();
    for (const l of m.values()) {
      const p = l.parentCode && m.has(l.parentCode) ? l.parentCode : '';
      if (!idx.has(p)) idx.set(p, []);
      idx.get(p).push(l.code);
    }
    for (const arr of idx.values()) arr.sort(compareCodes);
    return idx;
  }

  /** Natural sort so P-2 comes before P-10. */
  function compareCodes(a, b) { return String(a).localeCompare(String(b), 'en', { numeric: true }); }

  /** All codes below `code` (not including it). */
  function descendants(code, locs) {
    const idx = childIndex(locs), out = [], seen = new Set([code]);
    const walk = c => (idx.get(c) || []).forEach(k => { if (!seen.has(k)) { seen.add(k); out.push(k); walk(k); } });
    walk(code);
    return out;
  }

  /** Flat, depth-annotated list in tree order: [{ loc, depth }]. Orphans (missing parent) appear at the root. */
  function flatTree(locs) {
    const m = toMap(locs), idx = childIndex(m), out = [], seen = new Set();
    const walk = (c, depth) => { if (seen.has(c)) return; seen.add(c); out.push({ loc: m.get(c), depth }); (idx.get(c) || []).forEach(k => walk(k, depth + 1)); };
    (idx.get('') || []).forEach(c => walk(c, 0));
    for (const c of m.keys()) if (!seen.has(c)) walk(c, 0); // anything left is in a corrupt cycle: still show it
    return out;
  }

  /** "Forest Division › Line A › Pole 001" */
  function pathLabel(code, locs) {
    const m = toMap(locs);
    return ancestors(code, m).reverse().concat([code]).map(c => (m.get(c) || {}).name || c).join(' \u203a ');
  }

  /** Suggests the next free code below a parent (LINE-A-001) or for a type (P-001). */
  function suggestCode(type, parentCode, locs, aliases) {
    const m = toMap(locs), taken = new Set([...m.keys(), ...(aliases ? [...toMap(aliases).keys()] : [])]);
    const base = (parentCode ? normCode(parentCode) : (TYPE[type] || TYPE.other).prefix).slice(0, 26) + '-';
    for (let n = 1; n < 100000; n++) {
      const c = base + String(n).padStart(3, '0');
      if (!taken.has(c) && CODE_RE.test(c)) return c;
    }
    return '';
  }

  /**
   * Validates a location before it is written. Returns {} when valid, otherwise { field: message }.
   * opts: { isNew, locs, aliases }  (aliases: Map/array of { code, targetCode })
   */
  function validateLocation(input, opts) {
    const o = opts || {}, m = toMap(o.locs), al = toMap(o.aliases), err = {};
    const code = normCode(input.code);
    if (!CODE_RE.test(code)) err.code = 'Use 1\u201332 characters: A\u2013Z, 0\u20139, dot, dash or underscore, starting with a letter or digit.';
    else if (o.isNew && m.has(code)) err.code = 'This code is already used by another location.';
    else if (o.isNew && al.has(code)) err.code = 'This code is an alias for ' + al.get(code).targetCode + '. Remove the alias first.';
    else if (!o.isNew && !m.has(code)) err.code = 'This location no longer exists.';
    const name = String(input.name == null ? '' : input.name).trim();
    if (!name) err.name = 'Give the location a name.';
    else if (name.length > NAME_MAX) err.name = 'Keep the name under ' + NAME_MAX + ' characters.';
    if (!TYPE[input.type]) err.type = 'Choose a type.';
    const parent = input.parentCode ? normCode(input.parentCode) : null;
    if (parent) {
      if (!m.has(parent)) err.parentCode = 'The parent location does not exist.';
      else if (parent === code) err.parentCode = 'A location cannot be its own parent.';
      else if (wouldCycle(code, parent, m)) err.parentCode = 'That parent sits inside this location, which would create a loop.';
    }
    const hasX = input.x != null, hasY = input.y != null;
    if (hasX !== hasY || (hasX && (!isFrac(input.x) || !isFrac(input.y)))) err.position = 'Marker position must be inside the map image.';
    if (hasX && !input.mapId) err.position = 'A placed marker needs a map.';
    return err;
  }

  /** Normalised document for Firestore (timestamps added by the caller). */
  function toDoc(input) {
    const placed = input.x != null && input.y != null && input.mapId;
    return {
      code: normCode(input.code),
      name: String(input.name).trim(),
      type: input.type,
      parentCode: input.parentCode ? normCode(input.parentCode) : null,
      mapId: placed ? input.mapId : null,
      x: placed ? round4(clamp01(input.x)) : null,
      y: placed ? round4(clamp01(input.y)) : null,
      active: input.active !== false
    };
  }

  /** Alias = an old or mistyped code that should resolve to a real location. */
  function validateAlias(aliasCode, targetCode, opts) {
    const o = opts || {}, m = toMap(o.locs), al = toMap(o.aliases), err = {};
    const a = normCode(aliasCode), t = normCode(targetCode);
    if (!CODE_RE.test(a)) err.alias = 'Use 1\u201332 characters: A\u2013Z, 0\u20139, dot, dash or underscore.';
    else if (m.has(a)) err.alias = 'This is already a real location code, so it cannot be an alias.';
    else if (al.has(a)) err.alias = 'This alias already points to ' + al.get(a).targetCode + '.';
    if (!m.has(t)) err.target = 'Choose an existing location.';
    else if (a === t) err.target = 'An alias cannot point to itself.';
    return err;
  }

  /** Resolves a code through aliases (one hop, as the device API does). */
  function resolveCode(code, locs, aliases) {
    const c = normCode(code), m = toMap(locs), al = toMap(aliases);
    if (m.has(c)) return { code: c, via: null };
    if (al.has(c) && m.has(al.get(c).targetCode)) return { code: al.get(c).targetCode, via: 'alias' };
    return { code: null, via: null };
  }

  function validateImageFile(file) {
    if (!file) return 'Choose an image file.';
    if (!IMAGE_TYPES[file.type]) return 'Use a PNG, JPEG or WebP image.';
    if (file.size > MAX_IMAGE_BYTES) return 'The image is ' + (file.size / 1048576).toFixed(1) + ' MB. The limit is 10 MB.';
    if (file.size === 0) return 'The image file is empty.';
    return '';
  }

  /** Converts a pointer position to image fractions, given the image's on-screen rect. */
  function toFraction(clientX, clientY, rect) {
    if (!rect || !rect.width || !rect.height) return null;
    const x = (clientX - rect.left) / rect.width, y = (clientY - rect.top) / rect.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return null;
    return { x: round4(x), y: round4(y) };
  }

  return {
    CODE_RE, NAME_MAX, TYPES, TYPE, IMAGE_TYPES, MAX_IMAGE_BYTES,
    normCode, isCode, typeLabel, isFrac, clamp01, round4, compareCodes,
    ancestors, wouldCycle, childIndex, descendants, flatTree, pathLabel, suggestCode,
    validateLocation, toDoc, validateAlias, resolveCode, validateImageFile, toFraction
  };
});
