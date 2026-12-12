import { seed } from '../api.mjs';
import {
  test,
  expect,
  login,
  search,
  auditSearch,
  componentSearch,
} from '../test.mjs';

const LATEST = '99.0';

// Like the API, which returns package metadata only when the request expands it.
function expandedPackageMetadata(json, url) {
  if (!url.searchParams.getAll('expand').includes('package_metadata')) return;
  for (const item of json.items) {
    item.package_metadata = { latest_version: LATEST };
  }
}

const views = {
  'project findings': {
    api: (url) => url.pathname.includes('/api/v1/finding/project/'),
    patch: (findings) => {
      for (const finding of findings) finding.component.latestVersion = LATEST;
    },
    open: async (page, { project, vulnId }) => {
      await page.goto(`projects/${project.uuid}/findings`);
      await search(page, vulnId);
    },
  },
  'occurrences audit': {
    api: (url) => url.pathname.endsWith('/api/v1/finding'),
    patch: (findings) => {
      for (const finding of findings) finding.component.latestVersion = LATEST;
    },
    open: async (page, { vulnId }) => {
      await page.goto('vulnerabilityAudit/occurrences');
      await auditSearch(page, vulnId);
    },
  },
  'project components': {
    api: (url) => /\/api\/v2\/projects\/[^/]+\/components$/.test(url.pathname),
    patch: expandedPackageMetadata,
    open: async (page, { project }) => {
      await page.goto(`projects/${project.uuid}/components`);
    },
  },
  'component search': {
    api: (url) => url.pathname.endsWith('/api/v2/components'),
    patch: expandedPackageMetadata,
    open: async (page) => {
      await page.goto('components');
      await componentSearch(page, 'jackson-databind');
    },
  },
};

for (const [view, { api, patch, open }] of Object.entries(views)) {
  test(`show an outdated component version next to its name in the ${view}`, async ({
    page,
  }) => {
    await page.route(api, async (route) => {
      const response = await route.fetch();
      const json = await response.json();
      patch(json, new URL(route.request().url()));
      await route.fulfill({ response, json });
    });
    await login(page);
    await open(page, seed());
    await expect(
      page
        .getByRole('cell', { name: /jackson-databind.*2\.13\.2\.2.*outdated/i })
        .first(),
    ).toBeVisible();
  });
}

test('show hostile component and project values as text', async ({ page }) => {
  const tag = '<img src=x onerror=alert(1)>';
  const attribute = '" onmouseover="alert(1)';
  await page.route(views['component search'].api, async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    Object.assign(json.items[0], {
      name: `${tag}e2e-hostile`,
      version: tag,
      package_metadata: { latest_version: attribute },
    });
    Object.assign(json.items[0].project, { name: tag, version: tag });
    await route.fulfill({ response, json });
  });
  await login(page);
  await page.goto('components');
  await componentSearch(page, 'jackson-databind');
  const row = page.getByRole('row').filter({ hasText: 'e2e-hostile' });
  await expect(row).toContainText(`${tag}e2e-hostile ${tag}`);
  await expect(row).toContainText(`${tag} ${tag}`);
  await expect(row.locator('img, [onmouseover], [onerror]')).toHaveCount(0);
});
