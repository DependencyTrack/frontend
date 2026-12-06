import { describe, expect, it } from 'vitest';
import {
  buildCreateSbomExportRequest,
  hasContent,
  isInProgress,
  toSbomExportFilter,
} from './sbomExports';

describe('toSbomExportFilter', () => {
  it('maps every filter of the project list with its type', () => {
    expect(
      toSbomExportFilter({
        name_contains: 'acme',
        version_contains: '1.',
        tags_all: ['a', 'b'],
        teams_any: ['team'],
        classifier: ['APPLICATION', 'LIBRARY'],
        ancestor_uuid: 'c5c5e1d9-9bd5-4e2c-9f07-7c0e1d3e1a6d',
        state: 'ACTIVE',
        is_latest: true,
        last_bom_import_since: 1700000000000,
        last_bom_import_before: 1800000000000,
      }),
    ).toEqual({
      name_contains: 'acme',
      version_contains: '1.',
      tags_all: ['a', 'b'],
      teams_any: ['team'],
      classifier: ['APPLICATION', 'LIBRARY'],
      ancestor_uuid: 'c5c5e1d9-9bd5-4e2c-9f07-7c0e1d3e1a6d',
      state: 'ACTIVE',
      is_latest: true,
      last_bom_import_since: 1700000000000,
      last_bom_import_before: 1800000000000,
    });
  });

  it('keeps the tree filters when given', () => {
    expect(toSbomExportFilter({ parent_uuid: 'p', only_root: true })).toEqual({
      parent_uuid: 'p',
      only_root: true,
    });
  });

  it('converts values as they come from a URL', () => {
    expect(
      toSbomExportFilter({
        tags_all: 'single',
        is_latest: 'true',
        only_root: 'false',
        last_bom_import_since: '1700000000000',
      }),
    ).toEqual({
      tags_all: ['single'],
      is_latest: true,
      only_root: false,
      last_bom_import_since: 1700000000000,
    });
  });

  it('drops empty values', () => {
    expect(
      toSbomExportFilter({
        name_contains: '',
        version_contains: null,
        tags_all: [],
        classifier: [null, ''],
        is_latest: undefined,
        last_bom_import_before: 'not a number',
      }),
    ).toEqual({});
  });

  it('drops parameters that do not filter projects', () => {
    expect(
      toSbomExportFilter({
        name_contains: 'acme',
        sort_by: 'name',
        sort_direction: 'ASC',
        limit: 10,
        page_token: 'token',
        expand: ['metrics'],
      }),
    ).toEqual({ name_contains: 'acme' });
  });

  it('selects the whole portfolio without parameters', () => {
    expect(toSbomExportFilter({})).toEqual({});
    expect(toSbomExportFilter(undefined)).toEqual({});
  });

  it('does not share arrays with its input', () => {
    const params = { tags_all: ['a'] };
    const filter = toSbomExportFilter(params);
    params.tags_all.push('b');
    expect(filter.tags_all).toEqual(['a']);
  });
});

describe('buildCreateSbomExportRequest', () => {
  const options = { variant: 'VDR', format: 'XML', specVersion: '1.6' };

  it('selects projects by UUID', () => {
    expect(
      buildCreateSbomExportRequest({
        ...options,
        projectUuids: ['a', 'b', 'a'],
        filter: { name_contains: 'ignored' },
      }),
    ).toEqual({
      project_uuids: ['a', 'b'],
      variant: 'VDR',
      format: 'XML',
      spec_version: '1.6',
    });
  });

  it('selects projects by filter', () => {
    expect(
      buildCreateSbomExportRequest({
        ...options,
        projectUuids: null,
        filter: { name_contains: 'acme' },
      }),
    ).toEqual({
      filter: { name_contains: 'acme' },
      variant: 'VDR',
      format: 'XML',
      spec_version: '1.6',
    });
  });

  it('sends an empty filter to select the whole portfolio', () => {
    expect(
      buildCreateSbomExportRequest({ ...options, projectUuids: null }),
    ).toMatchObject({ filter: {} });
  });

  it('sends no version for CSV', () => {
    const body = buildCreateSbomExportRequest({
      ...options,
      variant: 'INVENTORY',
      format: 'CSV',
      projectUuids: ['a'],
    });
    expect(body).toEqual({
      project_uuids: ['a'],
      variant: 'INVENTORY',
      format: 'CSV',
    });
  });

  it('leaves the default version to the API server', () => {
    const body = buildCreateSbomExportRequest({
      ...options,
      specVersion: null,
      projectUuids: ['a'],
    });
    expect(body).not.toHaveProperty('spec_version');
  });
});

describe('status', () => {
  it.each([
    ['QUEUED', true, false],
    ['RUNNING', true, false],
    ['COMPLETED', false, true],
    ['COMPLETED_WITH_ERRORS', false, true],
    ['FAILED', false, false],
  ])('%s is in progress: %s, has content: %s', (status, running, content) => {
    expect(isInProgress(status)).toBe(running);
    expect(hasContent(status)).toBe(content);
  });
});
