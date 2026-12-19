// Run with Node 22.18+ or Node 24. No dependencies, network or credentials.
import assert from 'node:assert/strict';
import { EvidenceError, resolveEvidence } from '../src/services/evidence.ts';

const record = {
  evidenceId: 'A1',
  title: 'Robotics supplier announces a factory expansion',
  source: 'Synthetic industry bulletin',
  url: 'https://bulletin.test/factory',
  timestamp: Date.UTC(2026, 0, 12),
};
const suggestion = {
  evidenceId: 'A1',
  marketKeyword: 'industrial robotics',
  reportTitle: 'Industrial robotics market',
  sourceArticleUrl: 'https://unverified.test/claim',
};
const unknown = { ...suggestion, evidenceId: 'A2' };
const results = resolveEvidence([suggestion, unknown], [record]);
assert.equal(results.length, 1);
assert.equal(results[0].item.evidenceId, 'A1');
assert.equal(results[0].evidence.sourceArticleUrl, record.url);
assert.equal(results[0].evidence.sourceArticleTimestamp, record.timestamp);
assert.throws(() => resolveEvidence([unknown], [record]), EvidenceError);
console.log('Matched A1 to', results[0].evidence.sourceArticleUrl);
console.log('Rejected A2 and caught an entirely unmatched batch.');
