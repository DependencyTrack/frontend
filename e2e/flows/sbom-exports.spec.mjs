import { readFile } from 'node:fs/promises';
import { uniqueName } from '../api.mjs';
import { test, expect, login, projectSearch } from '../test.mjs';

// A user can have only one export queued or running, and the API server runs one export at a time.
test.describe.configure({ mode: 'default', timeout: 120_000 });

test.beforeEach(({ api }) => deleteAllExports(api));

test('export the SBOMs of selected projects', async ({ page, api }) => {
  const prefix = uniqueName('e2e-export');
  const [first, second, unselected] = ['a', 'b', 'c'].map(
    (suffix) => `${prefix}-${suffix}`,
  );
  await Promise.all(
    [first, second, unselected].map((name) =>
      api.send('PUT', '/v1/project', { name, version: '1.0.0' }),
    ),
  );

  await login(page);
  await page.goto('projects');
  await projectSearch(page, prefix);
  await page
    .getByRole('checkbox', { name: `Select ${first} 1.0.0`, exact: true })
    .check();
  await page
    .getByRole('checkbox', { name: `Select ${second} 1.0.0`, exact: true })
    .check();
  await page.getByRole('button', { name: 'Export SBOMs' }).click();
  const dialog = page.getByRole('dialog', { name: 'Export SBOMs' });
  await expect(
    dialog.getByRole('radio', { name: 'Selected projects (2)' }),
  ).toBeChecked();
  await dialog.getByRole('combobox', { name: 'Format' }).selectOption('XML');
  await dialog
    .getByRole('combobox', { name: 'CycloneDX Version' })
    .selectOption('1.4');
  await dialog.getByRole('button', { name: 'Export', exact: true }).click();

  await expect(page.getByText('SBOM export started')).toBeVisible();
  await expect(page).toHaveURL(/\/sbom-exports$/);
  const row = exportRow(page);
  await expect(row).toContainText('Inventory');
  await expect(row).toContainText('XML');
  await expect(row).toContainText('1.4');
  await expectCompleted(row);
  await expect(row).toContainText('2 / 2');

  const downloaded = page.waitForEvent('download');
  await row.getByRole('button', { name: 'Download' }).click();
  const download = await downloaded;
  expect(download.suggestedFilename()).toMatch(/\.zip$/);
  const content = await readFile(await download.path());
  // The signature of a ZIP archive.
  expect(content.subarray(0, 2).toString()).toBe('PK');
});

test('export the SBOMs of the projects matching the filters', async ({
  page,
  api,
}) => {
  const prefix = uniqueName('e2e-export-filter');
  await Promise.all(
    ['a', 'b'].map((suffix) =>
      api.send('PUT', '/v1/project', { name: `${prefix}-${suffix}` }),
    ),
  );

  await login(page);
  await page.goto('projects');
  await projectSearch(page, prefix);
  await page.getByRole('button', { name: 'Export SBOMs' }).click();
  const dialog = page.getByRole('dialog', { name: 'Export SBOMs' });
  await expect(
    dialog.getByRole('radio', { name: 'Selected projects (0)' }),
  ).toBeDisabled();
  await expect(
    dialog.getByRole('radio', {
      name: 'All projects matching the current filters (2)',
    }),
  ).toBeChecked();
  await dialog
    .getByRole('combobox', { name: 'Type' })
    .selectOption('Inventory with Vulnerabilities');
  const created = page.waitForRequest(
    (req) =>
      req.method() === 'POST' &&
      new URL(req.url()).pathname === '/api/v2/sbom-exports',
  );
  await dialog.getByRole('button', { name: 'Export', exact: true }).click();
  expect((await created).postDataJSON()).toEqual({
    filter: { name_contains: prefix, state: 'ACTIVE' },
    variant: 'INVENTORY_WITH_VULNERABILITIES',
    format: 'JSON',
  });

  await expect(page).toHaveURL(/\/sbom-exports$/);
  const row = exportRow(page);
  await expect(row).toContainText('Inventory with Vulnerabilities');
  await expectCompleted(row);
  await expect(row).toContainText('2 / 2');
});

