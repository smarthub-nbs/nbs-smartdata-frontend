import { expect, test } from '@playwright/test';

test('opens Contact from the footer with email and telephone links', async ({
  page,
}) => {
  await page.goto('/about');

  const contactLink = page
    .getByRole('contentinfo')
    .getByRole('link', { name: 'Contact', exact: true });
  await expect(contactLink).toHaveAttribute('href', '/contact');
  await contactLink.click();

  await expect(page).toHaveURL('/contact');
  const main = page.locator('#main-content');
  await expect(
    main.getByRole('heading', { name: 'Contact', exact: true }),
  ).toBeVisible();
  await expect(
    main.getByRole('link', { name: 'sg@nbs.go.tz', exact: true }),
  ).toHaveAttribute('href', 'mailto:sg@nbs.go.tz');
  for (const [name, href] of [
    ['+255 26 2963822', 'tel:+255262963822'],
    ['+255797677677', 'tel:+255797677677'],
    ['+255739677678', 'tel:+255739677678'],
  ]) {
    await expect(main.getByRole('link', { name, exact: true })).toHaveAttribute(
      'href',
      href,
    );
  }

  await page.reload();
  await expect(
    main.getByRole('heading', { name: 'Contact', exact: true }),
  ).toBeVisible();
});
