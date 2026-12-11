// The API server rejects larger explicit selections; a filter selects any number of projects.
export const MAX_SELECTED_PROJECTS = 1000;

export const SBOM_EXPORT_FORMATS = ['JSON', 'XML', 'CSV'];

// CSV exports hold a combined table of components, without a CycloneDX version or VDR variant.
export function isCycloneDxFormat(format) {
  return format !== 'CSV';
}

// Keys of the export's project filter by type. Same names as the filter parameters of GET /api/v2/projects.
const STRING_KEYS = [
  'name_contains',
  'version_contains',
  'parent_uuid',
  'ancestor_uuid',
  'state',
];
const ARRAY_KEYS = ['tags_all', 'teams_any', 'classifier'];
const BOOLEAN_KEYS = ['only_root', 'is_latest'];
const TIMESTAMP_KEYS = ['last_bom_import_since', 'last_bom_import_before'];

/**
 * Maps filter parameters of GET /api/v2/projects to the project filter of an SBOM export.
 * Drops parameters that select no projects, such as sorting and paging, and empty values.
 */
export function toSbomExportFilter(params) {
  const filter = {};
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined || value === null || value === '') {
      continue;
    }
    if (STRING_KEYS.includes(key)) {
      filter[key] = String(value);
    } else if (ARRAY_KEYS.includes(key)) {
      const values = [value].flat().filter((v) => v != null && v !== '');
      if (values.length > 0) {
        filter[key] = values.map(String);
      }
    } else if (BOOLEAN_KEYS.includes(key)) {
      if (value === true || value === 'true') {
        filter[key] = true;
      } else if (value === false || value === 'false') {
        filter[key] = false;
      }
    } else if (TIMESTAMP_KEYS.includes(key)) {
      const millis = Number(value);
      if (Number.isFinite(millis)) {
        filter[key] = millis;
      }
    }
  }
  return filter;
}

/**
 * Builds the body of POST /api/v2/sbom-exports.
 * Selects the given projects, or the projects matching the filter when projectUuids is null.
 * Omits specVersion when null, so the API server's default applies, and for CSV, which has none.
 */
export function buildCreateSbomExportRequest({
  projectUuids,
  filter,
  variant,
  format,
  specVersion,
}) {
  const body = projectUuids
    ? { project_uuids: [...new Set(projectUuids)] }
    : { filter: { ...filter } };
  body.variant = variant;
  body.format = format;
  if (specVersion && isCycloneDxFormat(format)) {
    body.spec_version = specVersion;
  }
  return body;
}

export function isInProgress(status) {
  return status === 'QUEUED' || status === 'RUNNING';
}

export function hasContent(status) {
  return status === 'COMPLETED' || status === 'COMPLETED_WITH_ERRORS';
}

export function variantLabels(t) {
  return {
    INVENTORY: t('message.inventory'),
    INVENTORY_WITH_VULNERABILITIES: t('message.inventory_with_vulnerabilities'),
    VDR: t('message.vdr'),
  };
}
