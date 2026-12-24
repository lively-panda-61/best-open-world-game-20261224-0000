// Emberfall Reach — game loop, input, movement, vehicles and quests.
// Keyboard + mouse, one island, six errands, day turning to dusk.
import { WORLD, LANDMARKS, biomeAt, isWater, collides, clamp, dist } from './world.js';
import { createQuestState, currentQuest, advanceQuest, collectShard } from './quests.js';
import { buildScenery, drawWorld, drawHud } from './render.js';
import { initAudio, toggleMute, sfx, ambientMusic } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 1280, H = 720;
function resize() {
  W = canvas.width = window.innerWidth;
  H = canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = {
  scenery: buildScenery(),
  quests: createQuestState(),
  player: { x: 700, y: 1245, dir: 1, moving: false, phase: 0 },
  cart: { x: 880, y: 1265, angle: -0.25 },
  boat: { x: 1685, y: 1450, angle: 0 },
  npcs: [
    { id: 'mira', name: 'Mira · Harbormaster', x: 820, y: 1120, phase: 1,
      style: { cloak: '#3e7a8a', trim: '#ffd98a', hat: '#33404f', scarf: '#e88a3e' } },
    { id: 'tam', name: 'Tam · Baker', x: 690, y: 1085, phase: 2.4,
      style: { cloak: '#8a5a8e', trim: '#fff6e0', hat: '#f0e2c4' } },
    { id: 'wren', name: 'Wren · Cartwright', x: 1330, y: 1065, phase: 4,
      style: { cloak: '#5a7a3c', trim: '#ffd98a', hat: '#7a4a28' } },
    { id: 'sol', name: 'Sol · Dune Guide', x: 2500, y: 1780, phase: 0.6,
      style: { cloak: '#c9862f', trim: '#fff6e0', hat: '#e3cf9a', scarf: '#c94f42' } },
    { id: 'fenn', name: 'Fenn · Woodcutter', x: 1560, y: 640, phase: 3.2,
      style: { cloak: '#6e4a2f', trim: '#a8c686', hat: '#4a5d3a' } },
  ],
  shards: [
    { x: 1450, y: 430 }, { x: 1620, y: 360 }, { x: 1800, y: 480 },
    { x: 1520, y: 660 }, { x: 1880, y: 660 }, { x: 1700, y: 560 },
  ].map((s) => ({ ...s, taken: false })),
  riding: null,
  flags: { lighthouse: false, summit: false },
  bigMap: false, help: false, paused: false,
  prompt: null, toast: null, placeName: 'Port Sable',
  night: 0, clock: '09:00', winBanner: false,
};
let dayT = 0.32; // 0 dawn … 1 deep night, advances slowly
let time = 0, walkTarget = null, stepTimer = 0;

function toast(text, secs = 4.5) {
  state.toast = { text, until: time + secs };
}

const keys = new Set();
window.addEventListener('keydown', (e) => {
  initAudio();
  const k = e.key.toLowerCase();
  keys.add(k);
  if (k === 'm') state.bigMap = !state.bigMap;
  if (k === 'h') state.help = !state.help;
  if (k === 'p' || k === 'escape') state.paused = !state.paused;
  if (k === 'n') toast(toggleMute() ? 'Sound off' : 'Sound on', 1.6);
  if (k === 'e') interact();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', (e) => {
  initAudio();
  const cam = camera();
  walkTarget = { x: e.clientX + cam.x, y: e.clientY + cam.y };
});

function camera() {
  return {
    x: clamp(state.player.x - W / 2, 0, Math.max(0, WORLD.w - W)),
    y: clamp(state.player.y - H / 2, 0, Math.max(0, WORLD.h - H)),
  };
}

function nearestInteractable() {
  const p = state.player, q = currentQuest(state.quests);
  if (state.riding) return { label: 'E — step off', act: dismount };
  if (q?.id === 'meet-mira' && dist(p, state.npcs[0]) < 95)
    return { label: 'E — talk to Mira', act: () => {
      sfx.talk(); advanceQuest(state.quests);
      toast('Mira: “Crates of ember-coal for Amber Market. Take my cart — east road!”', 6);
    } };
  if (dist(p, state.cart) < 95)
    return { label: 'E — drive the ember cart', act: () => { state.riding = 'cart'; toast('Driving the ember cart — WASD to steer, E to step off'); } };
  if (dist(p, state.boat) < 110)
    return { label: 'E — sail the lake skiff', act: () => { state.riding = 'boat'; toast('Sailing Mirror Lake — WASD to steer, E to step ashore'); } };
  if (q?.id === 'light' && Math.hypot(p.x - 430, p.y - 640) < 130)
    return { label: 'E — light the Gullspire beacon', act: () => {
      state.flags.lighthouse = true; sfx.bell(); advanceQuest(state.quests);
      toast('The Gullspire wakes. Ember shards glow in Whisperwood, north-east.', 6);
    } };
  if (q?.id === 'summit' && Math.hypot(p.x - 2620, p.y - 420) < 150)
    return { label: 'E — kindle the summit flame', act: () => {
      state.flags.summit = true; sfx.quest(); advanceQuest(state.quests);
      state.winBanner = true;
      toast('The summit flame answers the shrine. Emberfall Reach is lit!', 7);
    } };
  const npc = state.npcs.find((n) => dist(p, n) < 80);
  if (npc) return { label: `E — chat with ${npc.name.split(' ')[0]}`, act: () => {
    sfx.talk();
    toast({
      tam: 'Tam: “Fresh ember-buns! The market road smells of cinnamon.”',
      wren: 'Wren: “That cart? Fast on roads, grumpy in dunes.”',
      sol: 'Sol: “Dunes east, peak north. Carry water, follow the lamps.”',
      fenn: 'Fenn: “Shards hum after dusk. Mind the old pines.”',
      mira: 'Mira: “Fair winds, courier.”',
    }[npc.id], 5);
  } };
  return null;
}

function dismount() {
  const v = state.riding === 'cart' ? state.cart : state.boat;
  state.player.x = v.x + 54; state.player.y = v.y + 30;
  if (state.riding === 'boat' && isWater(state.player.x, state.player.y)) {
    state.player.x = v.x; state.player.y = v.y;
    toast('Too deep here — sail to a shore or the shrine island first.', 3.5);
    return;
  }
  state.riding = null;
}

function interact() {
  if (state.paused || state.help) return;
  nearestInteractable()?.act();
}

function tryMove(nx, ny, radius, onWaterOk) {
  nx = clamp(nx, 50, WORLD.w - 50);
  ny = clamp(ny, 60, WORLD.h - 40);
  const water = isWater(nx, ny);
  if (water !== onWaterOk) {
    // slide along the shoreline instead of sticking
    if (isWater(nx, state.player.y) === onWaterOk) ny = state.player.y;
    else if (isWater(state.player.x, ny) === onWaterOk) nx = state.player.x;
    else return false;
  }
  if (!onWaterOk && collides(nx, ny, radius, state.scenery.solids)) {
    if (!collides(nx, state.player.y, radius, state.scenery.solids)) ny = state.player.y;
    else if (!collides(state.player.x, ny, radius, state.scenery.solids)) nx = state.player.x;
    else return false;
  }
  state.player.x = nx; state.player.y = ny;
  return true;
}

function update(dt) {
  time += dt;
  dayT = (dayT + dt / 420) % 1;
  state.night = clamp(Math.sin((dayT - 0.55) * Math.PI * 2) * 0.5 + 0.5, 0, 1) * (dayT > 0.5 ? 1 : 0.25);
  const hours = 6 + dayT * 16;
  state.clock = `${String(Math.floor(hours) % 24).padStart(2, '0')}:${String(Math.floor((hours % 1) * 60)).padStart(2, '0')}`;
  ambientMusic(dt, state.night > 0.5);

  let dx = 0, dy = 0;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  if (dx || dy) walkTarget = null;
  else if (walkTarget) {
    const d = dist(state.player, walkTarget);
    if (d < 14) walkTarget = null;
    else { dx = (walkTarget.x - state.player.x) / d; dy = (walkTarget.y - state.player.y) / d; }
  }
  const len = Math.hypot(dx, dy) || 1;
  dx /= len; dy /= len;
  state.player.moving = Boolean(dx || dy);
  if (dx) state.player.dir = Math.sign(dx);

  const sprint = keys.has('shift');
  let speed = state.riding === 'cart' ? 430 : state.riding === 'boat' ? 340 : sprint ? 330 : 215;
  const biome = biomeAt(state.player.x, state.player.y);
  if (!state.riding && biome === 'desert') speed *= 0.82;
  if (state.riding === 'cart' && biome === 'desert') speed *= 0.55;
  if (state.player.moving) {
    const moved = tryMove(
      state.player.x + dx * speed * dt,
      state.player.y + dy * speed * dt,
      state.riding ? 30 : 15,
      state.riding === 'boat',
    );
    if (moved && state.riding) {
      const v = state.riding === 'cart' ? state.cart : state.boat;
      v.x = state.player.x; v.y = state.player.y;
      const target = Math.atan2(dy, dx);
      let diff = target - v.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      v.angle += diff * Math.min(1, dt * 7);
      if (state.riding === 'cart' && Math.random() < dt * 6) sfx.cart();
      if (state.riding === 'boat' && Math.random() < dt * 2) sfx.splash();
    }
    stepTimer -= dt;
    if (!state.riding && stepTimer <= 0) { sfx.step(); stepTimer = sprint ? 0.24 : 0.34; }
  }

  // NPCs amble gently around their posts
  for (const npc of state.npcs) {
    npc.moving = Math.sin(time * 0.35 + npc.phase * 3) > 0.55;
    if (npc.moving) {
      npc.x += Math.sin(time * 0.5 + npc.phase) * 16 * dt;
      npc.y += Math.cos(time * 0.42 + npc.phase) * 11 * dt;
    }
  }

  // quest triggers
  const q = currentQuest(state.quests);
  if (q?.id === 'deliver' && state.riding === 'cart' && Math.hypot(state.player.x - q.x, state.player.y - q.y) < 150) {
    advanceQuest(state.quests); sfx.quest();
    toast('Wren: “Ember-coal, still warm! Now — the Gullspire beacon went dark…”', 6);
  }
  if (q?.id === 'shards') {
    for (const shard of state.shards) {
      if (!shard.taken && dist(state.player, shard) < 46) {
        shard.taken = true; sfx.shard();
        if (collectShard(state.quests)) {
          sfx.quest();
          toast('Five shards sing together. Sail Mirror Lake to the Tide Shrine.', 6);
        } else toast(`Ember shard ${state.quests.shards} of 5`, 2.6);
      }
    }
  }
  if (q?.id === 'cross-lake' && Math.hypot(state.player.x - 2050, state.player.y - 1450) < 150 && !state.riding) {
    advanceQuest(state.quests); sfx.bell();
    toast('The shrine flame leaps to your lantern. Carry it to Emberfall Peak!', 6);
  }
  const near = LANDMARKS.filter((l) => l.id !== 'lake')
    .sort((a, b) => dist(state.player, a) - dist(state.player, b))[0];
  state.placeName = near && dist(state.player, near) < 520 ? near.name
    : { meadow: 'Emberfall Meadows', forest: 'Whisperwood', desert: 'Saffron Dunes',
        peak: 'Emberfall Peak', shore: 'The Shore', water: 'Mirror Lake' }[biome];
  state.prompt = nearestInteractable()?.label ?? null;
}

// Screenshot staging: ?shot=cover|map|cart|peak — real game state, no mock.
function stageShot() {
  if (!shot) return;
  dayT = 0.3;
  if (shot === 'cover') {
    state.player.x = 1045; state.player.y = 1072;
    advanceQuest(state.quests); // delivering by cart
    state.riding = 'cart';
    state.cart.x = state.player.x; state.cart.y = state.player.y; state.cart.angle = -0.18;
    toast('Mira: “Crates of ember-coal for Amber Market. Take my cart — east road!”', 30);
  } else if (shot === 'map') {
    state.player.x = 1330; state.player.y = 980;
    advanceQuest(state.quests); advanceQuest(state.quests);
    state.bigMap = true;
  } else if (shot === 'lake') {
    state.player.x = 1900; state.player.y = 1420;
    for (let i = 0; i < 4; i++) advanceQuest(state.quests);
    state.riding = 'boat';
    state.boat.x = state.player.x; state.boat.y = state.player.y; state.boat.angle = 0.12;
    state.flags.lighthouse = true;
    toast('Sailing Mirror Lake — the Tide Shrine flame is waiting', 30);
  } else if (shot === 'peak') {
    state.player.x = 2540; state.player.y = 560;
    for (let i = 0; i < 5; i++) advanceQuest(state.quests);
    state.flags.lighthouse = true;
    dayT = 0.62; // dusk over the peak
    toast('Dusk on Emberfall Peak — the summit beacon is just above', 30);
  }
  time = 2.4;
}
stageShot();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.paused && !state.help) update(dt);
  else time += dt;
  const cam = camera();
  drawWorld(ctx, { cam, w: W, h: H, time }, state);
  drawHud(ctx, { cam, w: W, h: H, time }, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
if (!shot) toast('Welcome to Emberfall Reach — Mira is waiting by the fountain', 6);
