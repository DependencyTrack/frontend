import xssFilters from 'xss-filters';
import i18n from '@/i18n';

export function dependencyGraphLink(router, projectUuid, componentUuids) {
  const { href } = router.resolve({
    name: 'Dependency Graph Component Lookup',
    params: { uuid: projectUuid, componentUuids },
  });
  const title = xssFilters.inDoubleQuotedAttr(
    i18n.global.t('message.show_in_dependency_graph'),
  );
  return `<a href="${xssFilters.inDoubleQuotedAttr(href)}" style="float: right" data-bs-toggle="tooltip" data-bs-placement="bottom" title="${title}"><i class="fa fa-diagram-project" aria-hidden="true"></i></a>`;
}
