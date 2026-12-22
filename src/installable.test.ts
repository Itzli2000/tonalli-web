import { ColorBaseDark100, ColorBaseLight200 } from '@codigo-obsidiana/design-tokens/obsidiana';
import indexHtml from '../index.html?raw';

// The files of public/, by their address in the app.
const manifests = import.meta.glob<string>('../public/*.webmanifest', { query: '?raw', import: 'default', eager: true });
const pngs = import.meta.glob<string>('../public/*.png', { query: '?inline', import: 'default', eager: true });
const manifest = JSON.parse(manifests['../public/manifest.webmanifest'] ?? '{}');
const head = new DOMParser().parseFromString(indexHtml, 'text/html').head;

/** What the header of a PNG says. Color type 2 is RGB: it has no transparency. */
function readPng(address: string) {
  const data = pngs[`../public${address}`];
  if (!data) throw new Error(`public${address} does not exist`);
  const bytes = Uint8Array.from(atob(data.split(',')[1]), (char) => char.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  return { type: data.split(';')[0], width: view.getUint32(16), height: view.getUint32(20), colorType: bytes[25] };
}

/** A token in the hex that the manifest and theme-color use. */
function toHex(oklch: string): string {
  const [L, C, H] = oklch.match(/[\d.]+/g)!.map(Number);
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L / 100 + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L / 100 - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L / 100 - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const hex = linear.map((x) => {
    const channel = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
    return Math.round(255 * Math.min(1, Math.max(0, channel))).toString(16).padStart(2, '0');
  });
  return `#${hex.join('')}`;
}

// The --background of each theme in src/styles/tonalli-theme.css.
const LIGHT = toHex(ColorBaseLight200);
const DARK = toHex(ColorBaseDark100);

describe('the manifest', () => {
  it('opens Tonalli on its own, from Inicio', () => {
    expect(manifest).toMatchObject({
      name: 'Tonalli', short_name: 'Tonalli', lang: 'es-MX', start_url: '/', scope: '/', display: 'standalone',
    });
  });

  it('has the colors of the light page', () => {
    expect(manifest.background_color).toBe(LIGHT);
    expect(manifest.theme_color).toBe(LIGHT);
  });

  it('has the sizes that Chrome asks for, and a maskable one', () => {
    const icons = manifest.icons.map(({ sizes, purpose }: Record<string, string>) => `${sizes} ${purpose}`);
    expect(icons).toEqual(['192x192 any', '512x512 any', '512x512 maskable']);
  });

  it('names icons that exist, opaque and with their real size', () => {
    for (const { src, sizes, type } of manifest.icons) {
      const png = readPng(src);
      expect({ src, sizes, type, colorType: 2 }).toEqual({
        src, sizes: `${png.width}x${png.height}`, type: png.type.replace('data:', ''), colorType: png.colorType,
      });
    }
  });
});

describe('index.html', () => {
  it('links the manifest', () => {
    expect(head.querySelector('link[rel=manifest]')?.getAttribute('href')).toBe('/manifest.webmanifest');
  });

  it('links an opaque icon of 180 px for the iPhone', () => {
    const link = head.querySelector('link[rel=apple-touch-icon]');
    expect(readPng(link!.getAttribute('href')!)).toMatchObject({ width: 180, height: 180, colorType: 2 });
  });

  it('has the page color of each theme for the browser bar', () => {
    const meta = head.querySelector<HTMLMetaElement>('meta[name=theme-color]')!;
    expect(meta.dataset).toMatchObject({ light: LIGHT, dark: DARK });
    expect(meta.content).toBe(LIGHT);
  });

  it('asks the browser not to turn emails, dates or figures into links', () => {
    const content = head.querySelector('meta[name=format-detection]')?.getAttribute('content');
    expect(content?.split(', ')).toEqual(['telephone=no', 'date=no', 'email=no', 'address=no', 'unit=no']);
  });
});
