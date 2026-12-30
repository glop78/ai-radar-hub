import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_SNAPSHOT } from '../data/demoSnapshot';
import { RadarSnapshotSchema } from '../shared/schemas';
import {
  buildCommandEntries,
  buildLiteLlmYamlPreview,
  filterCommandEntries,
  formatContextWindow,
  formatRelativeDateFr,
  isSafeHttpUrl,
} from './radar';

test('DEMO_SNAPSHOT strictly satisfies RadarSnapshotSchema', () => {
  const parsed = RadarSnapshotSchema.safeParse(DEMO_SNAPSHOT);
  assert.equal(parsed.success, true);
  assert.equal(DEMO_SNAPSHOT.snapshotMode, 'demo_offline');
});

test('isSafeHttpUrl blocks dangerous schemes and accepts http/https only', () => {
  assert.equal(isSafeHttpUrl('https://openrouter.ai/api/v1/models'), true);
  assert.equal(isSafeHttpUrl('http://localhost:11434'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeHttpUrl('not-a-url'), false);
});

test('formatContextWindow formats millions and thousands cleanly', () => {
  assert.equal(formatContextWindow(1_000_000), '1M');
  assert.equal(formatContextWindow(1_500_000), '1.5M');
  assert.equal(formatContextWindow(200_000), '200K');
  assert.equal(formatContextWindow(8_192), '8K');
  assert.equal(formatContextWindow(512), '512');
});

test('formatRelativeDateFr produces deterministic French relative labels', () => {
  const now = '2026-12-30T12:00:00Z';
  assert.equal(formatRelativeDateFr('2026-12-30T09:00:00Z', now), 'il y a 3 h');
  assert.equal(formatRelativeDateFr('2026-12-27T12:00:00Z', now), 'il y a 3 j');
  assert.equal(formatRelativeDateFr('2027-01-10T12:00:00Z', now), 'dans 11 j');
});

test('Cmd+K search matches across tokens and excludes unrelated entries', () => {
  const entries = buildCommandEntries(DEMO_SNAPSHOT);
  const results = filterCommandEntries(entries, 'openrouter free');
  assert.ok(results.length >= 1);
  assert.ok(results.some((entry) => entry.title.includes('OpenRouter')));

  const none = filterCommandEntries(entries, 'zzznonexistenttoken999');
  assert.equal(none.length, 0);
});

test('buildLiteLlmYamlPreview includes only no-card OpenAI-compatible offers', () => {
  const yaml = buildLiteLlmYamlPreview(DEMO_SNAPSHOT.offers);
  assert.match(yaml, /model_list:/);
  assert.match(yaml, /openrouter\/free/);
  assert.doesNotMatch(yaml, /cerebras\/llama-3\.3-70b/);
  assert.doesNotMatch(yaml, /mistral-small-latest/);
});
