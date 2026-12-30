import { seed } from '../api.mjs';
import { test, expect, login } from '../test.mjs';

test('show SCM references without a navigable URL as text', async ({
  page,
}) => {
  const { componentUuid } = seed();
  const textReferences = [
    'git@example.com:group/repo.git',
    'example.com:group/repo.git',
    'scm:git:https://example.com/group/repo.git',
    'https:example.com/group/repo.git',
  ];
  const https = 'https://example.com/group/repo.git';
  const ssh = 'ssh://git@example.com:2222/group/repo.git';
  const website = 'https://example.com/docs';

  await page.route(`**/api/v1/component/${componentUuid}`, async (route) => {
    const response = await route.fetch();
    const component = await response.json();
    component.externalReferences = [
      ...[...textReferences, https, ssh].map((url) => ({ type: 'vcs', url })),
      { type: 'website', url: website },
    ];
    await route.fulfill({ response, json: component });
  });
  await login(page);
  await page.goto(`components/${componentUuid}`);
  await page.getByRole('button', { name: 'External References' }).click();

  const menu = page.getByRole('menu');
  const links = menu.getByRole('menuitem');
  await expect(links).toHaveCount(3);
  await expect(links.nth(0)).toHaveAttribute('href', https);
  await expect(links.nth(1)).toHaveAttribute('href', ssh);
  await expect(links.nth(2)).toHaveAttribute('href', website);
  for (const reference of textReferences) {
    await expect(menu.getByText(reference, { exact: true })).toBeVisible();
  }
});
