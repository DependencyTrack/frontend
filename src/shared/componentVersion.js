import xssFilters from 'xss-filters';
import { compareVersions } from '@/shared/utils';

export function formatComponentVersion(version, latestVersion, t) {
  if (!version) {
    return '';
  }
  const text = xssFilters.inHTMLData(version);
  if (!latestVersion) {
    return text;
  }
  const comparison = compareVersions(latestVersion, version);
  if (comparison === 0) {
    return text;
  }
  const latest = xssFilters.inDoubleQuotedAttr(latestVersion);
  const [risk, title, className] =
    comparison > 0
      ? [
          t('message.outdated'),
          `Risk: Outdated component. Current version is: ${latest}`,
          'version-flag version-flag-outdated status-warning',
        ]
      : [
          t('message.unstable'),
          `Risk: Unstable component. Current stable version is: ${latest}`,
          'version-flag',
        ];
  return `<span class="${className}" data-bs-toggle="tooltip" data-bs-placement="bottom" title="${title}">${text}<span class="visually-hidden"> (${xssFilters.inHTMLData(risk)})</span></span>`;
}
