import { expect, type Page } from '@playwright/test';

/** Signs in as the made-up user of .env.e2e and waits for Inicio. */
export async function signIn(page: Page) {
  await page.goto('/');
  await page.getByLabel('Correo').fill(process.env.E2E_EMAIL!);
  await page.getByLabel('Contraseña').fill(process.env.E2E_PASSWORD!);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Inicio' })).toBeVisible();
}
