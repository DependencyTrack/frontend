export function formatEpss(score, percentile, t, locale) {
  if (!Number.isFinite(score)) {
    return null;
  }
  const formattedScore = score.toLocaleString(locale, {
    style: 'percent',
    maximumFractionDigits: 2,
  });
  if (!Number.isFinite(percentile)) {
    return { score: formattedScore, percentile: null };
  }
  return {
    score: formattedScore,
    percentile: {
      short: t('message.epss_percentile_short', {
        percentile: percentileRank(percentile),
      }),
      long: t('message.epss_percentile_rank', {
        percentile: formatEpssPercentile(percentile),
      }),
    },
  };
}

// Ordinal suffixes are English-only, so a translation of epss_percentile_rank still gets "90th".
export function formatEpssPercentile(percentile) {
  const suffixes = { one: 'st', two: 'nd', few: 'rd', other: 'th' };
  const value = percentileRank(percentile);
  const ordinal = new Intl.PluralRules('en', { type: 'ordinal' }).select(value);
  return value + suffixes[ordinal];
}

function percentileRank(percentile) {
  // 0.29 * 100 is 28.999...
  return Math.floor(percentile * 100 + 1e-9);
}

// The API compares exact decimals, so 0.07 / 100 = 0.0007000000000000001 would exclude a score of 0.0007.
export function percentToFraction(percent) {
  return percent == null ? null : Number((percent / 100).toPrecision(15));
}
