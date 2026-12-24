// The Emberfall errand: a six-step chain that walks the player across
// every biome — harbour, market road, lighthouse, forest, lake, summit.

export const QUESTS = [
  { id: 'meet-mira', title: 'The Harbour Errand', place: 'Port Sable',
    action: 'Talk to Mira the harbormaster by the fountain',
    x: 820, y: 1120, kind: 'talk' },
  { id: 'deliver', title: 'Crates for the Market', place: 'Amber Market',
    action: 'Drive the ember cart east to Amber Market',
    x: 1330, y: 980, kind: 'drive' },
  { id: 'light', title: 'Wake the Gullspire', place: 'Gullspire Light',
    action: 'Climb to the lighthouse and light the beacon',
    x: 430, y: 640, kind: 'interact' },
  { id: 'shards', title: 'Five Ember Shards', place: 'Whisperwood',
    action: 'Gather 5 ember shards glowing in Whisperwood',
    x: 1620, y: 520, kind: 'collect', need: 5 },
  { id: 'cross-lake', title: 'Across Mirror Lake', place: 'Tide Shrine',
    action: 'Sail the skiff to the Tide Shrine island',
    x: 2050, y: 1450, kind: 'sail' },
  { id: 'summit', title: 'Emberfall Summit', place: 'Emberfall Peak',
    action: 'Carry the shrine flame to the summit beacon',
    x: 2620, y: 420, kind: 'interact' },
];

export function createQuestState() {
  return { index: 0, shards: 0, done: false, log: [] };
}

export function currentQuest(state) {
  return state.done ? null : QUESTS[state.index] ?? null;
}

export function advanceQuest(state) {
  if (state.done) return state;
  const q = currentQuest(state);
  if (q) state.log.push(q.id);
  state.index += 1;
  if (state.index >= QUESTS.length) state.done = true;
  return state;
}

// Returns true when this shard completed the quest.
export function collectShard(state) {
  const q = currentQuest(state);
  if (!q || q.id !== 'shards') return false;
  state.shards += 1;
  if (state.shards >= q.need) { advanceQuest(state); return true; }
  return false;
}
