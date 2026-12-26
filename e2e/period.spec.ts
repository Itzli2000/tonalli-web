import { expect, test, type Page } from '@playwright/test';
import { openSignedIn } from './sign-in';

const sections = (page: Page) => page.locator('nav[aria-label="Secciones"]:visible');
/** The way back of the report, not the link of the same name in the navigation. */
const back = (page: Page, name: string) => page.getByRole('main').getByRole('link', { name });
const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });

/** The averages of the period in the cards of Cuerpo. */
const averages = (page: Page) => page.getByText(/^Promedio de (las \d+ semanas|\d+ (pesajes|mediciones))/);

/** 30 days go by days, and 90 days by weeks. */
const THIRTY_DAYS = /^Promedio de \d+ pesajes/;

/** Holds the answers of Cuerpo until the function that it returns is called. */
async function holdBody(page: Page) {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/body?*', async (route) => {
    await released;
    await route.continue();
  });
  return release;
}

interface Frame {
  skeleton: boolean;
  /** Whether the content waits for the answer of another period. */
  waiting: boolean;
  animations: string[];
}

/** Notes what each frame has from now on. The function that it returns gives the frames. */
async function recordFrames(page: Page): Promise<() => Promise<Frame[]>> {
  const frames = await page.evaluateHandle(() => {
    const list: Frame[] = [];
    const note = () => {
      list.push({
        skeleton: document.querySelector('[data-slot=skeleton]') !== null,
        waiting: document.querySelector('[aria-busy=true]') !== null,
        animations: document.getAnimations().map(({ effect }) => (effect as KeyframeEffect).pseudoElement ?? 'element'),
      });
      requestAnimationFrame(note);
    };
    note();
    return list;
  });
  return () => frames.jsonValue();
}

/** The period of the address shows in the selector and in "Comparar". */
async function expectThirtyDaysCompared(page: Page) {
  await expect(page).toHaveURL(/[?&]periodo=30d(&|$)/);
  await expect(page).toHaveURL(/[?&]comparar=si(&|$)/);
  await expect(page.getByRole('radio', { name: '30 días' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('switch', { name: 'Comparar con los 30 días anteriores' })).toBeChecked();
}

test('the period follows from screen to screen, to the report and back, and after a reload', async ({ page }) => {
  await openSignedIn(page);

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
  await openSignedIn(page);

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

test('changing the period keeps the content', async ({ page }) => {
  await openSignedIn(page);
  await page.goto('/cuerpo');
  const old = (await averages(page).first().textContent())!;
  const release = await holdBody(page);
  const frames = await recordFrames(page);

  await page.getByRole('radio', { name: '30 días' }).click();
  await expect(page.getByRole('radio', { name: '30 días' })).toBeChecked();
  await expect(page.locator('[aria-busy=true]').getByText(old)).toBeVisible();

  release();
  await expect(averages(page).first()).toHaveText(THIRTY_DAYS);
  await expect(page.getByText(old)).toHaveCount(0);
  // The new content comes in the fade. It is in the page a few frames before the fade is seen.
  await expect
    .poll(async () => (await frames()).flatMap(({ animations }) => animations))
    .toContain('::view-transition-new(root)');
  const seen = await frames();
  expect(seen.some(({ waiting }) => waiting)).toBe(true);
  expect(seen.filter(({ skeleton }) => skeleton)).toEqual([]);
});

test('with reduced motion the period changes at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSignedIn(page);
  await page.goto('/cuerpo');
  await expect(averages(page).first()).toBeVisible();
  const release = await holdBody(page);
  const frames = await recordFrames(page);

  await page.getByRole('radio', { name: '30 días' }).click();
  await expect(page.locator('[aria-busy=true]')).toBeVisible();
  release();
  await expect(averages(page).first()).toHaveText(THIRTY_DAYS);
  // Longer than the fade, so all of it would be in the frames.
  await page.waitForTimeout(300);

  const seen = await frames();
  // Before the answer there is the wait of the dimming, a transition of 0 ms with a delay.
  const changed = seen.slice(seen.findLastIndex(({ waiting }) => waiting) + 1);
  expect(changed.length).toBeGreaterThan(5);
  expect(changed.flatMap(({ animations }) => animations)).toEqual([]);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('"Antes" is drawn beside its figure in Informe', async ({ page }) => {
  await openSignedIn(page);
  await page.goto('/informe');
  const before = page.getByRole('row', { name: /^Peso/ }).getByRole('cell').first().locator('span');
  await expect(before).toHaveText(/^\d+\.\d kg$/);
  const { content, room } = await before.evaluate((element) => {
    const text = document.createRange();
    text.selectNodeContents(element);
    return {
      content: getComputedStyle(element, '::before').content,
      // What the word takes at the left of the figure.
      room: text.getBoundingClientRect().left - element.getBoundingClientRect().left,
    };
  });
  expect(content).toContain('Antes ');
  expect(room).toBeGreaterThan(20);
});
