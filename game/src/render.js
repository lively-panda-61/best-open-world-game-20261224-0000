// Emberfall Reach renderer: pre-rendered painted terrain, y-sorted
// scenery with soft shadows, day cycle tint, HUD, minimap and world map.
import { WORLD, LANDMARKS, JUNCTIONS, biomeAt, isWater, makeRng, scatter, routeTo, clamp } from './world.js';
import { currentQuest, QUESTS } from './quests.js';

const BIOME_FILL = {
  meadow: ['#7db35c', '#74a854', '#86bc66'], forest: ['#4e7d46', '#477440', '#56884e'],
  shore: ['#e3cf9a', '#dbc48e', '#ecd8a8'], desert: ['#e8c37c', '#e0b96e', '#f0cd8c'],
  peak: ['#9aa3ad', '#8d97a1', '#aab3bc'], water: ['#3d7ea6', '#357394', '#478cb4'],
};

export function buildScenery() {
  const rng = makeRng(20261224);
  const clear = (x, y, d = 130) => !isWater(x, y) &&
    LANDMARKS.every((l) => Math.hypot(l.x - x, l.y - y) > d) &&
    JUNCTIONS.every((j) => Math.hypot(j.x - x, j.y - y) > 70);
  const trees = scatter(11, 420, (x, y) => clear(x, y, 90) &&
    (biomeAt(x, y) === 'forest' || (biomeAt(x, y) === 'meadow' && rng() < 0.5)));
  const pines = scatter(23, 160, (x, y) => clear(x, y, 90) &&
    (biomeAt(x, y) === 'peak' || biomeAt(x, y) === 'forest'));
  const rocks = scatter(37, 130, (x, y) => !isWater(x, y) && biomeAt(x, y) !== 'shore');
  const flowers = scatter(41, 500, (x, y) => biomeAt(x, y) === 'meadow' || biomeAt(x, y) === 'forest');
  const houses = [];
  const town = (cx, cy, n, spread) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rng() * 0.5, r = spread * (0.55 + rng() * 0.6);
      houses.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.72,
        w: 74 + rng() * 30, hue: Math.floor(rng() * 4), v: rng() });
    }
  };
  town(760, 1180, 11, 250); town(1330, 980, 7, 190); town(1180, 1620, 4, 150);
  const stalls = Array.from({ length: 6 }, (_, i) => ({
    x: 1240 + (i % 3) * 95, y: 900 + Math.floor(i / 3) * 130, hue: i }));
  const lamps = JUNCTIONS.map((j) => ({ x: j.x + 34, y: j.y - 20 }));
  const solids = [
    ...houses.map((h) => ({ x: h.x, y: h.y + 16, r: h.w * 0.42 })),
    ...trees.map((t) => ({ x: t.x, y: t.y, r: 13 })),
    ...pines.map((t) => ({ x: t.x, y: t.y, r: 11 })),
    { x: 430, y: 640, r: 44 }, { x: 1180, y: 1620, r: 40 },
    { x: 2250, y: 760, r: 80 }, { x: 2050, y: 1450, r: 46 },
    { x: 2620, y: 420, r: 40 },
  ];
  return { trees, pines, rocks, flowers, houses, stalls, lamps, solids };
}

let terrain = null;
function paintTerrain() {
  terrain = document.createElement('canvas');
  terrain.width = WORLD.w; terrain.height = WORLD.h;
  const c = terrain.getContext('2d');
  const rng = makeRng(99);
  const tile = 50;
  for (let y = 0; y < WORLD.h; y += tile) for (let x = 0; x < WORLD.w; x += tile) {
    const b = biomeAt(x + tile / 2, y + tile / 2);
    c.fillStyle = BIOME_FILL[b][Math.floor(rng() * 3)];
    c.fillRect(x, y, tile + 1, tile + 1);
  }
  // soft biome blending blobs
  for (let i = 0; i < 900; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h, b = biomeAt(x, y);
    c.fillStyle = BIOME_FILL[b][Math.floor(rng() * 3)] + '55';
    c.beginPath(); c.ellipse(x, y, 40 + rng() * 90, 26 + rng() * 55, rng() * 3, 0, 7); c.fill();
  }
  // water depth + foam rim
  for (let i = 0; i < 2600; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    if (!isWater(x, y)) continue;
    const edge = !isWater(x + 26, y) || !isWater(x - 26, y) || !isWater(x, y + 26) || !isWater(x, y - 26);
    c.fillStyle = edge ? 'rgba(240,250,255,0.5)' : 'rgba(255,255,255,0.13)';
    c.beginPath(); c.ellipse(x, y, edge ? 22 : 15, 4, 0, 0, 7); c.fill();
  }
  // roads: main chain + branches, sandy with darker edge
  const road = (pts, wdt) => {
    for (const [style, w] of [['#b08d57', wdt + 10], ['#d9bd8a', wdt]]) {
      c.strokeStyle = style; c.lineWidth = w; c.lineJoin = 'round'; c.lineCap = 'round';
      c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();
    }
  };
  road(JUNCTIONS.slice(0, 8), 34);
  road([JUNCTIONS[0], JUNCTIONS[8], JUNCTIONS[9]], 28);
  road([JUNCTIONS[1], JUNCTIONS[10], { x: 1500, y: 1900 }, { x: 2050, y: 1900 }, { x: 2550, y: 1850 }], 28);
  road([JUNCTIONS[2], JUNCTIONS[11], JUNCTIONS[13]], 26);
  road([JUNCTIONS[5], JUNCTIONS[14], { x: 2550, y: 1850 }], 26);
  // plazas and fields
  const disc = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, r, r * 0.74, 0, 0, 7); c.fill(); };
  disc(760, 1180, 150, '#cbb083'); disc(1330, 980, 130, '#cbb083'); disc(2050, 1450, 118, '#e3cf9a');
  for (let i = 0; i < 7; i++) {
    c.save(); c.translate(950 + (i % 3) * 190, 1420 + Math.floor(i / 3) * 180); c.rotate(0.2 * i);
    c.fillStyle = ['#c9a94e', '#8fae4e', '#b98a44'][i % 3]; c.fillRect(-80, -46, 160, 92);
    c.strokeStyle = 'rgba(90,70,30,0.35)';
    for (let k = -70; k < 80; k += 14) { c.beginPath(); c.moveTo(k, -46); c.lineTo(k, 46); c.stroke(); }
    c.restore();
  }
  // peak massif shading + snow
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2, r = 120 + rng() * 380;
    const x = 2620 + Math.cos(a) * r, y = 420 + Math.sin(a) * r * 0.8, s = 60 + rng() * 110;
    c.fillStyle = i % 2 ? '#7e8894' : '#939ea9';
    c.beginPath(); c.moveTo(x - s, y + s * 0.6); c.lineTo(x, y - s); c.lineTo(x + s, y + s * 0.6); c.closePath(); c.fill();
    c.fillStyle = '#f4f8fb';
    c.beginPath(); c.moveTo(x - s * 0.32, y - s * 0.48); c.lineTo(x, y - s); c.lineTo(x + s * 0.32, y - s * 0.48);
    c.lineTo(x + s * 0.12, y - s * 0.36); c.lineTo(x, y - s * 0.46); c.lineTo(x - s * 0.14, y - s * 0.34);
    c.closePath(); c.fill();
  }
  // dune arcs
  c.strokeStyle = 'rgba(180,135,60,0.45)'; c.lineWidth = 5;
  for (let i = 0; i < 40; i++) {
    const x = 2250 + rng() * 1000, y = 1550 + rng() * 800;
    if (biomeAt(x, y) !== 'desert') continue;
    c.beginPath(); c.arc(x, y, 40 + rng() * 70, Math.PI * 1.05, Math.PI * 1.75); c.stroke();
  }
  // speckle detail
  for (let i = 0; i < 7000; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    c.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.07)';
    c.fillRect(x, y, 3, 3);
  }
  return terrain;
}

