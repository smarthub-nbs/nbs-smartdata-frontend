import { expect, test } from '@playwright/test';

test.describe('Search smoke', () => {
  test('runs a smart search query and shows results', async ({ page }) => {
    await page.goto('/search?q=gdp');

    await expect(
      page.getByRole('heading', { name: 'Find the statistics you need' }),
    ).toBeVisible();
    await expect(page.getByText('Query interpretation')).toBeVisible();
    await expect(
      page.getByRole('link', {
        name: 'Gross Domestic Product — quarterly national accounts',
      }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'View cited figures' }),
    ).toHaveCount(0);
    await expect(page.getByText(/\d+% match/)).toHaveCount(0);
    await expect(
      page.getByText('Why:', { exact: false }).first(),
    ).toBeVisible();
  });
});
