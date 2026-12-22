import { expect, test, type Page } from '@playwright/test';
import { seededCounts } from './database';
import { openSignedIn, signIn } from './sign-in';

const html = (page: Page) => page.locator('html');
const profileButton = (page: Page) => page.getByRole('button', { name: `Tu perfil, ${process.env.E2E_EMAIL}` });

async function openProfile(page: Page) {
  await profileButton(page).click();
  const menu = page.getByRole('dialog', { name: 'Tu perfil' });
  await expect(menu).toBeVisible();
  return menu;
}

test('the chosen theme survives a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await openSignedIn(page);
  const menu = await openProfile(page);
  await menu.getByRole('radio', { name: 'Claro' }).click();
  await expect(html(page)).not.toHaveClass(/\bdark\b/);
  const saved = page.waitForResponse((res) => res.request().method() === 'PUT' && res.request().postData()?.includes('"dark"') === true);
  await menu.getByRole('radio', { name: 'Oscuro' }).click();
  await expect(html(page)).toHaveClass(/\bdark\b/);
  expect((await saved).ok()).toBe(true);

  // Without the script of the app, only the one in the <head> can paint it: that is the first frame.
  const app = '**/src/main.tsx*';
  await page.route(app, (route) => route.abort());
  await page.reload();
  await expect(page.locator('#root')).toBeEmpty();
  await expect(html(page)).toHaveClass(/\bdark\b/);

  await page.unroute(app);
  await page.reload();
  await expect((await openProfile(page)).getByRole('radio', { name: 'Oscuro' })).toBeChecked();
  await expect(html(page)).toHaveClass(/\bdark\b/);
});

// It runs before renpho.spec.ts, which uploads the CSV: until then the scale has no data.
test('the menu shows the stored data and signs out', async ({ page }) => {
  await signIn(page);
  const menu = await openProfile(page);
  const source = (name: string) => menu.getByRole('listitem').filter({ hasText: name });
  const { health, hevy } = seededCounts();
  await expect(source('Salud').getByText(/ días$/)).toHaveText(`${health.toLocaleString('es-MX')} días`);
  await expect(source('Hevy').getByText(/ entrenos$/)).toHaveText(`${hevy.toLocaleString('es-MX')} entrenos`);
  await expect(source('Báscula')).toContainText('Aún no hay datos');

  await menu.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
  await expect(profileButton(page)).toHaveCount(0);
  // Signed out in the API too, not only on the screen.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
});

for (const { width, date } of [
  { width: 320, date: 'Mié 30 sep' },
  { width: 390, date: 'Mié 30 de septiembre' },
]) {
  test(`the date leaves room for the profile button at ${width} px`, async ({ page }) => {
    await openSignedIn(page);
    // The longest date of the year.
    await page.clock.setFixedTime(new Date('2026-09-30T18:00:00Z'));
    await page.setViewportSize({ width, height: 844 });
    await page.reload();
    await expect(profileButton(page)).toBeVisible();

    const line = page.getByRole('banner').getByRole('paragraph');
    const shown = line.locator('[aria-hidden=true]:visible');
    await expect(shown).toHaveText([date]);
    const box = (await shown.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual((await profileButton(page).boundingBox())!.x);
    // One line of 13 px text.
    expect((await line.boundingBox())!.height).toBeLessThan(26);
    // The full one is only for a screen reader: 1 px on the screen.
    expect((await line.getByText('Miércoles 30 de septiembre').boundingBox())!.width).toBe(1);
  });
}
