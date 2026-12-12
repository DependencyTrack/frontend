import { uniqueName } from '../api.mjs';
import {
  test,
  expect,
  login,
  search,
  filter,
  expressionErrors,
  pickOption,
  selectRow,
} from '../test.mjs';

test('create a license group', async ({ page }) => {
  const name = uniqueName('e2e-license-group');
  await login(page);
  await page.goto('policy/licenseGroups');
  await page.getByRole('button', { name: 'Create License Group' }).click();
  const modal = page.getByRole('dialog', { name: 'Create License Group' });
  await modal.getByLabel('Name').fill(name);
  await modal.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByText('License group created')).toBeVisible();
  await expect(modal).toBeHidden();

  await search(page, name);
  await expect(page.getByRole('cell', { name, exact: true })).toBeVisible();
});

test('add a license to a license group in its row details', async ({
  page,
  api,
}) => {
  const group = uniqueName('e2e-license-group');
  await api.send('PUT', '/v1/licenseGroup', { name: group });

  await login(page);
  await page.goto('policy/licenseGroups');
  await search(page, group);
  await page.getByRole('cell', { name: group, exact: true }).click();
  // The add button is an icon without an accessible name.
  await page.locator('.expanded-row .fa-plus-square').click();
  const modal = page.getByRole('dialog', { name: 'Select License' });
  await filter(modal, '0BSD');
  await selectRow(modal, 'BSD Zero Clause License');
  await modal.getByRole('button', { name: 'Select' }).click();
  await expect(modal).toBeHidden();
  await expect(
    page.getByText('Updated', { exact: true }).filter({ visible: true }),
  ).toBeVisible();

  await page.reload();
  await search(page, group);
  await page.getByRole('cell', { name: group, exact: true }).click();
  await expect(page.getByRole('link', { name: '0BSD' })).toBeVisible();
});

test('create a policy', async ({ page }) => {
  const name = uniqueName('e2e-policy');
  await login(page);
  await page.goto('policy/policies');
  await page.getByRole('button', { name: 'Create Policy' }).click();
  const modal = page.getByRole('dialog', { name: 'Create Policy' });
  await modal.getByLabel('Name').fill(name);
  await modal.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByText('Policy created')).toBeVisible();
  await expect(modal).toBeHidden();

  await search(page, name);
  await expect(page.getByRole('cell', { name })).toBeVisible();
});

test('limit a policy to a project in its row details', async ({
  page,
  api,
}) => {
  const policy = uniqueName('e2e-policy');
  const project = uniqueName('e2e-project');
  await api.send('PUT', '/v1/policy', {
    name: policy,
    operator: 'ANY',
    violationState: 'INFO',
  });
  await api.send('PUT', '/v1/project', { name: project });

  await login(page);
  await page.goto('policy/policies');
  await search(page, policy);
  await page.getByRole('cell', { name: policy }).click();
  await page.getByRole('button', { name: 'Limit To' }).click();
  // The add button is an icon without an accessible name.
  await page.locator('#projectLimitsList .fa-plus-square').click();
  const modal = page.getByRole('dialog', { name: 'Select Project' });
  await search(page, project, modal);
  await selectRow(modal, project);
  await modal.getByRole('button', { name: 'Select' }).click();
  await expect(
    page.getByText('Updated', { exact: true }).filter({ visible: true }),
  ).toBeVisible();

  // A reload would keep the search text in the URL, which fails on a redundant navigation.
  await page.goto('policy/policies');
  await search(page, policy);
  await page.getByRole('cell', { name: policy }).click();
  await page.getByRole('button', { name: 'Limit To' }).click();
  await expect(page.getByText(project)).toBeVisible();
});

