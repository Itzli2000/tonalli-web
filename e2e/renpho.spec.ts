import { expect, test, type Page } from '@playwright/test';
import { signIn } from './sign-in';

// Made up, with the headers of the scale's export: 12 weigh-ins that can be read and one row with a bad date.
const CSV = 'e2e/fixtures/renpho.csv';

const region = (page: Page, name: string) => page.getByRole('region', { name });
/** The card of a title. The cards of Cuerpo are not regions. */
const card = (page: Page, title: string) =>
  page.locator('[data-slot="card"]').filter({ has: page.getByRole('heading', { level: 2, name: title }) });

/** Opens the file picker with "Subir CSV" and chooses the file. */
async function uploadCsv(page: Page) {
  const picker = page.waitForEvent('filechooser');
  await region(page, 'Fuentes').getByRole('button', { name: 'Subir CSV' }).click();
  await (await picker).setFiles(CSV);
}

test('the CSV of the scale goes from Ajustes to Cuerpo, and a second time adds nothing', async ({ page }) => {
  await signIn(page);
  await page.goto('/ajustes');
  const scale = region(page, 'Fuentes').getByRole('listitem').filter({ hasText: 'Báscula' });
  await expect(scale).toContainText('Sin datos todavía');

  await uploadCsv(page);
  await expect(scale.getByRole('status')).toHaveText(
    '12 pesajes nuevos, 0 ya estaban. Del 5 oct 2026 al 14 dic 2026. 1 fila no se pudo leer.',
  );
  await expect(scale.getByText('Al día', { exact: true })).toBeVisible();

  await page.goto('/cuerpo');
  await page.getByRole('radio', { name: 'Todo' }).click();
  await expect(page).toHaveURL(/[?&]periodo=todo(&|$)/);

  const composition = card(page, 'Composición');
  for (const mass of ['Masa grasa', 'Masa muscular']) {
    const chart = composition.getByRole('img', { name: new RegExp(`^${mass} por semana`) });
    // The curve of the line, not only the chart around it.
    await expect(chart.locator('path.recharts-line-curve')).toHaveAttribute('d', /^M.+[CL]/);
  }

  const latest = card(page, 'Último análisis');
  // The year shows once it is not the current one.
  await expect(latest).toContainText(/Último pesaje: 14 dic( 2026)?/);
  // The morning weigh-in of the last day, not the one of the evening.
  await expect(latest.getByRole('row', { name: /^Masa muscular/ })).toContainText('52.4 kg');

  await page.goto('/ajustes');
  await uploadCsv(page);
  await expect(scale.getByRole('status')).toHaveText('Ese archivo ya estaba subido. No se guardó nada nuevo.');
});
