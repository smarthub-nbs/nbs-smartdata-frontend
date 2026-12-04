import { expect, test } from '@playwright/test';

test.describe('Explore smoke', () => {
  test('loads indicator charts', async ({ page }) => {
    await page.goto('/explore');

    await expect(
      page.getByRole('heading', { name: 'Explore data' }),
    ).toBeVisible();

    const trend = page.getByRole('region', { name: 'Trend' });
    const regional = page.getByRole('region', { name: 'Regional comparison' });
    const periods = '2018, 2019, 2020, 2021, 2022, 2023';

    await expect(
      trend.getByText('Population growth rate').first(),
    ).toBeVisible();
    await expect(trend.getByText('%').first()).toBeVisible();
    await expect(trend.getByText(periods)).toBeVisible();
    await expect(
      trend.getByRole('link', { name: 'Source record' }),
    ).toHaveAttribute('href', /\/datasets\/population-growth$/);

    await page.getByRole('combobox', { name: 'Period' }).selectOption('2023');
    await expect(trend.getByText('2023', { exact: true })).toBeVisible();
    await expect(regional.getByText(periods)).toBeVisible();
    await expect(
      regional.getByRole('link', { name: 'Source record' }),
    ).toHaveAttribute('href', /\/datasets\/population-growth$/);
  });
});
