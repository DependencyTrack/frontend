import xssFilters from 'xss-filters';
import i18n from '@/i18n';
import { dependencyGraphLink } from '@/shared/dependencyGraphLink';
import { compareVersions } from '@/shared/utils';

function formatVersion(version, latestVersion) {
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
          i18n.global.t('message.outdated'),
          `Risk: Outdated component. Current version is: ${latest}`,
          'version-flag version-flag-outdated status-warning',
        ]
      : [
          i18n.global.t('message.unstable'),
          `Risk: Unstable component. Current stable version is: ${latest}`,
          'version-flag',
        ];
  return `<span class="${className}" data-bs-toggle="tooltip" data-bs-placement="bottom" title="${title}">${text}<span class="visually-hidden"> (${xssFilters.inHTMLData(risk)})</span></span>`;
}

function link(router, route, text) {
  const { href } = router.resolve(route);
  return `<a href="${xssFilters.inDoubleQuotedAttr(href)}">${xssFilters.inHTMLData(text)}</a>`;
}

function withVersion(html, versionHtml) {
  return versionHtml ? `${html} ${versionHtml}` : html;
}

export function componentCell(
  router,
  { projectUuid, uuid, name, version, latestVersion },
) {
  return (
    dependencyGraphLink(router, projectUuid, uuid) +
    ' ' +
    withVersion(
      link(router, { name: 'Component', params: { uuid } }, name),
      formatVersion(version, latestVersion),
    )
  );
}

export function projectCell(router, { uuid, name, version }) {
  return withVersion(
    link(router, { name: 'Project', params: { uuid } }, name),
    version ? xssFilters.inHTMLData(version) : '',
  );
}
