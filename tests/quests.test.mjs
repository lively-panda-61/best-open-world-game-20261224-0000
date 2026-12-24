import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTS, createQuestState, currentQuest, advanceQuest, collectShard } from '../game/src/quests.js';

test('quest chain starts at the harbour and ends at the summit', () => {
  const s = createQuestState();
  assert.equal(currentQuest(s).id, 'meet-mira');
  assert.equal(QUESTS[QUESTS.length - 1].id, 'summit');
  assert.ok(QUESTS.length >= 6);
});

test('advance moves one step and finishes after the last', () => {
  const s = createQuestState();
  for (let i = 0; i < QUESTS.length; i++) advanceQuest(s);
  assert.equal(s.done, true);
  assert.equal(currentQuest(s), null);
  advanceQuest(s); // extra advance is a no-op
  assert.equal(s.index, QUESTS.length);
});

test('shards only count during the shard quest', () => {
  const s = createQuestState();
  assert.equal(collectShard(s), false);
  while (currentQuest(s).id !== 'shards') advanceQuest(s);
  for (let i = 0; i < 4; i++) assert.equal(collectShard(s), false);
  assert.equal(collectShard(s), true); // fifth completes it
  assert.equal(currentQuest(s).id, 'cross-lake');
});

test('every quest names a place and an action', () => {
  for (const q of QUESTS) {
    assert.ok(q.title.length > 3 && q.action.length > 10, q.id);
    assert.ok(Number.isFinite(q.x) && Number.isFinite(q.y), q.id);
  }
});
