const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';
const BASE = ALPHABET.length;

function charIndex(ch: string): number {
  const idx = ALPHABET.indexOf(ch);
  return idx === -1 ? 0 : idx;
}

/**
 * Computes a lexicographically ordered rank string strictly between
 * `beforeRank` and `afterRank` for O(1) Kanban card reordering.
 */
export function computeBoardRank(
  beforeRank?: string | null,
  afterRank?: string | null,
): string {
  const prev = beforeRank && beforeRank.length > 0 ? beforeRank : '';
  const next = afterRank && afterRank.length > 0 ? afterRank : '';

  if (!prev && !next) {
    return 'n';
  }

  let prefix = '';
  const maxLen = Math.max(prev.length, next.length) + 1;

  for (let i = 0; i < maxLen; i++) {
    const lo = i < prev.length ? charIndex(prev[i]) : 0;
    const hi = i < next.length ? charIndex(next[i]) : BASE - 1;

    if (lo === hi) {
      prefix += ALPHABET[lo];
      continue;
    }

    if (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      return prefix + ALPHABET[mid];
    }

    // Adjacent characters (hi - lo === 1): take `lo` and continue with tail
    prefix += ALPHABET[lo];
    if (!next) {
      // No upper bound: step up from `prev` tail
      const nextLo = i + 1 < prev.length ? charIndex(prev[i + 1]) : 0;
      const mid = Math.floor((nextLo + BASE - 1) / 2);
      return prefix + ALPHABET[Math.max(mid, nextLo + 1 < BASE ? nextLo + 1 : nextLo)];
    }
    return prefix + 'n';
  }

  return `${prev}n`;
}
