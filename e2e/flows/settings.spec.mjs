import { uniqueName } from '../api.mjs';
import { test, expect, login } from '../test.mjs';

const property = { groupName: 'general', propertyName: 'badge.enabled' };

// BOM Formats saves all of its settings at once, so its tests must not run in parallel.
test.describe.configure({ mode: 'default' });

test('change and save a setting that uses a switch', async ({ page, api }) => {
  const original = await badgesEnabled(api);
  // The switch shows off until the config has loaded, so start from on to know when it has.
  await setBadgesEnabled(api, 'true');
  try {
    await login(page);
    await page.goto('admin/configuration/general');
    const label = 'Enable unauthenticated SVG badge access';
    const badges = page.getByLabel(label);
    await expect(badges).toBeChecked();
    await badges.uncheck();
    await expect(badges).not.toBeChecked();
    await page.getByRole('button', { name: 'Update' }).click();
    await expect(page.getByText('Configuration saved')).toBeVisible();
    expect(await badgesEnabled(api)).toBe('false');
  } finally {
    await setBadgesEnabled(api, original);
  }
});

test('explain why a risk score weight is invalid', async ({ page }) => {
  await login(page);
  await page.goto('admin/configuration/riskscore');
  const critical = page.getByRole('spinbutton', { name: 'Critical' });
  await critical.fill('11');
  await expect(
    page.getByText('Critical (default: 10) value should be under 10'),
  ).toBeVisible();
  await critical.fill('');
  await expect(
    page.getByText('Critical (default: 10) is required'),
  ).toBeVisible();
});

test('validate only the BOMs of projects with a tag', async ({ page, api }) => {
  const properties = await api.get('/v1/configProperty');
  const original = properties.filter((p) =>
    ['bom.validation.mode', 'bom.validation.tags.inclusive'].includes(
      p.propertyName,
    ),
  );
  const tag = uniqueName('tag');
  try {
    await login(page);
    await page.goto('admin/configuration/bomFormats');
    await page.getByText('Enabled for tags').click();
    await page.getByPlaceholder('Add Tag').first().fill(tag);
    await page.getByPlaceholder('Add Tag').first().press('Enter');
    await page.getByRole('button', { name: 'Update' }).click();
    await expect(page.getByText('Configuration saved')).toBeVisible();

    await page.reload();
    await expect(page.getByText(tag)).toBeVisible();
    const saved = await api.get('/v1/configProperty');
    expect(
      saved.find((p) => p.propertyName === 'bom.validation.tags.inclusive')
        .propertyValue,
    ).toBe(JSON.stringify([tag]));
  } finally {
    await api.send(
      'POST',
      '/v1/configProperty/aggregate',
      original.map(({ groupName, propertyName, propertyValue }) => ({
        groupName,
        propertyName,
        propertyValue,
      })),
    );
  }
});

test('keep original BOMs until they reach a maximum age', async ({
  page,
  api,
}) => {
  const names = [
    'bom.original.retention.enabled',
    'bom.original.retention.policy',
    'bom.original.expiration.days',
  ];
  const original = (await api.get('/v1/configProperty')).filter(
    (p) => p.groupName === 'artifact' && names.includes(p.propertyName),
  );
  await api.send('POST', '/v1/configProperty/aggregate', [
    {
      groupName: 'artifact',
      propertyName: 'bom.original.retention.enabled',
      propertyValue: 'true',
    },
    {
      groupName: 'artifact',
      propertyName: 'bom.original.retention.policy',
      propertyValue: 'LATEST_ONLY',
    },
  ]);
  try {
    await login(page);
    await page.goto('admin/configuration/bomFormats');
    // The policy only shows once the config has loaded with retention enabled.
    const policy = page.getByLabel('Retention Policy');
    const days = page.getByRole('spinbutton', { name: 'Maximum Age (Days)' });
    const update = page.getByRole('button', { name: 'Update' });
    await expect(policy).toBeVisible();
    await expect(days).toBeHidden();

    await policy.selectOption({
      label: 'Keep BOMs until they reach a maximum age',
    });
    await days.fill('0');
    await expect(
      page.getByText('Enter a whole number of days between 1 and 1825.'),
    ).toBeVisible();
    await expect(update).toBeDisabled();
    await days.fill('30');

    const confirmation = page.getByRole('dialog', {
      name: 'Confirm Destructive Settings',
    });
    await update.click();
    await confirmation.getByRole('button', { name: 'Update' }).click();
    await expect(page.getByText('Configuration saved')).toBeVisible();
    expect(await artifactProperty(api, 'bom.original.retention.policy')).toBe(
      'AGE_BASED',
    );
    expect(await artifactProperty(api, 'bom.original.expiration.days')).toBe(
      '30',
    );

    await days.fill('10');
    await update.click();
    await confirmation.getByRole('button', { name: 'Update' }).click();
    await expect
      .poll(() => artifactProperty(api, 'bom.original.expiration.days'))
      .toBe('10');
  } finally {
    await api.send(
      'POST',
      '/v1/configProperty/aggregate',
      original.map(({ groupName, propertyName, propertyValue }) => ({
        groupName,
        propertyName,
        propertyValue,
      })),
    );
  }
});

async function artifactProperty(api, propertyName) {
  const properties = await api.get('/v1/configProperty');
  return properties.find(
    (p) => p.groupName === 'artifact' && p.propertyName === propertyName,
  ).propertyValue;
}

async function badgesEnabled(api) {
  const properties = await api.get('/v1/configProperty');
  return properties.find(
    (p) =>
      p.groupName === property.groupName &&
      p.propertyName === property.propertyName,
  ).propertyValue;
}

function setBadgesEnabled(api, value) {
  return api.send('POST', '/v1/configProperty/aggregate', [
    { ...property, propertyValue: value },
  ]);
}

test('open one admin menu section at a time', async ({ page }) => {
  await login(page);
  await page.goto('admin/configuration/general');
  const general = page.getByRole('tab', { name: 'General', exact: true });
  const teams = page.getByRole('tab', { name: 'Teams' });
  await expect(general).toBeVisible();
  await expect(teams).toBeHidden();
  const accessManagement = page.getByRole('button', {
    name: 'Access Management',
  });
  await accessManagement.click();
  await expect(teams).toBeVisible();
  await expect(general).toBeHidden();
  await expect(accessManagement).toHaveAttribute('aria-expanded', 'true');
  await accessManagement.press('Enter');
  await expect(teams).toBeHidden();
});
