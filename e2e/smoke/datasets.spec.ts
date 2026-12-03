import { expect, test } from '@playwright/test';

test.describe('Datasets smoke', () => {
  test('lists mock catalog datasets', async ({ page }) => {
    await page.goto('/datasets');

    await expect(page.getByRole('heading', { name: 'Datasets' })).toBeVisible();
    await expect(
      page.getByText('Population and Housing Census 2022'),
    ).toBeVisible();
    await expect(
      page.getByText('Published', { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText(/\d+ datasets?/)).toBeVisible();
    await expect(
      page.getByRole('group', { name: 'Dataset view' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Table', exact: true }).click();
    await expect(page.getByRole('table')).toBeVisible();
  });

  test('filters datasets by search query', async ({ page }) => {
    await page.goto('/datasets');

    await page.getByPlaceholder('Title, keyword, region…').fill('GDP');

    await expect(
      page.getByText('Gross Domestic Product — quarterly national accounts'),
    ).toBeVisible();
    await expect(page.getByText('1 dataset')).toBeVisible();
  });

  test('opens dataset detail page', async ({ page }) => {
    await page.goto('/datasets/pop-census-2022');

    await expect(
      page.getByRole('heading', {
        name: 'Population and Housing Census 2022',
      }),
    ).toBeVisible();
    await expect(page.locator('#dataset-preview-heading')).toHaveText(
      'Data preview',
    );
    await expect(page.getByText('Published', { exact: true })).toBeVisible();
    await expect(page.getByText('Last updated')).toHaveCount(0);
    await expect(page.getByText('persons', { exact: true })).toBeVisible();
    await expect(page.getByText('Final', { exact: true })).toBeVisible();
    await expect(page.getByText('census.csv', { exact: true })).toBeVisible();
    await expect(page.getByText('2.0 KB', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Download' }).click();
    await expect(
      page.getByText(
        'census.csv · 2.0 KB · Open Government Licence — Tanzania',
      ),
    ).toBeVisible();
    await expect(
      page.getByText(
        'This demonstration catalogue has no published file to download.',
      ),
    ).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'CSV' })).toHaveCount(0);
    await expect(page.getByRole('menuitem', { name: 'Excel' })).toHaveCount(0);
    await expect(page.getByRole('menuitem', { name: 'SDMX' })).toHaveCount(0);
  });
});
