export class EvidenceError extends Error {
  readonly name = 'EvidenceError';
}

type Source = {
  title: string;
  url: string;
  timestamp: number;
  source: string;
};

export function usableSource(s: Source, now = Date.now()): boolean {
  if (!s.title?.trim() || !s.source?.trim() || !Number.isFinite(s.timestamp) ||
      s.timestamp <= 0 || s.timestamp > now) return false;
  try {
    const url = new URL(s.url);
    return ['http:', 'https:'].includes(url.protocol) &&
      !/(^|\.)example\.(com|org|net)$/i.test(url.hostname);
  } catch {
    return false;
  }
}

// Resolve only against the records actually shown to the model in this run.
export function resolveEvidence(items: unknown[], sources: (Source & { evidenceId: string })[]) {
  const index = new Map(sources.map(s => [s.evidenceId, s]));
  const verified = items.flatMap(value => {
    if (!value || typeof value !== 'object') return [];
    const item = value as Record<string, any>;
    const source = typeof item.evidenceId === 'string' && index.get(item.evidenceId);
    if (!source || !usableSource(source) ||
        typeof item.reportTitle !== 'string' || !item.reportTitle.trim() ||
        typeof item.marketKeyword !== 'string' || !item.marketKeyword.trim()) return [];
    return [{ item, evidence: {
      sourceArticleTitle: source.title,
      sourceArticleUrl: source.url,
      sourceArticleTimestamp: source.timestamp,
      sourceName: source.source,
    }}];
  });
  if (items.length && !verified.length) {
    throw new EvidenceError('No recommendation could be matched to a dated source in this run.');
  }
  return verified;
}
