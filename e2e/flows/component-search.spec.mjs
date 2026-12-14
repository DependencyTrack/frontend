import { test, expect, login, componentSearch } from '../test.mjs';

test('search components by name', async ({ page }) => {
  await login(page);
  await page.goto('components?group_contains=com.fasterxml.jackson');
  await componentSearch(page, 'jackson-databind');
  const databind = page.getByRole('link', { name: 'jackson-databind' }).first();
  await expect(databind).toBeVisible();
  await expect(page.getByRole('link', { name: 'jackson-core' })).toHaveCount(0);

  await page.reload();
  const box = page.getByRole('searchbox', { name: 'Search' });
  await expect(box).toHaveValue('jackson-databind');
  await expect(databind).toBeVisible();

  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Components' })
    .click();
  await expect(page).toHaveURL((url) => url.search === '');
  await expect(box).toHaveValue('');
  await expect(
    page.getByRole('button', { name: 'Group ~ "com.fasterxml.jackson"' }),
  ).toHaveCount(0);
});

test('move through a dropdown with the keyboard and close it', async ({
  page,
}) => {
  await login(page);
  await page.goto('components');
  const menu = page.getByRole('menu');
  await page.getByRole('button', { name: 'Add Filter' }).click();
  await expect(menu).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
});

test('show the vulnerabilities of a component in a tooltip', async ({
  page,
}) => {
  await login(page);
  await page.goto('components?name_contains=jackson-databind');
  await page.getByRole('button', { name: 'Columns' }).click();
  await page.getByRole('checkbox', { name: 'Vulnerabilities' }).check();
  await page.keyboard.press('Escape');
  await page.getByRole('progressbar').filter({ visible: true }).first().hover();
  await expect(
    page.getByRole('tooltip').filter({ hasText: 'Severity' }),
  ).toBeVisible();
});

test('verify the hashes of a component', async ({ page }) => {
  const sha1 = '0a6a0e0620d51833feffc67bccb51937b2345763';
  await login(page);
  await page.goto(`components?hash_type=SHA1&hash=${sha1}`);
  await page.getByRole('button', { name: 'Columns' }).click();
  await page.getByRole('checkbox', { name: 'Integrity' }).check();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Hashes match' }).first().click();
  const modal = page.getByRole('dialog', { name: 'Hash verification' });
  await expect(modal).toContainText(sha1);
});

test('clear a filter from its dropdown', async ({ page }) => {
  await login(page);
  await page.goto('components?group_contains=com.fasterxml.jackson');
  await page
    .getByRole('button', { name: 'Group ~ "com.fasterxml.jackson"' })
    .click();
  await page.getByText('Clear', { exact: true }).click();
  await expect(page).toHaveURL(
    (url) =>
      url.pathname.endsWith('/components') &&
      !url.searchParams.has('group_contains'),
  );
});

test('clear the search together with the filters', async ({ page }) => {
  await login(page);
  await page.goto(
    'components?group_contains=com.fasterxml.jackson&name_contains=jackson-databind',
  );
  const box = page.getByRole('searchbox', { name: 'Search' });
  await expect(box).toHaveValue('jackson-databind');
  await page.getByRole('button', { name: 'Clear all', exact: true }).click();
  await expect(page).toHaveURL((url) => url.search === '');
  await expect(box).toHaveValue('');
});