const shadow = (c, x, y, rx, ry = rx * 0.32) => {
  c.fillStyle = 'rgba(30,40,25,0.28)';
  c.beginPath(); c.ellipse(x + rx * 0.25, y, rx, ry, 0, 0, 7); c.fill();
};

function drawTree(c, t, pine, time) {
  const s = 0.8 + t.v * 0.55, sway = Math.sin(time * 1.1 + t.x * 0.01) * 2;
  shadow(c, t.x, t.y + 4, 26 * s);
  c.fillStyle = '#6b4a2f'; c.fillRect(t.x - 4 * s, t.y - 16 * s, 8 * s, 20 * s);
  if (pine) {
    for (let i = 0; i < 3; i++) {
      const w = (44 - i * 11) * s, y = t.y - (18 + i * 24) * s;
      c.fillStyle = ['#2f5d3a', '#386b43', '#417a4c'][i];
      c.beginPath(); c.moveTo(t.x - w / 2 + sway * i * 0.4, y); c.lineTo(t.x + sway * i * 0.4, y - 34 * s);
      c.lineTo(t.x + w / 2 + sway * i * 0.4, y); c.closePath(); c.fill();
    }
  } else {
    const greens = ['#3e7a3c', '#4c8a44', '#5da050', '#6fb45c'];
    [[0, -46, 30], [-22, -32, 22], [22, -32, 22], [0, -62, 22]].forEach(([dx, dy, r], i) => {
      c.fillStyle = greens[i];
      c.beginPath(); c.arc(t.x + dx * s + sway, t.y + dy * s, r * s, 0, 7); c.fill();
    });
    c.fillStyle = 'rgba(255,240,180,0.35)';
    c.beginPath(); c.arc(t.x - 10 * s + sway, t.y - 56 * s, 11 * s, 0, 7); c.fill();
  }
}

const ROOFS = ['#b6543e', '#8a5a8e', '#3e7a8a', '#c9862f'];
function drawHouse(c, h) {
  const w = h.w, d = w * 0.62;
  shadow(c, h.x, h.y + d * 0.55, w * 0.62);
  c.fillStyle = '#f0e2c4'; c.fillRect(h.x - w / 2, h.y - d * 0.2, w, d * 0.75);
  c.fillStyle = '#e2d0aa'; c.fillRect(h.x - w / 2, h.y + d * 0.32, w, d * 0.23);
  c.fillStyle = ROOFS[h.hue];
  c.beginPath();
  c.moveTo(h.x - w * 0.62, h.y - d * 0.18); c.lineTo(h.x, h.y - d * 1.05);
  c.lineTo(h.x + w * 0.62, h.y - d * 0.18); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.22)';
  c.beginPath(); c.moveTo(h.x - w * 0.62, h.y - d * 0.18); c.lineTo(h.x, h.y - d * 1.05);
  c.lineTo(h.x, h.y - d * 0.18); c.closePath(); c.fill();
  c.fillStyle = '#7a4a28'; c.fillRect(h.x - 9, h.y + d * 0.08, 18, d * 0.47);
  c.fillStyle = '#ffe9a8';
  c.fillRect(h.x - w * 0.36, h.y + d * 0.05, 14, 14); c.fillRect(h.x + w * 0.36 - 14, h.y + d * 0.05, 14, 14);
  c.strokeStyle = '#7a4a28'; c.lineWidth = 2;
  c.strokeRect(h.x - w * 0.36, h.y + d * 0.05, 14, 14); c.strokeRect(h.x + w * 0.36 - 14, h.y + d * 0.05, 14, 14);
}

