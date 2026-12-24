import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD, LANDMARKS, makeRng, biomeAt, isWater, routeTo, collides, scatter } from '../game/src/world.js';

test('world is large and landmarks are inside it', () => {
  assert.ok(WORLD.w >= 3000 && WORLD.h >= 2200);
  for (const l of LANDMARKS) {
    assert.ok(l.x > 0 && l.x < WORLD.w, l.name);
    assert.ok(l.y > 0 && l.y < WORLD.h, l.name);
  }
  assert.ok(LANDMARKS.length >= 8);
});

test('seeded rng is deterministic', () => {
  const a = makeRng(42), b = makeRng(42);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
});

test('biomes cover coast, forest, peak and desert', () => {
  const seen = new Set();
  for (let x = 100; x < WORLD.w; x += 160)
    for (let y = 100; y < WORLD.h; y += 160) seen.add(biomeAt(x, y));
  for (const b of ['meadow', 'forest', 'peak', 'desert', 'shore']) assert.ok(seen.has(b), b);
});

test('lake and sea are water, town square is land', () => {
  assert.equal(isWater(1780, 1450), true);   // Mirror Lake, west of the shrine island
  assert.equal(isWater(2050, 1450), false);  // Tide Shrine island itself
  assert.equal(isWater(120, 1200), true);    // western sea
  assert.equal(isWater(760, 1180), false);   // Port Sable square
});

test('route has intermediate waypoints and ends at target', () => {
  const pts = routeTo({ x: 760, y: 1180 }, { x: 2620, y: 420 });
  assert.ok(pts.length >= 3);
  assert.deepEqual(pts[pts.length - 1], { x: 2620, y: 420 });
});

test('route market to lighthouse goes via the port, not the peak', () => {
  const pts = routeTo({ x: 1330, y: 980 }, { x: 430, y: 640 });
  assert.ok(pts.every((p) => p.x < 1600), JSON.stringify(pts));
  assert.ok(pts.some((p) => Math.hypot(p.x - 760, p.y - 1180) < 60));
});

test('collision circles block and clear space passes', () => {
  const solids = [{ x: 100, y: 100, r: 30 }];
  assert.equal(collides(110, 100, 12, solids), true);
  assert.equal(collides(200, 100, 12, solids), false);
});

test('scatter is deterministic and respects count', () => {
  const a = scatter(7, 50, () => true), b = scatter(7, 50, () => true);
  assert.equal(a.length, 50);
  assert.deepEqual(a, b);
});
