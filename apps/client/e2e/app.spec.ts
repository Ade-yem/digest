import { expect, test } from '@playwright/test';

test.describe('Updater E2E', () => {
  test('renders Updater login page with logo, pitch, and Google OAuth button', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByText('Updater', { exact: true })).toBeVisible();
    await expect(page.getByText('DAILY DIGEST AGENT')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Updater logo' })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: /Your inbox, distilled into one morning read/i }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: /Continue with Google/i })).toBeVisible();
    await expect(page.getByLabel('Password')).toHaveCount(0);
  });

  test('shows missing_gmail_scope alert on OAuth callback error', async ({ page }) => {
    await page.goto('/login?error=missing_gmail_scope');

    await expect(page.getByRole('alert')).toContainText('Gmail read-only access was not granted');
  });
});
