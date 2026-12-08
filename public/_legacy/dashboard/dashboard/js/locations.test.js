// run: node --test src/legacy/dashboard/dashboard/js/locations.test.js) =====
// node --test locations.test.js   (pure helpers behind the map editor; no browser or Firebase needed)
const test = require('node:test'), assert = require('node:assert/strict');
const L = require('../../../../../public/_legacy/dashboard/dashboard/js/locations.js');
const locs = [
  { code: 'DIV-N', name: 'North Division', type: 'division', parentCode: null },
  { code: 'LINE-A', name: 'Line A', type: 'line', parentCode: 'DIV-N' },
  { code: 'LINE-A-001', name: 'Pole 001', type: 'pole', parentCode: 'LINE-A' },
  { code: 'LINE-A-002', name: 'Pole 002', type: 'pole', parentCode: 'LINE-A' },
  { code: 'LINE-A-010', name: 'Pole 010', type: 'pole', parentCode: 'LINE-A' },
  { code: 'M-001', name: 'Machine 1', type: 'machine', parentCode: null }
];
const aliases = [{ code: 'POLE1', targetCode: 'LINE-A-001' }];
test('codes normalise and validate', () => {
  assert.equal(L.normCode(' line-a '), 'LINE-A');
  assert.ok(L.isCode('P.01_A-2')); assert.ok(!L.isCode('-X')); assert.ok(!L.isCode('A'.repeat(33))); assert.ok(!L.isCode('A B'));
});
test('hierarchy helpers', () => {
  assert.deepEqual(L.ancestors('LINE-A-001', locs), ['LINE-A', 'DIV-N']);
  assert.deepEqual(L.descendants('DIV-N', locs).sort(), ['LINE-A', 'LINE-A-001', 'LINE-A-002', 'LINE-A-010']);
  assert.equal(L.pathLabel('LINE-A-002', locs), 'North Division \u203a Line A \u203a Pole 002');
  const order = L.flatTree(locs).map(x => x.loc.code + ':' + x.depth);
  assert.deepEqual(order, ['DIV-N:0', 'LINE-A:1', 'LINE-A-001:2', 'LINE-A-002:2', 'LINE-A-010:2', 'M-001:0']);
  assert.ok(L.wouldCycle('DIV-N', 'LINE-A-001', locs)); assert.ok(!L.wouldCycle('M-001', 'LINE-A', locs));
});
test('corrupt cycles and orphans still render', () => {
  const bad = [{ code: 'A', parentCode: 'B' }, { code: 'B', parentCode: 'A' }, { code: 'C', parentCode: 'MISSING' }];
  assert.equal(L.flatTree(bad).length, 3);
  assert.deepEqual(L.ancestors('A', bad), ['B']);
});
test('code suggestions skip used codes and aliases', () => {
  assert.equal(L.suggestCode('pole', 'LINE-A', locs, aliases), 'LINE-A-003');
  assert.equal(L.suggestCode('machine', null, locs), 'M-002');
  assert.equal(L.suggestCode('pole', null, [], [{ code: 'P-001', targetCode: 'X' }]), 'P-002');
});
test('validateLocation', () => {
  const o = { isNew: true, locs, aliases };
  assert.deepEqual(L.validateLocation({ code: 'LINE-A-003', name: 'Pole 3', type: 'pole', parentCode: 'LINE-A', mapId: 'm', x: 0.2, y: 0.9 }, o), {});
  assert.ok(L.validateLocation({ code: 'LINE-A', name: 'x', type: 'pole' }, o).code);            // duplicate
  assert.ok(L.validateLocation({ code: 'POLE1', name: 'x', type: 'pole' }, o).code);             // alias taken
  assert.ok(L.validateLocation({ code: 'X1', name: '', type: 'pole' }, o).name);
  assert.ok(L.validateLocation({ code: 'X1', name: 'x', type: 'tower' }, o).type);
  assert.ok(L.validateLocation({ code: 'X1', name: 'x', type: 'pole', parentCode: 'NOPE' }, o).parentCode);
  assert.ok(L.validateLocation({ code: 'X1', name: 'x', type: 'pole', mapId: 'm', x: 1.5, y: 0 }, o).position);
  assert.ok(L.validateLocation({ code: 'X1', name: 'x', type: 'pole', x: 0.5, y: 0.5 }, o).position); // no map
  assert.ok(L.validateLocation({ code: 'DIV-N', name: 'x', type: 'division', parentCode: 'LINE-A-001' }, { isNew: false, locs }).parentCode); // cycle
});
test('toDoc strips half positions and rounds', () => {
  assert.deepEqual(L.toDoc({ code: 'p-1', name: ' P ', type: 'pole', parentCode: '', mapId: 'm', x: 0.123456, y: 0.5 }),
    { code: 'P-1', name: 'P', type: 'pole', parentCode: null, mapId: 'm', x: 0.1235, y: 0.5, active: true });
  assert.equal(L.toDoc({ code: 'P', name: 'P', type: 'pole', x: 0.5, y: 0.5 }).x, null);
});
test('aliases', () => {
  assert.deepEqual(L.validateAlias('pole-1a', 'LINE-A-001', { locs, aliases }), {});
  assert.ok(L.validateAlias('LINE-A', 'LINE-A-001', { locs, aliases }).alias);
  assert.ok(L.validateAlias('POLE1', 'LINE-A-002', { locs, aliases }).alias);
  assert.ok(L.validateAlias('OLD', 'NOPE', { locs, aliases }).target);
  assert.deepEqual(L.resolveCode('pole1', locs, aliases), { code: 'LINE-A-001', via: 'alias' });
  assert.deepEqual(L.resolveCode('ZZZ', locs, aliases), { code: null, via: null });
});
test('image files and pointer fractions', () => {
  assert.equal(L.validateImageFile({ type: 'image/png', size: 1000 }), '');
  assert.match(L.validateImageFile({ type: 'image/svg+xml', size: 10 }), /PNG/);
  assert.match(L.validateImageFile({ type: 'image/jpeg', size: 11 * 1048576 }), /10 MB/);
  const r = { left: 100, top: 50, width: 400, height: 200 };
  assert.deepEqual(L.toFraction(300, 150, r), { x: 0.5, y: 0.5 });
  assert.equal(L.toFraction(50, 150, r), null);
});