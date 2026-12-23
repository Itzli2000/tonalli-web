// Writes the PNG icons of the installed app into public/, from the mark in public/favicon.svg.
// To change the look, change VARIANT and run `pnpm icons:generate`. The PNGs are committed.
// It draws them with Playwright's Chromium, or the one in E2E_CHROMIUM (see "End to end" in the README).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { VIEW_BOX } from '../src/components/logo-paths.ts';

const VARIANT = 'light';

/** Pairs of design tokens. */
const VARIANTS = {
  light: { background: '--color-base-light-200', mark: '--color-base-light-content' },
  dark: { background: '--color-base-dark-100', mark: '--color-base-dark-content' },
  primary: { background: '--color-primary-light-default', mark: '--color-primary-light-content' },
};

const [, , markWidth, markHeight] = VIEW_BOX.split(' ').map(Number);
/** The height of the mark, as a part of the icon. */
const HEIGHT = 0.7;
/** A launcher can cut a maskable icon down to a circle of 80 %, so the corners of the box touch that circle. */
const MASKABLE_HEIGHT = (0.8 * markHeight) / Math.hypot(markWidth, markHeight);

const ICONS = [
  { file: 'apple-touch-icon.png', size: 180, height: HEIGHT },
  { file: 'icon-192.png', size: 192, height: HEIGHT },
  { file: 'icon-512.png', size: 512, height: HEIGHT },
  { file: 'icon-maskable-512.png', size: 512, height: MASKABLE_HEIGHT },
];

const publicDir = new URL('../public/', import.meta.url);
const path = /<path[^>]* d="([^"]+)"/.exec(readFileSync(new URL('favicon.svg', publicDir), 'utf8'))[1];
const tokens = readFileSync(
  fileURLToPath(import.meta.resolve('@codigo-obsidiana/design-tokens/obsidiana/css')),
  'utf8',
);
const { background, mark } = VARIANTS[VARIANT];

// The channel is the full Chromium: the headless shell draws the edges slightly differently.
const browser = await chromium.launch({ channel: 'chromium', executablePath: process.env.E2E_CHROMIUM || undefined });
try {
  const page = await browser.newPage();
  for (const { file, size, height } of ICONS) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`
      <style>
        ${tokens}
        body { margin: 0; height: 100vh; display: grid; place-items: center; background: var(${background}); }
        svg { height: ${height * 100}vh; fill: var(${mark}); }
      </style>
      <svg viewBox="${VIEW_BOX}"><path fill-rule="evenodd" d="${path}" /></svg>
    `);
    await page.screenshot({ path: fileURLToPath(new URL(file, publicDir)) });
    console.log(`${file}: ${size} px, ${VARIANT}`);
  }
} finally {
  await browser.close();
}
