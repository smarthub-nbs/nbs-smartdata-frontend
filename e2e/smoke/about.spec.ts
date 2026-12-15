import { expect, test } from '@playwright/test';

test('opens About NBS from the footer and supports direct navigation', async ({
  page,
}) => {
  await page.goto('/login');

  const aboutLink = page
    .getByRole('contentinfo')
    .getByRole('link', { name: 'About NBS', exact: true });
  await expect(aboutLink).toHaveAttribute('href', '/about');
  await aboutLink.click();

  await expect(page).toHaveURL('/about');
  const main = page.locator('#main-content');
  await expect(
    main.getByRole('heading', { name: 'About NBS', exact: true }),
  ).toBeVisible();
  for (const name of ['Historical background', 'Vision', 'Mission']) {
    await expect(
      main.getByRole('heading', { name, exact: true }),
    ).toBeVisible();
  }
  await expect(
    main.getByRole('link', { name: 'NBS historical background' }),
  ).toHaveAttribute('href', 'https://www.nbs.go.tz/pages/about-us');

  await page.reload();
  await expect(
    main.getByRole('heading', { name: 'About NBS', exact: true }),
  ).toBeVisible();
});