function drawLandmark(c, l, time, state) {
  const { x, y } = l;
  if (l.kind === 'lighthouse') {
    shadow(c, x, y + 8, 52);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = i % 2 ? '#c94f42' : '#f6efe0';
      const w = 58 - i * 5;
      c.fillRect(x - w / 2, y - 34 - i * 34, w, 34);
    }
    c.fillStyle = '#33404f'; c.fillRect(x - 24, y - 216, 48, 16);
    const lit = state.flags.lighthouse;
    c.fillStyle = lit ? '#ffe98a' : '#9fb6c4';
    c.beginPath(); c.arc(x, y - 228, 17, 0, 7); c.fill();
    c.fillStyle = '#33404f';
    c.beginPath(); c.moveTo(x - 28, y - 240); c.lineTo(x, y - 272); c.lineTo(x + 28, y - 240); c.closePath(); c.fill();
    if (lit) {
      const a = time * 0.5;
      const grad = c.createRadialGradient(x, y - 228, 10, x, y - 228, 340);
      grad.addColorStop(0, 'rgba(255,240,160,0.5)'); grad.addColorStop(1, 'rgba(255,240,160,0)');
      c.fillStyle = grad;
      c.beginPath(); c.moveTo(x, y - 228);
      c.arc(x, y - 228, 340, a - 0.16, a + 0.16); c.closePath(); c.fill();
    }
  } else if (l.kind === 'windmill') {
    shadow(c, x, y + 8, 56);
    c.fillStyle = '#e8dcc0';
    c.beginPath(); c.moveTo(x - 38, y + 6); c.lineTo(x - 22, y - 130); c.lineTo(x + 22, y - 130);
    c.lineTo(x + 38, y + 6); c.closePath(); c.fill();
    c.fillStyle = '#8a5a34';
    c.beginPath(); c.moveTo(x - 30, y - 128); c.lineTo(x, y - 168); c.lineTo(x + 30, y - 128); c.closePath(); c.fill();
    c.save(); c.translate(x, y - 138); c.rotate(time * 0.45);
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      c.fillStyle = '#f4ecd8'; c.fillRect(6, -11, 92, 22);
      c.strokeStyle = '#8a5a34'; c.strokeRect(6, -11, 92, 22);
    }
    c.restore();
    c.fillStyle = '#5a3a20'; c.beginPath(); c.arc(x, y - 138, 9, 0, 7); c.fill();
  } else if (l.kind === 'keep') {
    shadow(c, x, y + 20, 110);
    c.fillStyle = '#8d939e'; c.fillRect(x - 95, y - 90, 190, 115);
    c.fillStyle = '#7a8089'; c.fillRect(x - 95, y + 2, 190, 23);
    for (const dx of [-95, 55]) {
      c.fillStyle = '#99a0aa'; c.fillRect(x + dx, y - 175, 40, 200);
      c.fillStyle = '#5a4a7a';
      c.beginPath(); c.moveTo(x + dx - 8, y - 172); c.lineTo(x + dx + 20, y - 228);
      c.lineTo(x + dx + 48, y - 172); c.closePath(); c.fill();
      c.fillStyle = '#ffe9a8'; c.fillRect(x + dx + 13, y - 140, 14, 20);
    }
    c.fillStyle = '#4a3626';
    c.beginPath(); c.arc(x, y + 25, 30, Math.PI, 0); c.fill(); c.fillRect(x - 30, y + 25, 60, 2);
    c.fillStyle = '#c94f42'; c.fillRect(x - 3, y - 150, 6, 62);
    c.beginPath(); c.moveTo(x + 3, y - 150); c.lineTo(x + 46, y - 138 + Math.sin(time * 3) * 3);
    c.lineTo(x + 3, y - 126); c.closePath(); c.fill();
  } else if (l.kind === 'shrine') {
    shadow(c, x, y + 14, 66);
    c.fillStyle = '#d8cdb4';
    for (const dx of [-52, 40]) c.fillRect(x + dx, y - 92, 13, 104);
    c.fillStyle = '#b6543e'; c.fillRect(x - 72, y - 112, 144, 20);
    c.beginPath(); c.moveTo(x - 84, y - 112); c.lineTo(x, y - 148); c.lineTo(x + 84, y - 112); c.closePath(); c.fill();
    const fl = 1 + Math.sin(time * 6) * 0.15;
    const grad = c.createRadialGradient(x, y - 30, 4, x, y - 30, 70 * fl);
    grad.addColorStop(0, 'rgba(255,190,80,0.95)'); grad.addColorStop(1, 'rgba(255,120,40,0)');
    c.fillStyle = grad; c.beginPath(); c.arc(x, y - 30, 70 * fl, 0, 7); c.fill();
    c.fillStyle = '#ffdf8a';
    c.beginPath(); c.ellipse(x, y - 34, 11, 20 * fl, 0, 0, 7); c.fill();
  } else if (l.kind === 'peak') {
    shadow(c, x, y + 10, 46);
    c.fillStyle = '#6e7680';
    c.beginPath(); c.moveTo(x - 42, y + 12); c.lineTo(x, y - 88); c.lineTo(x + 42, y + 12); c.closePath(); c.fill();
    c.fillStyle = '#f4f8fb';
    c.beginPath(); c.moveTo(x - 17, y - 52); c.lineTo(x, y - 88); c.lineTo(x + 17, y - 52);
    c.lineTo(x, y - 42); c.closePath(); c.fill();
    const lit = state.flags.summit;
    c.fillStyle = lit ? '#ffb84e' : '#8a93a0';
    c.beginPath(); c.arc(x, y - 104, lit ? 15 + Math.sin(time * 5) * 3 : 10, 0, 7); c.fill();
    if (lit) {
      const grad = c.createRadialGradient(x, y - 104, 6, x, y - 104, 190);
      grad.addColorStop(0, 'rgba(255,180,80,0.65)'); grad.addColorStop(1, 'rgba(255,180,80,0)');
      c.fillStyle = grad; c.beginPath(); c.arc(x, y - 104, 190, 0, 7); c.fill();
    }
  }
}

