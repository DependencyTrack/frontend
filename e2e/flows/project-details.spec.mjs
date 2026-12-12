import { seed, uniqueName } from '../api.mjs';
import { test, expect, login, projectSearch } from '../test.mjs';

const PROJECT_METRICS = '**/api/v1/metrics/project/*/days/*';

test('edit a project in the details modal', async ({ page, api }) => {
  const removed = uniqueName('tag');
  const { uuid } = await api.send('PUT', '/v1/project', {
    name: uniqueName('e2e-details'),
    version: '1.0.0',
    tags: [{ name: removed }],
  });
  const description = uniqueName('description');
  const tag = uniqueName('tag');
  await login(page);
  await page.goto(`projects/${uuid}`);
  await page.getByText('View Details').click();

  const modal = page.getByRole('dialog', { name: 'Project Details' });
  await modal.getByLabel('Description').fill(description);
  await modal.getByRole('button', { name: `Remove ${removed}` }).click();
  await modal.getByPlaceholder('Add Tag').fill(tag);
  await modal.getByPlaceholder('Add Tag').press('Enter');
  await modal.getByText('Is latest version').click();
  await modal.getByRole('button', { name: 'Update' }).click();
  await expect(page.getByText('Project updated')).toBeVisible();
  await expect(modal).toBeHidden();

  await page.reload();
  await expect(page.getByRole('main').getByText(tag)).toBeVisible();
  await expect(page.getByRole('main').getByText(removed)).toBeHidden();
  await page.getByText('View Details').click();
  await expect(modal.getByLabel('Description')).toHaveValue(description);
  await expect(modal.getByLabel('Is latest version')).toBeChecked();
});

test('keep the open tab when switching version', async ({ page, api }) => {
  const name = uniqueName('e2e-versions');
  const { uuid } = await api.send('PUT', '/v1/project', {
    name,
    version: '1.0.0',
  });
  const next = await api.send('PUT', '/v1/project', {
    name,
    version: '2.0.0',
  });
  await login(page);
  await page.goto(`projects/${uuid}/findings`);
  await page.getByRole('button', { name: '1.0.0' }).click();
  await page.getByRole('menuitem', { name: '2.0.0' }).click();
  await expect(page).toHaveURL(new RegExp(`/projects/${next.uuid}/findings$`));
});

test('filter the versions to switch to', async ({ page, api }) => {
  const name = uniqueName('e2e-versions');
  const { uuid } = await api.send('PUT', '/v1/project', {
    name,
    version: '1.0.0',
  });
  await api.send('PUT', '/v1/project', { name, version: '2.0.0' });
  await api.send('PUT', '/v1/project', {
    name,
    version: '3.0.0',
    active: false,
  });
  await login(page);
  await page.goto(`projects/${uuid}`);
  await page.getByRole('button', { name: '1.0.0' }).click();
  const filter = page.getByRole('searchbox', { name: 'Filter versions' });
  await expect(filter).toBeFocused();
  await filter.fill('3.');
  await expect(page.getByRole('menuitem', { name: '3.0.0' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: '2.0.0' })).toBeHidden();

  await page.getByRole('menuitem', { name: '3.0.0' }).click();
  await page.getByRole('button', { name: '3.0.0' }).click();
  await expect(page.getByRole('menuitem', { name: '2.0.0' })).toBeVisible();
});

test('list all versions after deactivating a project', async ({
  page,
  api,
}) => {
  const name = uniqueName('e2e-versions');
  const { uuid } = await api.send('PUT', '/v1/project', {
    name,
    version: '1.0.0',
  });
  await api.send('PUT', '/v1/project', { name, version: '2.0.0' });
  await login(page);
  await page.goto(`projects/${uuid}`);
  await page.getByText('View Details').click();
  const modal = page.getByRole('dialog', { name: 'Project Details' });
  await modal.getByText('Active', { exact: true }).click();
  await modal.getByRole('button', { name: 'Update' }).click();
  await expect(page.getByText('Project updated')).toBeVisible();
  await expect(modal).toBeHidden();

  await page.getByRole('button', { name: '1.0.0' }).click();
  await expect(page.getByRole('menuitem', { name: '2.0.0' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: '1.0.0' })).toBeVisible();
});

