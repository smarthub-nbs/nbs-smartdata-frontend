import { expect, test } from '@playwright/test';

test.describe('Explore smoke', () => {
  test('loads indicator charts', async ({ page }) => {
    await page.goto('/explore');

    await expect(
      page.getByRole('heading', { name: 'Explore data' }),
    ).toBeVisible();
    await expect(
      page.getByText('Period 2018, 2019, 2020, 2021, 2022, 2023.').first(),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Source record' }).first(),
    ).toHaveAttribute('href', /\/datasets\/population-growth$/);

    await page.getByLabel('Period').selectOption('2023');
    await expect(page.getByText('Period 2023.').first()).toBeVisible();
    await expect(
      page.getByText('Period 2018, 2019, 2020, 2021, 2022, 2023.'),
    ).toBeVisible();
  });
});