function drawPerson(c, p, time, opts = {}) {
  const bob = p.moving ? Math.abs(Math.sin(time * 9 + (p.phase || 0))) * 4 : Math.sin(time * 2 + (p.phase || 0)) * 1.2;
  const dir = p.dir ?? 1;
  shadow(c, p.x, p.y + 4, 17);
  // legs
  c.strokeStyle = opts.legs || '#4a4238'; c.lineWidth = 6; c.lineCap = 'round';
  const swing = p.moving ? Math.sin(time * 9 + (p.phase || 0)) * 9 : 0;
  c.beginPath(); c.moveTo(p.x - 4, p.y - 14 - bob); c.lineTo(p.x - 4 + swing, p.y + 2); c.stroke();
  c.beginPath(); c.moveTo(p.x + 4, p.y - 14 - bob); c.lineTo(p.x + 4 - swing, p.y + 2); c.stroke();
  // cloak / tunic
  c.fillStyle = opts.cloak || '#c65a35';
  c.beginPath();
  c.moveTo(p.x - 13, p.y - 8 - bob); c.quadraticCurveTo(p.x - 15, p.y - 38 - bob, p.x, p.y - 42 - bob);
  c.quadraticCurveTo(p.x + 15, p.y - 38 - bob, p.x + 13, p.y - 8 - bob);
  c.quadraticCurveTo(p.x, p.y - 2 - bob, p.x - 13, p.y - 8 - bob); c.fill();
  c.fillStyle = opts.trim || '#ffd98a'; c.fillRect(p.x - 12, p.y - 22 - bob, 24, 4);
  // arms
  c.strokeStyle = opts.cloak || '#c65a35'; c.lineWidth = 6;
  c.beginPath(); c.moveTo(p.x - 11, p.y - 34 - bob); c.lineTo(p.x - 17, p.y - 16 - bob - swing * 0.5); c.stroke();
  c.beginPath(); c.moveTo(p.x + 11, p.y - 34 - bob); c.lineTo(p.x + 17, p.y - 16 - bob + swing * 0.5); c.stroke();
  // head + hood/hat
  c.fillStyle = opts.skin || '#f2c79b';
  c.beginPath(); c.arc(p.x, p.y - 50 - bob, 11, 0, 7); c.fill();
  c.fillStyle = opts.hat || '#7a4a28';
  c.beginPath(); c.arc(p.x, p.y - 54 - bob, 12, Math.PI * 0.95, Math.PI * 2.05); c.fill();
  c.fillRect(p.x - 14, p.y - 56 - bob, 28, 4);
  if (opts.scarf) { c.fillStyle = opts.scarf; c.fillRect(p.x - 9, p.y - 42 - bob, 18, 6); }
  if (opts.name) {
    c.font = '600 13px system-ui, sans-serif'; c.textAlign = 'center';
    c.fillStyle = 'rgba(20,26,20,0.55)';
    const w = c.measureText(opts.name).width + 14;
    c.beginPath(); c.roundRect(p.x - w / 2, p.y - 88 - bob, w, 19, 9); c.fill();
    c.fillStyle = '#fff6e0'; c.fillText(opts.name, p.x, p.y - 74 - bob);
  }
  if (opts.bang) {
    const yy = p.y - 100 - bob + Math.sin(time * 4) * 3;
    c.fillStyle = '#ffb84e'; c.beginPath(); c.arc(p.x, yy, 11, 0, 7); c.fill();
    c.fillStyle = '#5a3410'; c.font = 'bold 15px system-ui'; c.textAlign = 'center';
    c.fillText('!', p.x, yy + 5);
  }
  return dir;
}

function drawCart(c, v, time) {
  c.save(); c.translate(v.x, v.y); c.rotate(v.angle);
  shadow(c, 0, 16, 46, 16);
  c.fillStyle = '#8a5a34'; c.beginPath(); c.roundRect(-42, -24, 84, 48, 10); c.fill();
  c.fillStyle = '#a06a3c'; c.beginPath(); c.roundRect(-38, -20, 76, 40, 8); c.fill();
  // ember crates
  for (const [dx, dy] of [[-22, -10], [2, -12], [-10, 8], [16, 6]]) {
    c.fillStyle = '#c98d4e'; c.fillRect(dx - 11, dy - 10, 22, 20);
    c.strokeStyle = '#8a5a28'; c.strokeRect(dx - 11, dy - 10, 22, 20);
    c.fillStyle = '#ffb84e'; c.beginPath(); c.arc(dx, dy, 4 + Math.sin(time * 5 + dx) * 1.2, 0, 7); c.fill();
  }
  c.fillStyle = '#5a3a20';
  for (const [dx, dy] of [[-28, -27], [28, -27], [-28, 27], [28, 27]]) {
    c.beginPath(); c.arc(dx, dy, 11, 0, 7); c.fill();
    c.fillStyle = '#d9bd8a'; c.beginPath(); c.arc(dx, dy, 4, 0, 7); c.fill(); c.fillStyle = '#5a3a20';
  }
  c.restore();
}

function drawBoat(c, v, time) {
  c.save(); c.translate(v.x, v.y); c.rotate(v.angle);
  c.fillStyle = 'rgba(240,250,255,0.35)';
  c.beginPath(); c.ellipse(-8, 0, 62, 24, 0, 0, 7); c.fill();
  c.fillStyle = '#7a4a28';
  c.beginPath(); c.moveTo(-52, -17); c.quadraticCurveTo(30, -24, 62, 0);
  c.quadraticCurveTo(30, 24, -52, 17); c.quadraticCurveTo(-62, 0, -52, -17); c.fill();
  c.fillStyle = '#a06a3c';
  c.beginPath(); c.moveTo(-44, -12); c.quadraticCurveTo(26, -17, 50, 0);
  c.quadraticCurveTo(26, 17, -44, 12); c.closePath(); c.fill();
  c.strokeStyle = '#5a3a20'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(2, 0); c.lineTo(2, -64); c.stroke();
  const billow = Math.sin(time * 2.2) * 6;
  c.fillStyle = '#f6efe0';
  c.beginPath(); c.moveTo(4, -62); c.quadraticCurveTo(38 + billow, -38, 4, -8); c.closePath(); c.fill();
  c.fillStyle = '#c65a35';
  c.beginPath(); c.moveTo(2, -64); c.lineTo(26, -58); c.lineTo(2, -52); c.closePath(); c.fill();
  c.restore();
}