test('delete a project from its details', async ({ page, api }) => {
  const name = uniqueName('e2e-delete');
  const { uuid } = await api.send('PUT', '/v1/project', { name });
  await login(page);
  await page.goto(`projects/${uuid}`);
  await page.getByText('View Details').click();
  await page
    .getByRole('dialog', { name: 'Project Details' })
    .getByRole('button', { name: 'Delete' })
    .click();
  await page
    .getByRole('dialog', { name: 'Confirm Project Deletion' })
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(page.getByText('Project deleted')).toBeVisible();
  await expect(page).toHaveURL(/\/projects$/);
});

test('close the delete confirmation when leaving the project', async ({
  page,
  api,
}) => {
  const name = uniqueName('e2e-delete');
  await api.send('PUT', '/v1/project', { name });
  await login(page);
  await page.goto('projects');
  await projectSearch(page, name);
  await page.getByRole('link', { name, exact: true }).click();
  await page.getByText('View Details').click();
  await page
    .getByRole('dialog', { name: 'Project Details' })
    .getByRole('button', { name: 'Delete' })
    .click();
  const confirm = page.getByRole('dialog', {
    name: 'Confirm Project Deletion',
  });
  await expect(confirm).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/projects(\?.*)?$/);
  await expect(confirm).toBeHidden();
});

test('label each severity count in the project header and explain it', async ({
  page,
  api,
}) => {
  const { uuid } = await api.send('PUT', '/v1/project', {
    name: uniqueName('e2e-severity'),
  });
  await login(page);
  await page.goto(`projects/${uuid}`);
  for (const severity of ['Critical', 'High', 'Medium', 'Low', 'Unassigned']) {
    const figure = page.getByRole('figure', { name: severity });
    await expect(figure).toHaveText(`0${severity}`);
    await figure.hover();
    await expect(
      page.getByRole('tooltip', {
        name: new RegExp(`^${severity} .*\\(excluding aliases\\)$`),
      }),
    ).toBeVisible();
  }
});

test('delete selected project properties after confirming', async ({
  page,
  api,
}) => {
  const { uuid } = await api.send('PUT', '/v1/project', {
    name: uniqueName('e2e-properties'),
  });
  const propertyName = uniqueName('property');
  await api.send('PUT', `/v1/project/${uuid}/property`, {
    groupName: 'e2e',
    propertyName,
    propertyValue: 'value',
    propertyType: 'STRING',
  });
  await login(page);
  await page.goto(`projects/${uuid}`);
  await page.getByText('View Details').click();
  await page
    .getByRole('dialog', { name: 'Project Details' })
    .getByRole('button', { name: 'Properties' })
    .click();
  const properties = page.getByRole('dialog', { name: 'Project Properties' });
  const row = properties.getByRole('row', { name: propertyName });
  await row.getByRole('checkbox').check();
  const confirm = page.getByRole('dialog', { name: 'Delete' });
  await properties.getByRole('button', { name: 'Delete' }).click();
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await expect(properties).toBeVisible();
  await expect(row).toBeVisible();

  await properties.getByRole('button', { name: 'Delete' }).click();
  await confirm.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Property deleted')).toBeVisible();
  await expect(properties).toBeVisible();
  await expect(row).toBeHidden();
});

test('keep the project details when cancelling its deletion', async ({
  page,
  api,
}) => {
  const { uuid } = await api.send('PUT', '/v1/project', {
    name: uniqueName('e2e-delete'),
  });
  const description = uniqueName('description');
  await login(page);
  await page.goto(`projects/${uuid}`);
  await page.getByText('View Details').click();
  const modal = page.getByRole('dialog', { name: 'Project Details' });
  await modal.getByLabel('Description').fill(description);
  await modal.getByRole('button', { name: 'Delete' }).click();
  await page
    .getByRole('dialog', { name: 'Confirm Project Deletion' })
    .getByRole('button', { name: 'Cancel' })
    .click();
  await expect(modal).toBeVisible();
  await expect(modal.getByLabel('Description')).toHaveValue(description);
});

