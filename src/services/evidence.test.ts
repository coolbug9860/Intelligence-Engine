import { describe, expect, it, vi } from 'vitest';
import { resolveEvidence } from './evidence';
import { applyFreshnessScoring } from './freshnessEngine';
import { classifyAction } from './actionClassificationEngine';
import { enrichWithWhiteSpaceDetection, normalizeTavily } from './serpOpportunityDetectionService';
import { InMemoryCache, makeSuggestion, MockSerpProvider, responseWithCompetitors, testDeps } from './serpDetectionTestKit';

const topic = { ...makeSuggestion('1', 'industrial robotics'), opportunityScore: 70 };
const source = {
  evidenceId: 'A1', title: 'Factory investment', url: 'https://news.test/factory',
  source: 'Industry News', timestamp: Date.now() - 10 * 86400000,
};
const proposal = { ...topic, evidenceId: 'A1', sourceArticleUrl: 'https://wrong.test/', sourceArticleTimestamp: Date.now() };

describe('Primary evidence', () => {
  it('uses original metadata and age even when the model supplies conflicting values', () => {
    const [{ evidence }] = resolveEvidence([proposal], [source]);
    expect(evidence.sourceArticleUrl).toBe(source.url);
    expect(evidence.sourceArticleTitle).toBe(source.title);
    expect(evidence.sourceName).toBe(source.source);
    expect(applyFreshnessScoring({ ...topic, ...evidence, opportunityScore: 80 }).opportunityScore).toBe(62);
  });
  it.each([{timestamp: NaN}, {timestamp: Date.now()+86400000}, {url: 'https://example.com/sample'},
    {evidenceId: 'A2'}, {title:''}])('rejects unusable evidence %o', change => {
    expect(() => resolveEvidence([proposal], [{...source,...change}])).toThrow(/dated source/);
  });
  it('preserves valid short results and accepts a genuine empty list', () => {
    expect(resolveEvidence([{}, proposal], [source])).toHaveLength(1);
    expect(resolveEvidence([], [source])).toEqual([]);
  });
});

describe('Publishing gates', () => {
  it.each([[], ['Coffee Market Size'], ['Industrial Robotics Market Size'],
    ['Industrial Robotics Market Size', 'Industrial Robotics Research', 'Coffee Market Size']].map(titles => ({ titles })))
    ('does not cache or promote insufficient evidence (%s)', async ({ titles }) => {
      const cache = new InMemoryCache();
      const provider = new MockSerpProvider(true, keyword => normalizeTavily(keyword, {
        results: titles.map((title, i) => ({ title, url: 'https://domain' + i + '.test/report' })),
      }));
      const [s] = await enrichWithWhiteSpaceDetection([{ ...topic, whiteSpaceScore: 85,
        whiteSpaceStatus: 'CONFIRMED_GAP', trendDirection: 'RISING', trendScore: 60 }], testDeps({provider, cache}));
      expect(s.whiteSpaceStatus).toBe('UNKNOWN');
      expect(s.whiteSpaceScore).toBeUndefined();
      expect(cache.store.size).toBe(0);
      expect(classifyAction(s).actionVerdict).toBe('MONITOR');
    });
  it('excludes irrelevant reports and requires measured demand before publishing', async () => {
    const provider = new MockSerpProvider(true, keyword => {
      const response = responseWithCompetitors(keyword, ['one.test']);
      response.organic.push({title: 'Coffee Market Size', domain: 'coffee.test', link:'https://coffee.test/reports/coffee'});
      return response;
    });
    const [s] = await enrichWithWhiteSpaceDetection([topic], testDeps({provider}));
    expect(s.whiteSpaceCompetitors).toEqual(['one.test']);
    expect(classifyAction({...s, trendDirection:'UNKNOWN'}).actionVerdict).toBe('MONITOR');
    expect(classifyAction({...s, trendDirection:'STABLE', trendScore:0}).actionVerdict).toBe('MONITOR');
    expect(classifyAction({...s, trendDirection:'DECLINING', trendScore:20}).actionVerdict).toBe('PASS');
    const result = classifyAction({...s, trendDirection:'RISING', trendScore:60});
    expect(result.actionVerdict).toBe('PUBLISH NOW');
    expect(result.actionReason).toContain('1 matching competing publisher');
  });
});

it('maps one model selection back to a real filing and rejects an invented ID', async () => {
  const { analyzeNews, keyManager } = await import('./geminiService');
  const filing = {
    title: 'Issuer 10-K', companyName: 'Issuer', filingType: '10-K', filingDate: '2025-01-01',
    url: 'https://www.sec.gov/Archives/issuer', excerpt: 'Industrial robotics expansion',
    matchedKeyword: 'robotics', vertical: 'Manufacturing',
  };
  const call = vi.spyOn(keyManager, 'call');
  try {
    call.mockResolvedValueOnce({ text: JSON.stringify([{...proposal, evidenceId:'F0'}, proposal]) });
    const list = await analyzeNews([], [filing]);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ sourceArticleTitle: filing.title, sourceArticleUrl: filing.url,
      sourceName: filing.companyName, sourceArticleTimestamp: Date.parse(filing.filingDate) });
    call.mockRejectedValueOnce(new Error('provider unavailable'));
    await expect(analyzeNews([], [filing])).rejects.toThrow(/AI analysis failed/);
  } finally {
    call.mockRestore();
  }
});
