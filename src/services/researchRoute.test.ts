import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';

const { pipeline, edgar } = vi.hoisted(() => ({
  pipeline: vi.fn(), edgar: vi.fn().mockResolvedValue([]),
}));
vi.mock('rss-parser', () => ({ default: class {
  async parseURL() { return { items: [] }; }
}}));
vi.mock('./edgarService', () => ({ fetchEdgarSignals: edgar }));
vi.mock('./tedService', () => ({ fetchTedNotices: async () => [] }));
vi.mock('./ukFtsService', () => ({ fetchUkFtsNotices: async () => [] }));
vi.mock('./federalRegisterService', () => ({ fetchFederalRegisterNotices: async () => [] }));
vi.mock('./epoService', () => ({ fetchEpoPatents: async () => [] }));
vi.mock('./adzunaService', () => ({ fetchAdzunaHiringSignals: async () => [] }));
vi.mock('./blsReferenceService', () => ({ getBlsReferenceTable: async () => ({}) }));
vi.mock('./outcomeLedger', () => ({
  computeVerticalCalibration: async () => ({}), runDueTrendChecks: async () => ({ checked: 0 }),
}));
vi.mock('./intelligenceOrchestrator', () => ({ runIntelligencePipeline: pipeline }));
vi.mock('./geminiService', () => ({}));

let server: Server;
beforeAll(async () => {
  vi.stubEnv('KAISO_AUTH_TOKEN', 'test-only');
  vi.stubEnv('NEWS_API_KEY', '');
  const {app} = await import('../../server');
  await new Promise<void>(done => { server = app.listen(0, '127.0.0.1', done); });
});
afterAll(() => { server?.close(); vi.unstubAllEnvs(); });

function run() {
  const port = (server.address() as AddressInfo).port;
  return fetch('http://127.0.0.1:' + port + '/api/intelligence/run', {
    method: 'POST', headers: {Authorization: 'Bearer test-only', 'Content-Type': 'application/json'},
    body: JSON.stringify({ articles: [{title: 'Sample article', link: 'https://example.com/sample'}] }),
  });
}

it('ignores client news and returns 503 when no connector has evidence', async () => {
  expect((await run()).status).toBe(503);
  expect(pipeline).not.toHaveBeenCalled();
});
it('continues with genuine independent connector data when RSS is empty', async () => {
  const filing = {title: 'Filing', filingDate: '2026-01-01', url: 'https://www.sec.gov/filing'};
  edgar.mockResolvedValueOnce([filing]);
  pipeline.mockResolvedValueOnce({ curatedPortfolio: [] });
  const result = await run();
  expect(result.status).toBe(200);
  expect((await result.json()).newsFeed).toEqual([]);
  expect(pipeline.mock.calls.at(-1)?.[0]).toEqual([]);
  expect(pipeline.mock.calls.at(-1)?.[3]).toEqual([filing]);
});
it('distinguishes failed analysis from a successful empty portfolio', async () => {
  edgar.mockResolvedValueOnce([{title:'Filing'}]);
  pipeline.mockRejectedValueOnce(Object.assign(new Error('Analysis failed'), {name:'EvidenceError'}));
  const result = await run();
  expect(result.status).toBe(502);
  expect(await result.json()).toEqual({error:'Analysis failed'});
});
