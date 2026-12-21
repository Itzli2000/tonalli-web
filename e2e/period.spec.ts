import { expect, test, type Page } from '@playwright/test';

const sections = (page: Page) => page.locator('nav[aria-label="Secciones"]:visible');
/** The way back of the report, not the link of the same name in the navigation. */
const back = (page: Page, name: string) => page.getByRole('main').getByRole('link', { name });
const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });

/** Signs in as the made-up user of .env.e2e and waits for Inicio. */
async function signIn(page: Page) {
  await page.goto('/');
  await page.getByLabel('Correo').fill(process.env.E2E_EMAIL!);
  await page.getByLabel('Contraseña').fill(process.env.E2E_PASSWORD!);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(title(page, 'Inicio')).toBeVisible();
}

/** The period of the address shows in the selector and in "Comparar". */
async function expectThirtyDaysCompared(page: Page) {
  await expect(page).toHaveURL(/[?&]periodo=30d(&|$)/);
  await expect(page).toHaveURL(/[?&]comparar=si(&|$)/);
  await expect(page.getByRole('radio', { name: '30 días' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('switch', { name: 'Comparar con los 30 días anteriores' })).toBeChecked();
}

test('the period follows from screen to screen, to the report and back, and after a reload', async ({ page }) => {
  await signIn(page);

  await sections(page).getByRole('link', { name: 'Cuerpo' }).click();
  await expect(title(page, 'Cuerpo')).toBeVisible();
  await page.getByRole('radio', { name: '30 días' }).click();
  await page.getByRole('switch', { name: 'Comparar con los 30 días anteriores' }).click();
  await expectThirtyDaysCompared(page);

  await sections(page).getByRole('link', { name: 'Actividad' }).click();
  await expect(title(page, 'Actividad')).toBeVisible();
  await expectThirtyDaysCompared(page);

  await page.getByRole('link', { name: 'Ver informe' }).click();
  await expect(title(page, 'Informe')).toBeVisible();
  await back(page, 'Actividad').click();
  await expect(title(page, 'Actividad')).toBeVisible();
  await expectThirtyDaysCompared(page);

  await page.reload();
  await expect(title(page, 'Actividad')).toBeVisible();
  await expectThirtyDaysCompared(page);
});

test('"Ver informe" opens the report of the period of each screen, and the way back keeps it', async ({ page }) => {
  await signIn(page);

  for (const [screen, path] of [['Cuerpo', '/cuerpo'], ['Entrenos', '/entrenos']]) {
    await page.goto(`${path}?periodo=anio`);
    await expect(title(page, screen)).toBeVisible();
    await page.getByRole('link', { name: 'Ver informe' }).click();
    await expect(title(page, 'Informe')).toBeVisible();
    await expect(page).toHaveURL(/[?&]periodo=anio(&|$)/);
    await back(page, screen).click();
    await expect(title(page, screen)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${path}\\?periodo=anio$`));
  }
});