export function drawWorld(c, view, state) {
  if (!terrain) paintTerrain();
  const { cam, w, h, time } = view;
  c.fillStyle = '#2e5d7d'; c.fillRect(0, 0, w, h);
  c.save();
  c.translate(-cam.x, -cam.y);
  c.drawImage(terrain, 0, 0);
  // animated water sparkle in view
  c.fillStyle = 'rgba(255,255,255,0.25)';
  for (let i = 0; i < 46; i++) {
    const x = cam.x + ((i * 173 + time * 26) % (w + 80)) - 40;
    const y = cam.y + ((i * 291) % h);
    if (isWater(x, y)) c.fillRect(x, y, 16 + (i % 4) * 6, 2.5);
  }
  // route to objective
  const q = currentQuest(state.quests);
  if (q && !state.bigMap) {
    const pts = [{ x: state.player.x, y: state.player.y }, ...questRoute(state, q)];
    c.strokeStyle = 'rgba(255,216,120,0.95)'; c.lineWidth = 5; c.setLineDash([2, 17]);
    c.lineCap = 'round';
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();
    c.setLineDash([]);
    const pulse = 26 + Math.sin(time * 4) * 6;
    c.strokeStyle = '#ffd878'; c.lineWidth = 4;
    c.beginPath(); c.arc(q.x, q.y, pulse, 0, 7); c.stroke();
    c.fillStyle = '#ffd878';
    c.beginPath(); c.moveTo(q.x, q.y - 64 + Math.sin(time * 4) * 5);
    c.lineTo(q.x - 13, q.y - 88 + Math.sin(time * 4) * 5);
    c.lineTo(q.x + 13, q.y - 88 + Math.sin(time * 4) * 5); c.closePath(); c.fill();
  }
  // flowers + rocks (flat layer)
  for (const f of state.scenery.flowers) {
    if (f.x < cam.x - 30 || f.x > cam.x + w + 30 || f.y < cam.y - 30 || f.y > cam.y + h + 30) continue;
    c.fillStyle = ['#ffd1e8', '#fff3a8', '#ffffff'][Math.floor(f.v * 3)];
    c.beginPath(); c.arc(f.x, f.y, 3.4, 0, 7); c.fill();
  }
  // y-sorted tall layer
  const items = [];
  const inView = (x, y, m = 190) => x > cam.x - m && x < cam.x + w + m && y > cam.y - m && y < cam.y + h + m;
  for (const t of state.scenery.trees) if (inView(t.x, t.y)) items.push({ y: t.y, fn: () => drawTree(c, t, false, time) });
  for (const t of state.scenery.pines) if (inView(t.x, t.y)) items.push({ y: t.y, fn: () => drawTree(c, t, true, time) });
  for (const r of state.scenery.rocks) if (inView(r.x, r.y)) items.push({ y: r.y, fn: () => {
    shadow(c, r.x, r.y + 3, 17 + r.v * 12);
    c.fillStyle = '#8d939e';
    c.beginPath(); c.moveTo(r.x - 18 - r.v * 12, r.y + 6); c.lineTo(r.x - 6, r.y - 16 - r.v * 14);
    c.lineTo(r.x + 14 + r.v * 10, r.y - 8); c.lineTo(r.x + 18 + r.v * 12, r.y + 6); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.3)';
    c.beginPath(); c.moveTo(r.x - 6, r.y - 16 - r.v * 14); c.lineTo(r.x + 14 + r.v * 10, r.y - 8);
    c.lineTo(r.x, r.y - 2); c.closePath(); c.fill();
  } });
  for (const hs of state.scenery.houses) if (inView(hs.x, hs.y)) items.push({ y: hs.y + 24, fn: () => drawHouse(c, hs) });
  for (const s of state.scenery.stalls) if (inView(s.x, s.y)) items.push({ y: s.y + 18, fn: () => {
    shadow(c, s.x, s.y + 16, 44);
    c.fillStyle = '#8a5a34'; c.fillRect(s.x - 38, s.y - 2, 76, 20);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = i % 2 ? '#f6efe0' : ROOFS[s.hue % 4];
      c.beginPath(); c.moveTo(s.x - 46 + i * 18.4, s.y - 4); c.lineTo(s.x - 37 + i * 18.4, s.y - 40);
      c.lineTo(s.x - 28 + i * 18.4, s.y - 4); c.closePath(); c.fill();
    }
    c.fillStyle = ['#e88a3e', '#c94f6a', '#7ab648'][s.hue % 3];
    for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(s.x - 28 + i * 11, s.y + 4, 5, 0, 7); c.fill(); }
  } });
  for (const l of LANDMARKS) if (['lighthouse', 'windmill', 'keep', 'shrine', 'peak'].includes(l.kind) && inView(l.x, l.y, 420))
    items.push({ y: l.y + 14, fn: () => drawLandmark(c, l, time, state) });
  for (const lamp of state.scenery.lamps) if (inView(lamp.x, lamp.y)) items.push({ y: lamp.y, fn: () => {
    c.strokeStyle = '#4a4238'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(lamp.x, lamp.y); c.lineTo(lamp.x, lamp.y - 44); c.stroke();
    const glow = state.night > 0.25;
    if (glow) {
      const g = c.createRadialGradient(lamp.x, lamp.y - 50, 2, lamp.x, lamp.y - 50, 74);
      g.addColorStop(0, 'rgba(255,214,120,0.75)'); g.addColorStop(1, 'rgba(255,214,120,0)');
      c.fillStyle = g; c.beginPath(); c.arc(lamp.x, lamp.y - 50, 74, 0, 7); c.fill();
    }
    c.fillStyle = glow ? '#ffd878' : '#d8e2e8';
    c.beginPath(); c.arc(lamp.x, lamp.y - 50, 7, 0, 7); c.fill();
  } });
  // harbour fountain + dock
  if (inView(760, 1180, 320)) items.push({ y: 1206, fn: () => {
    shadow(c, 760, 1196, 58);
    c.fillStyle = '#b9c4cc'; c.beginPath(); c.ellipse(760, 1180, 56, 30, 0, 0, 7); c.fill();
    c.fillStyle = '#5da8cc'; c.beginPath(); c.ellipse(760, 1178, 46, 23, 0, 0, 7); c.fill();
    c.fillStyle = '#d5dde2'; c.fillRect(752, 1118, 16, 58);
    c.fillStyle = 'rgba(220,245,255,0.85)';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + time * 0.4;
      c.beginPath(); c.arc(760 + Math.cos(a) * 30, 1152 + Math.sin(a) * 10 + Math.sin(time * 5 + i) * 3, 3.4, 0, 7); c.fill();
    }
  } });
  for (const shard of state.shards) if (!shard.taken && inView(shard.x, shard.y)) items.push({ y: shard.y, fn: () => {
    const bobY = Math.sin(time * 3 + shard.x) * 5;
    const g = c.createRadialGradient(shard.x, shard.y - 26 + bobY, 2, shard.x, shard.y - 26 + bobY, 52);
    g.addColorStop(0, 'rgba(255,170,70,0.85)'); g.addColorStop(1, 'rgba(255,120,40,0)');
    c.fillStyle = g; c.beginPath(); c.arc(shard.x, shard.y - 26 + bobY, 52, 0, 7); c.fill();
    c.fillStyle = '#ffb84e';
    c.beginPath(); c.moveTo(shard.x, shard.y - 52 + bobY); c.lineTo(shard.x + 13, shard.y - 24 + bobY);
    c.lineTo(shard.x, shard.y - 4 + bobY); c.lineTo(shard.x - 13, shard.y - 24 + bobY); c.closePath(); c.fill();
    c.fillStyle = '#fff0c0';
    c.beginPath(); c.moveTo(shard.x, shard.y - 52 + bobY); c.lineTo(shard.x + 6, shard.y - 24 + bobY);
    c.lineTo(shard.x, shard.y - 10 + bobY); c.lineTo(shard.x - 6, shard.y - 24 + bobY); c.closePath(); c.fill();
  } });
  for (const npc of state.npcs) if (inView(npc.x, npc.y)) items.push({ y: npc.y, fn: () =>
    drawPerson(c, npc, time, { ...npc.style, name: npc.name, bang: q?.id === 'meet-mira' && npc.id === 'mira' }) });
  items.push({ y: state.cart.y, fn: () => drawCart(c, state.cart, time) });
  items.push({ y: state.boat.y, fn: () => drawBoat(c, state.boat, time) });
  if (!state.riding) items.push({ y: state.player.y, fn: () =>
    drawPerson(c, state.player, time, { cloak: '#c65a35', trim: '#ffd98a', hat: '#5a6e46', scarf: '#ffd98a' }) });
  else items.push({ y: state.player.y + 30, fn: () =>
    drawPerson(c, { ...state.player, x: state.player.x - 22, y: state.player.y - 12 }, time, { cloak: '#c65a35', trim: '#ffd98a', hat: '#5a6e46', scarf: '#ffd98a' }) });
  items.sort((a, b) => a.y - b.y).forEach((it) => it.fn());
  // drifting cloud shadows + birds
  c.fillStyle = 'rgba(40,60,50,0.13)';
  for (let i = 0; i < 5; i++) {
    const x = ((i * 977 + time * 17) % (WORLD.w + 700)) - 350;
    const y = 260 + i * 470;
    c.beginPath(); c.ellipse(x, y, 260, 84, 0.2, 0, 7); c.fill();
  }
  c.strokeStyle = 'rgba(40,50,60,0.75)'; c.lineWidth = 2.4; c.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const x = cam.x + ((i * 331 + time * 54) % (w + 160)) - 80;
    const y = cam.y + 70 + (i * 97) % 260 + Math.sin(time * 2 + i) * 9;
    const flap = Math.sin(time * 9 + i * 2) * 5;
    c.beginPath(); c.moveTo(x - 11, y - flap); c.quadraticCurveTo(x, y + 3, x + 1, y);
    c.quadraticCurveTo(x + 3, y + 3, x + 13, y - flap); c.stroke();
  }
  c.restore();
  // day-cycle tint + vignette
  if (state.night > 0.02) {
    c.fillStyle = `rgba(18,24,64,${(state.night * 0.42).toFixed(3)})`;
    c.fillRect(0, 0, w, h);
  }
  const vg = c.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,16,12,0.34)');
  c.fillStyle = vg; c.fillRect(0, 0, w, h);
}