test('load the findings of a project only when opening their tab', async ({
  page,
}) => {
  const { project } = seed();
  const findings = [];
  page.on('request', (req) => {
    if (req.url().includes('/api/v1/finding/project/')) findings.push(req);
  });
  await login(page);
  await page.goto(`projects/${project.uuid}`);
  await expect(
    page.getByRole('heading', { name: 'Project Vulnerabilities' }),
  ).toBeVisible();
  expect(findings).toEqual([]);

  const loaded = page.waitForRequest((req) =>
    req.url().includes('/api/v1/finding/project/'),
  );
  await page
    .getByRole('tab', { name: 'Audit Vulnerabilities', exact: true })
    .click();
  await loaded;
});

test('leave a project before its metrics have loaded', async ({ page }) => {
  const { project } = seed();
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await page.route(PROJECT_METRICS, async (route) => {
    await held;
    await route.continue().catch(() => {});
  });
  await login(page);
  const request = page.waitForRequest(PROJECT_METRICS);
  await page.goto(`projects/${project.uuid}`);
  await expect(
    page.getByRole('heading', { name: 'Project Vulnerabilities' }),
  ).toBeVisible();
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Projects' })
    .click();
  await expect(page).toHaveURL(/\/projects$/);

  release();
  await (await (await request).response())?.finished();
  // Lets the app handle the response before the problems fixture checks for page errors.
  await page.evaluate(() => {});
});

test('leave a project before it has loaded', async ({ page }) => {
  const { project } = seed();
  const projectUrl = `**/api/v1/project/${project.uuid}`;
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await page.route(projectUrl, async (route) => {
    await held;
    await route.continue().catch(() => {});
  });
  await login(page);
  const request = page.waitForRequest(projectUrl);
  await page.goto(`projects/${project.uuid}`);
  await request;
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Projects' })
    .click();
  await expect(page).toHaveURL(/\/projects$/);

  release();
  await (await (await request).response())?.finished();
  await page.evaluate(() => {});
  await expect(page).toHaveTitle('Projects - Dependency-Track');
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('open the parent of a project from the breadcrumb', async ({
  page,
  api,
}) => {
  const parent = await api.send('PUT', '/v1/project', {
    name: uniqueName('e2e-parent'),
    version: '2',
  });
  const child = await api.send('PUT', '/v1/project', {
    name: uniqueName('e2e-child'),
    version: '1',
    parent: { uuid: parent.uuid },
  });
  await login(page);
  await page.goto(`projects/${child.uuid}`);
  await page
    .getByRole('link', { name: `${parent.name} ▸ 2`, exact: true })
    .click();
  await expect(page).toHaveTitle(new RegExp(`^${parent.name} `));
  await expect(page.getByText(child.name)).toHaveCount(0);
});

test('list the children of a project that is not a collection', async ({
  page,
  api,
}) => {
  const parent = await api.send('PUT', '/v1/project', {
    name: uniqueName('e2e-parent'),
  });
  const child = await api.send('PUT', '/v1/project', {
    name: uniqueName('e2e-child'),
    parent: { uuid: parent.uuid },
  });
  await login(page);
  await page.goto(`projects/${parent.uuid}`);
  await page.getByRole('tab', { name: 'Child Projects' }).click();
  await expect(
    page.getByRole('link', { name: child.name, exact: true }),
  ).toBeVisible();

  await page.goto(`projects/${child.uuid}`);
  await expect(page).toHaveTitle(new RegExp(`^${child.name} `));
  await expect(page.getByRole('tab', { name: 'Child Projects' })).toHaveCount(
    0,
  );
});

test('hide the child projects tab when every child is inactive', async ({
  page,
  api,
}) => {
  const parent = await api.send('PUT', '/v1/project', {
    name: uniqueName('e2e-parent'),
  });
  await api.send('PUT', '/v1/project', {
    name: uniqueName('e2e-child'),
    parent: { uuid: parent.uuid },
    active: false,
  });
  await login(page);
  await page.goto(`projects/${parent.uuid}`);
  await expect(page).toHaveTitle(new RegExp(`^${parent.name} `));
  await expect(page.getByRole('tab', { name: 'Child Projects' })).toHaveCount(
    0,
  );
});
