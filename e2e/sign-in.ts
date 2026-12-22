import { expect, type Cookie, type Page } from '@playwright/test';

const atHome = (page: Page) => expect(page.getByRole('heading', { level: 1, name: 'Inicio' })).toBeVisible();

/** Signs in as the made-up user of .env.e2e and waits for Inicio. */
export async function signIn(page: Page) {
  await page.goto('/');
  await page.getByLabel('Correo').fill(process.env.E2E_EMAIL!);
  await page.getByLabel('Contraseña').fill(process.env.E2E_PASSWORD!);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await atHome(page);
}

/** The session that the tests share: the API takes only 5 sign-ins a minute. */
let shared: Cookie[] = [];

/** Opens Inicio with the shared session, and signs in the first time. A test that signs out needs its own: `signIn`. */
export async function openSignedIn(page: Page) {
  if (shared.length === 0) {
    await signIn(page);
    shared = await page.context().cookies();
    return;
  }
  await page.context().addCookies(shared);
  await page.goto('/');
  await atHome(page);
}