// Sailing quests route straight across the water; land quests follow roads.
function questRoute(state, q) {
  if (q.kind === 'sail' || state.riding === 'boat') return [{ x: q.x, y: q.y }];
  return routeTo(state.player, q);
}

const panel = (c, x, y, w, h, r = 14) => {
  c.fillStyle = 'rgba(22,30,26,0.78)';
  c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
  c.strokeStyle = 'rgba(255,216,140,0.4)'; c.lineWidth = 1.4; c.stroke();
};

export function drawHud(c, view, state) {
  const { w, h, time } = view;
  const q = currentQuest(state.quests);
  // title + quest card
  panel(c, 18, 16, 368, q ? 148 : 118);
  c.textAlign = 'left';
  c.fillStyle = '#ffd98a'; c.font = '700 21px Georgia, serif';
  c.fillText('EMBERFALL REACH', 36, 46);
  c.fillStyle = 'rgba(255,246,224,0.75)'; c.font = '13px system-ui, sans-serif';
  c.fillText('An open-world errand across one small island', 36, 66);
  if (q) {
    c.fillStyle = '#ffb84e'; c.font = '700 15px system-ui, sans-serif';
    c.fillText(`◆ ${q.title}  ·  ${q.place}`, 36, 94);
    c.fillStyle = '#fff6e0'; c.font = '14px system-ui, sans-serif';
    const extra = q.id === 'shards' ? `  (${state.quests.shards}/${q.need})` : '';
    c.fillText(q.action + extra, 36, 116);
    const d = Math.round(Math.hypot(q.x - state.player.x, q.y - state.player.y) / 10);
    c.fillStyle = 'rgba(255,246,224,0.7)'; c.font = '12.5px system-ui, sans-serif';
    c.fillText(`Follow the golden route  ·  ${d} m`, 36, 136);
  } else {
    c.fillStyle = '#ffd98a'; c.font = '700 15px system-ui, sans-serif';
    c.fillText('★ The summit flame burns. Free roam!', 36, 94);
  }
  // quest progress pips
  for (let i = 0; i < QUESTS.length; i++) {
    c.fillStyle = i < state.quests.index ? '#ffb84e' : 'rgba(255,255,255,0.28)';
    c.beginPath(); c.arc(40 + i * 22, q ? 152 : 122, 5.5, 0, 7); c.fill();
  }
  // compass
  panel(c, w / 2 - 150, 16, 300, 34, 17);
  c.textAlign = 'center'; c.font = '700 14px system-ui, sans-serif';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  dirs.forEach((d, i) => {
    c.fillStyle = d === 'N' ? '#ffb84e' : 'rgba(255,246,224,0.8)';
    c.fillText(d, w / 2 - 126 + i * 36, 38);
  });
  // minimap
  const mw = 252, mh = 186, mx = w - mw - 18, my = 16;
  panel(c, mx - 6, my - 6, mw + 12, mh + 34);
  c.save();
  c.beginPath(); c.roundRect(mx, my, mw, mh, 9); c.clip();
  if (terrain) c.drawImage(terrain, mx, my, mw, mh);
  const sx = (x) => mx + (x / WORLD.w) * mw, sy = (y) => my + (y / WORLD.h) * mh;
  if (q) {
    const pts = [{ x: state.player.x, y: state.player.y }, ...questRoute(state, q)];
    c.strokeStyle = '#ffd878'; c.lineWidth = 2.4; c.setLineDash([1, 6]); c.lineCap = 'round';
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(sx(p.x), sy(p.y)) : c.moveTo(sx(p.x), sy(p.y))); c.stroke();
    c.setLineDash([]);
    c.fillStyle = '#ffb84e';
    c.beginPath(); c.arc(sx(q.x), sy(q.y), 6 + Math.sin(time * 4) * 1.6, 0, 7); c.fill();
    c.strokeStyle = '#fff6e0'; c.lineWidth = 2; c.stroke();
  }
  for (const l of LANDMARKS) {
    c.fillStyle = 'rgba(255,246,224,0.9)';
    c.beginPath(); c.arc(sx(l.x), sy(l.y), 2.6, 0, 7); c.fill();
  }
  c.fillStyle = '#ffffff';
  c.beginPath(); c.arc(sx(state.player.x), sy(state.player.y), 5.5, 0, 7); c.fill();
  c.strokeStyle = '#c65a35'; c.lineWidth = 2.6; c.stroke();
  c.restore();
  c.fillStyle = '#ffd98a'; c.font = '700 12.5px system-ui, sans-serif'; c.textAlign = 'left';
  c.fillText('MAP · M', mx + 2, my + mh + 20);
  c.fillStyle = 'rgba(255,246,224,0.75)'; c.font = '12.5px system-ui, sans-serif';
  c.fillText(state.placeName, mx + 74, my + mh + 20);
  // controls bar
  panel(c, 18, h - 52, 690, 36, 18);
  c.fillStyle = 'rgba(255,246,224,0.92)'; c.font = '13.5px system-ui, sans-serif'; c.textAlign = 'left';
  c.fillText('WASD move · Shift sprint · E interact / ride · M map · H help · P pause · Mouse: click to walk', 36, h - 29);
  // stamina / speed chip
  panel(c, w - 218, h - 52, 200, 36, 18);
  c.fillStyle = '#ffd98a'; c.font = '700 13px system-ui, sans-serif';
  const mode = state.riding === 'cart' ? '🛒 Ember cart' : state.riding === 'boat' ? '⛵ Lake skiff' : '🥾 On foot';
  c.fillText(`${mode}   ${state.clock}`, w - 200, h - 29);
  // interact prompt
  if (state.prompt) {
    c.font = '700 16px system-ui, sans-serif';
    const tw = c.measureText(state.prompt).width + 44;
    panel(c, w / 2 - tw / 2, h - 118, tw, 42, 21);
    c.fillStyle = '#fff6e0'; c.textAlign = 'center';
    c.fillText(state.prompt, w / 2, h - 91);
  }
  // toast
  if (state.toast && time < state.toast.until) {
    c.font = '600 16px system-ui, sans-serif';
    const tw = Math.min(w - 80, c.measureText(state.toast.text).width + 52);
    panel(c, w / 2 - tw / 2, 178, tw, 44, 22);
    c.fillStyle = '#ffe9b8'; c.textAlign = 'center';
    c.fillText(state.toast.text, w / 2, 206);
  }
  if (state.bigMap) drawBigMap(c, view, state);
  if (state.help) drawHelp(c, view);
  if (state.paused) {
    c.fillStyle = 'rgba(10,14,12,0.55)'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff6e0'; c.font = '700 42px Georgia, serif'; c.textAlign = 'center';
    c.fillText('Paused', w / 2, h / 2);
    c.font = '16px system-ui, sans-serif'; c.fillText('Press P to keep exploring', w / 2, h / 2 + 36);
  }
  if (state.quests.done && state.winBanner) {
    panel(c, w / 2 - 330, h / 2 - 92, 660, 150, 20);
    c.textAlign = 'center';
    c.fillStyle = '#ffd98a'; c.font = '700 34px Georgia, serif';
    c.fillText('★ THE SUMMIT FLAME BURNS ★', w / 2, h / 2 - 34);
    c.fillStyle = '#fff6e0'; c.font = '16px system-ui, sans-serif';
    c.fillText('You crossed Emberfall Reach — harbour, market, light, wood, lake and peak.', w / 2, h / 2 + 2);
    c.fillText('Free roam: sail, drive, and watch the island lights come on.', w / 2, h / 2 + 28);
  }
}