test('show why an expression condition cannot be added', async ({
  page,
  api,
  problems,
}) => {
  problems.allow(/^PUT \/api\/v1\/policy\/.*\/condition 400$/);
  const policy = uniqueName('e2e-policy');
  await api.send('PUT', '/v1/policy', {
    name: policy,
    operator: 'ANY',
    violationState: 'INFO',
  });

  await login(page);
  await page.goto('policy/policies');
  await search(page, policy);
  await page.getByRole('cell', { name: policy }).click();
  // The add button is an icon without an accessible name.
  await page.locator('.expanded-row .fa-plus-square').first().click();
  await page.getByLabel('Subject').selectOption({ label: 'Expression' });
  await page
    .getByLabel('Violation Type')
    .selectOption({ label: 'Operational' });
  const editor = page
    .getByRole('group', { name: 'Conditions' })
    .getByRole('textbox');
  await editor.fill('component.name.size()');
  await page.getByRole('button', { name: 'Update' }).click();

  await expect(await expressionErrors(editor)).toContainText(
    'Expression must return bool or string, but returns int',
  );
});

test('show the conditions of a policy in its row details', async ({
  page,
  api,
}) => {
  const policy = uniqueName('e2e-policy');
  const { uuid } = await api.send('PUT', '/v1/policy', {
    name: policy,
    operator: 'ANY',
    violationState: 'INFO',
  });
  await api.send('PUT', `/v1/policy/${uuid}/condition`, {
    subject: 'PACKAGE_URL',
    operator: 'MATCHES',
    value: 'pkg:maven/com.example/e2e',
  });

  await login(page);
  await page.goto('policy/policies');
  await search(page, policy);
  await page.getByRole('cell', { name: policy }).click();
  await expect(page.getByLabel('Subject')).toHaveValue('PACKAGE_URL');
  await expect(page.getByLabel('Value')).toHaveValue(
    'pkg:maven/com.example/e2e',
  );
});

test('show the conditions of a policy read-only to a user who may only read policies', async ({
  page,
  api,
}) => {
  const policy = uniqueName('e2e-policy');
  const { uuid } = await api.send('PUT', '/v1/policy', {
    name: policy,
    operator: 'ANY',
    violationState: 'INFO',
  });
  await api.send('PUT', `/v1/policy/${uuid}/condition`, {
    subject: 'PACKAGE_URL',
    operator: 'MATCHES',
    value: 'pkg:maven/com.example/e2e',
  });
  const username = uniqueName('e2e-user');
  await api.send('PUT', '/v1/user/managed', {
    username,
    fullname: username,
    email: `${username}@example.com`,
    newPassword: 'password',
    confirmPassword: 'password',
  });
  for (const permission of ['VIEW_PORTFOLIO', 'POLICY_MANAGEMENT_READ']) {
    await api.send('POST', `/v1/permission/${permission}/user/${username}`);
  }

  await login(page, username, 'password');
  await page.goto('policy/policies');
  await search(page, policy);
  await page.getByRole('cell', { name: policy }).click();
  const subject = page.getByLabel('Subject');
  const value = page.getByLabel('Value');
  await expect(subject).toBeVisible();
  await expect(subject).toHaveValue('PACKAGE_URL');
  await expect(subject).toBeDisabled();
  await expect(value).toBeVisible();
  await expect(value).toHaveValue('pkg:maven/com.example/e2e');
  await expect(value).toBeDisabled();
  await expect(
    page.getByRole('group', { name: 'Conditions' }).getByRole('button'),
  ).toHaveCount(0);
});