test('export the components of selected projects as CSV', async ({
  page,
  api,
}) => {
  const name = uniqueName('e2e-export-csv');
  await api.send('PUT', '/v1/project', { name, version: '1.0.0' });

  await login(page);
  await page.goto('projects');
  await projectSearch(page, name);
  await page
    .getByRole('checkbox', { name: `Select ${name} 1.0.0`, exact: true })
    .check();
  await page.getByRole('button', { name: 'Export SBOMs' }).click();
  const dialog = page.getByRole('dialog', { name: 'Export SBOMs' });
  const type = dialog.getByRole('combobox', { name: 'Type' });
  await type.selectOption('VDR');
  await dialog.getByRole('combobox', { name: 'Format' }).selectOption('CSV');
  // CSV has neither a CycloneDX version nor the VDR type.
  await expect(
    dialog.getByRole('combobox', { name: 'CycloneDX Version' }),
  ).toBeHidden();
  await expect(type).toHaveValue('INVENTORY_WITH_VULNERABILITIES');
  await expect(type.getByRole('option', { name: 'VDR' })).toHaveCount(0);
  await expect(
    dialog.getByText(
      'One components.csv with a row per component of every project',
    ),
  ).toBeVisible();
  const created = page.waitForRequest(
    (req) =>
      req.method() === 'POST' &&
      new URL(req.url()).pathname === '/api/v2/sbom-exports',
  );
  await dialog.getByRole('button', { name: 'Export', exact: true }).click();
  expect((await created).postDataJSON()).toEqual({
    project_uuids: [expect.any(String)],
    variant: 'INVENTORY_WITH_VULNERABILITIES',
    format: 'CSV',
  });

  await expect(page).toHaveURL(/\/sbom-exports$/);
  const row = exportRow(page);
  await expect(row).toContainText('CSV');
  await expectCompleted(row);

  const downloaded = page.waitForEvent('download');
  await row.getByRole('button', { name: 'Download' }).click();
  const content = await readFile(await (await downloaded).path());
  // Entry names are stored uncompressed in a ZIP archive.
  expect(content.includes('components.csv')).toBe(true);
  expect(content.includes('manifest.json')).toBe(true);
  expect(content.includes('sboms/')).toBe(false);
});

test('delete an SBOM export', async ({ page, api, problems }) => {
  // The page may still be polling the export when it is deleted.
  problems.allow(/^GET \/api\/v2\/sbom-exports\/[0-9a-f-]+ 404$/);
  const project = await api.send('PUT', '/v1/project', {
    name: uniqueName('e2e-export-delete'),
  });
  await api.send('POST', '/v2/sbom-exports', {
    project_uuids: [project.uuid],
  });

  await login(page);
  await page.goto('sbom-exports');
  await exportRow(page).getByRole('button', { name: 'Delete' }).click();
  await page
    .getByRole('dialog', { name: 'Delete' })
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(page.getByText('SBOM export deleted')).toBeVisible();
  await expect(page.getByText(/^No SBOM exports yet/)).toBeVisible();
  expect((await api.get('/v2/sbom-exports')).items).toEqual([]);
});

// Exports are listed newest first, and each test starts without any.
function exportRow(page) {
  return page
    .getByRole('main')
    .getByRole('row')
    .filter({ has: page.getByRole('cell') })
    .first();
}

async function expectCompleted(row) {
  // Exports wait for BOM processing of other tests, and the page polls every five seconds.
  await expect(row.getByText('Completed', { exact: true })).toBeVisible({
    timeout: 90_000,
  });
}

async function deleteAllExports(api) {
  for (;;) {
    const { items } = await api.get('/v2/sbom-exports');
    if (items.length === 0) {
      return;
    }
    await Promise.all(
      items.map(({ uuid }) => api.send('DELETE', `/v2/sbom-exports/${uuid}`)),
    );
  }
}