function drawBigMap(c, view, state) {
  const { w, h, time } = view;
  c.fillStyle = 'rgba(12,18,16,0.72)'; c.fillRect(0, 0, w, h);
  let mw = Math.min(w - 140, 1060), mh = mw * (WORLD.h / WORLD.w);
  if (mh > h - 180) { mh = h - 180; mw = mh * (WORLD.w / WORLD.h); }
  const mx = (w - mw) / 2, my = (h - mh) / 2 - 8;
  panel(c, mx - 14, my - 52, mw + 28, mh + 92, 18);
  c.fillStyle = '#ffd98a'; c.font = '700 24px Georgia, serif'; c.textAlign = 'left';
  c.fillText('EMBERFALL REACH — WORLD MAP', mx, my - 20);
  c.save();
  c.beginPath(); c.roundRect(mx, my, mw, mh, 10); c.clip();
  if (terrain) c.drawImage(terrain, mx, my, mw, mh);
  const sx = (x) => mx + (x / WORLD.w) * mw, sy = (y) => my + (y / WORLD.h) * mh;
  c.strokeStyle = 'rgba(217,189,138,0.9)'; c.lineWidth = 3; c.lineJoin = 'round';
  c.beginPath(); JUNCTIONS.slice(0, 8).forEach((j, i) => i ? c.lineTo(sx(j.x), sy(j.y)) : c.moveTo(sx(j.x), sy(j.y))); c.stroke();
  const q = currentQuest(state.quests);
  if (q) {
    const pts = [{ x: state.player.x, y: state.player.y }, ...questRoute(state, q)];
    c.strokeStyle = '#ffd878'; c.lineWidth = 4; c.setLineDash([2, 11]); c.lineCap = 'round';
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(sx(p.x), sy(p.y)) : c.moveTo(sx(p.x), sy(p.y))); c.stroke();
    c.setLineDash([]);
  }
  c.restore();
  c.font = '700 14.5px system-ui, sans-serif';
  for (const l of LANDMARKS) {
    if (l.id === 'lake') continue;
    c.fillStyle = '#ffb84e';
    c.beginPath(); c.arc(sx(l.x), sy(l.y), 5, 0, 7); c.fill();
    c.strokeStyle = 'rgba(20,26,20,0.8)'; c.lineWidth = 3;
    c.strokeText(l.name, sx(l.x) + 10, sy(l.y) + 5);
    c.fillStyle = '#fff6e0'; c.fillText(l.name, sx(l.x) + 10, sy(l.y) + 5);
  }
  if (q) {
    c.fillStyle = '#ffd878';
    c.beginPath(); c.arc(sx(q.x), sy(q.y), 11 + Math.sin(time * 4) * 2.5, 0, 7); c.fill();
    c.fillStyle = '#5a3410'; c.font = 'bold 15px system-ui'; c.textAlign = 'center';
    c.fillText('◆', sx(q.x), sy(q.y) + 5); c.textAlign = 'left';
  }
  c.fillStyle = '#ffffff';
  c.beginPath(); c.arc(sx(state.player.x), sy(state.player.y), 8, 0, 7); c.fill();
  c.strokeStyle = '#c65a35'; c.lineWidth = 3.4; c.stroke();
  c.fillStyle = 'rgba(255,246,224,0.85)'; c.font = '14px system-ui, sans-serif';
  c.fillText(q ? `Route: you → ${q.place}  ·  golden dots follow the island roads  ·  M to close`
             : 'Every road walked. M to close', mx, my + mh + 30);
}