test('show the fields of a policy read-only to a user who may only read policies', async ({
  page,
  api,
}) => {
  const policy = uniqueName('e2e-policy');
  const project = uniqueName('e2e-project');
  const tag = uniqueName('e2e-tag');
  const { uuid } = await api.send('PUT', '/v1/policy', {
    name: policy,
    operator: 'ANY',
    violationState: 'INFO',
  });
  const { uuid: projectUuid } = await api.send('PUT', '/v1/project', {
    name: project,
    tags: [{ name: tag }],
  });
  await api.send('POST', `/v1/policy/${uuid}/project/${projectUuid}`);
  await api.send('POST', `/v1/tag/${tag}/policy`, [uuid]);
  const username = uniqueName('e2e-user');
  await api.send('PUT', '/v1/user/managed', {
    username,
    fullname: username,
    email: `${username}@example.com`,
    newPassword: 'password',
    confirmPassword: 'password',
  });
  for (const permission of ['VIEW_PORTFOLIO', 'POLICY_MANAGEMENT_READ']) {
    await api.send('POST', `/v1/permission/${permission}/user/${username}`);
  }

  await login(page, username, 'password');
  await page.goto('policy/policies');
  await search(page, policy);
  await page.getByRole('cell', { name: policy }).click();
  await page.getByRole('button', { name: 'Limit To' }).click();
  for (const label of [
    'Name',
    'Operator',
    'Violation State',
    'Include children of projects',
    'Limit to project versions marked as latest',
    'Exclude selected tags',
  ]) {
    const field = page
      .getByLabel(label, { exact: true })
      .filter({ visible: true });
    await expect(field).toBeVisible();
    await expect(field).toBeDisabled();
  }
  for (const [list, name] of [
    ['Limit to projects', project],
    ['Limit to tags', tag],
  ]) {
    const group = page.getByRole('group', { name: list });
    await expect(group.getByText(name)).toBeVisible();
    await expect(group.getByRole('button')).toHaveCount(0);
  }
});

test('ignore the save shortcut in a read-only expression condition', async ({
  page,
  api,
}) => {
  const policy = uniqueName('e2e-policy');
  const { uuid } = await api.send('PUT', '/v1/policy', {
    name: policy,
    operator: 'ANY',
    violationState: 'INFO',
  });
  await api.send('PUT', `/v1/policy/${uuid}/condition`, {
    subject: 'EXPRESSION',
    operator: 'MATCHES',
    value: 'component.name == "e2e"',
    violationType: 'OPERATIONAL',
  });
  const username = uniqueName('e2e-user');
  await api.send('PUT', '/v1/user/managed', {
    username,
    fullname: username,
    email: `${username}@example.com`,
    newPassword: 'password',
    confirmPassword: 'password',
  });
  for (const permission of ['VIEW_PORTFOLIO', 'POLICY_MANAGEMENT_READ']) {
    await api.send('POST', `/v1/permission/${permission}/user/${username}`);
  }

  await login(page, username, 'password');
  await page.goto('policy/policies');
  await search(page, policy);
  await page.getByRole('cell', { name: policy }).click();
  const editor = page
    .getByRole('group', { name: 'Conditions' })
    .getByRole('textbox');
  await expect(editor).toHaveText('component.name == "e2e"');
  await editor.click();
  await expect(editor).not.toBeFocused();
  await editor.press('ControlOrMeta+s');
  await expect(page.getByText('No changes to save')).toBeHidden();
});

test('search the license of a license condition', async ({ page, api }) => {
  const policy = uniqueName('e2e-policy');
  const { uuid } = await api.send('PUT', '/v1/policy', {
    name: policy,
    operator: 'ANY',
    violationState: 'INFO',
  });
  const licenses = await api.get('/v1/license/concise');
  const apache = licenses.find((l) => l.licenseId === 'Apache-2.0');

  await login(page);
  await page.goto('policy/policies');
  await search(page, policy);
  await page.getByRole('cell', { name: policy }).click();
  // The add button is an icon without an accessible name.
  await page.locator('.expanded-row .fa-plus-square').first().click();
  await page.getByLabel('Subject').selectOption({ label: 'License' });
  await page
    .getByRole('group', { name: 'Conditions' })
    .getByLabel('Operator')
    .selectOption({ label: 'is' });
  await pickOption(page, 'Value', apache.name);
  await page.getByRole('button', { name: 'Update' }).click();
  await expect(
    page.getByText('Updated', { exact: true }).filter({ visible: true }),
  ).toBeVisible();

  const { policyConditions } = await api.get(`/v1/policy/${uuid}`);
  expect(policyConditions).toMatchObject([
    { subject: 'LICENSE', value: apache.uuid },
  ]);
});
