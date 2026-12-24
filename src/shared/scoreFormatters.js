import xssFilters from 'xss-filters';
import { formatEpss } from './epss';

export function formatCvssScore(value) {
  return Number.isFinite(value) ? value.toFixed(1) : null;
}

export function formatEpssCell(value, percentile, t, locale) {
  const epss = formatEpss(value, percentile, t, locale);
  if (epss == null) {
    return null;
  }
  const score = xssFilters.inHTMLData(epss.score);
  if (epss.percentile == null) {
    return score;
  }
  const short = xssFilters.inHTMLData(epss.percentile.short);
  const long = xssFilters.inHTMLData(epss.percentile.long);
  const title = xssFilters.inDoubleQuotedAttr(epss.percentile.long);
  return `${score} <span data-bs-toggle="tooltip" data-bs-placement="bottom" title="${title}" aria-hidden="true">(${short})</span><span class="visually-hidden">(${long})</span>`;
}