function drawHelp(c, view) {
  const { w, h } = view;
  c.fillStyle = 'rgba(12,18,16,0.66)'; c.fillRect(0, 0, w, h);
  panel(c, w / 2 - 330, h / 2 - 235, 660, 470, 20);
  c.textAlign = 'left';
  c.fillStyle = '#ffd98a'; c.font = '700 28px Georgia, serif';
  c.fillText('How to roam Emberfall Reach', w / 2 - 290, h / 2 - 182);
  c.font = '16.5px system-ui, sans-serif'; c.fillStyle = '#fff6e0';
  const lines = [
    'W A S D / arrows — walk the island        Shift — sprint',
    'E — talk, light beacons, board the cart or skiff, step off',
    'Mouse — click anywhere to walk there; the camera follows you',
    'M — world map with the golden route      H — this help',
    'P / Esc — pause                          N — mute sound',
    '',
    'Follow the six-step errand: harbour → market cart → lighthouse',
    '→ five ember shards in Whisperwood → sail Mirror Lake →',
    'carry the shrine flame to Emberfall Peak.',
    '',
    'On foot you cannot cross deep water — take the skiff at the',
    'lake dock. The cart is fast on roads, slow in the dunes.',
    'Day turns to dusk as you travel; lamps and windows light up.',
  ];
  lines.forEach((line, i) => c.fillText(line, w / 2 - 290, h / 2 - 136 + i * 30));
}
