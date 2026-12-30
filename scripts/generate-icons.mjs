/**
 * Draws every app icon, the logo files and the social preview from the logo's paths (the same
 * ones as in apps/web/src/components/brand.tsx). Run after changing the logo:
 *
 *   npm run icons
 *
 * The logo is a drawing made of curves, not a photo. Each picture is drawn directly at its final
 * size: reducing a larger one leaves a faint dark ring around the white mark. Phones get one
 * file per screen density, so that nothing has to be resized on the way to the home screen.
 */
import sharp from 'sharp';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(root, 'apps/web/public');
const appDir = path.join(root, 'apps/web/src/app');
/** Large originals for app stores, print and social networks. Not part of the website. */
const masters = path.join(root, 'brand');
for (const dir of [path.join(pub, 'icons'), path.join(pub, 'brand'), masters]) mkdirSync(dir, { recursive: true });

const brand = readFileSync(path.join(root, 'apps/web/src/components/brand.tsx'), 'utf8');
const [mark, letters] = [...brand.matchAll(/'(M[^']+Z)'/g)].map((m) => m[1]);
const GREEN = '#007A5E';
const INK = '#16201C';
const FULL = 4096;

const svg = (w, h, body, box = `0 0 ${w} ${h}`) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${w}" height="${h}">${body}</svg>`;
/** The white mark, lit from above, centred on the app's colour. It fills `scale` of a 100-unit square. */
const icon = ([light, base, deep, shade], scale, radius = 0) =>
  `<defs><radialGradient id="b" cx=".5" cy="0" r="1.15"><stop offset="0" stop-color="${light}"/><stop offset=".5" stop-color="${base}"/><stop offset="1" stop-color="${deep}"/></radialGradient>` +
  `<linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset=".4" stop-color="#fff"/><stop offset="1" stop-color="${shade}"/></linearGradient></defs>` +
  `<rect width="100" height="100" rx="${radius}" fill="url(#b)"/>` +
  `<path transform="translate(${50 - 50 * scale} ${50.6 - 50 * scale}) scale(${scale})" d="${mark}" fill="url(#m)" stroke="url(#m)" stroke-width="2.6" stroke-linejoin="round"/>`;

/** Draw at exactly `size` pixels wide. */
async function png(body, size, file, box = '0 0 100 100') {
  const [, , w, h] = box.split(' ').map(Number);
  await sharp(Buffer.from(svg(size, Math.round((size * h) / w), body, box)), { limitInputPixels: false }).png({ compressionLevel: 9 }).toFile(file);
}

// ONYX is green, ONYX Pro is black: told apart at a glance on a home screen.
// Android shows a cut-out icon at 83 dp and a plain one at 48 dp: these are the exact pixel sizes on
// each kind of screen. The larger ones are for the opening screen, computers and app stores.
const PLAIN = [96, 144, 192, 384, 512, 1024];
const CUT_OUT = [125, 166, 218, 228, 249, 291, 332, 384, 512, 1024];
const APPS = [
  { color: ['#12A07D', GREEN, '#005E49', '#E6F5F0'], icon: 'icon', maskable: 'maskable', master: 'onyx' },
  { color: ['#33433C', INK, '#0A100E', '#E4EBE8'], icon: 'pro', maskable: 'pro-maskable', master: 'onyx-pro' },
];
await Promise.all(
  APPS.flatMap((a) => {
    const rounded = icon(a.color, 0.66, 23);
    // Android and iOS cut their own shape: these are full squares, the first within the 80% safe zone.
    const safe = icon(a.color, 0.58);
    const square = icon(a.color, 0.66);
    writeFileSync(path.join(pub, `icons/${a.icon}.svg`), svg(100, 100, icon(a.color, 0.68, 23)));
    writeFileSync(path.join(masters, `${a.master}-app-icon.svg`), svg(1024, 1024, square, '0 0 100 100'));
    return [
      ...PLAIN.map((s) => png(rounded, s, path.join(pub, `icons/${a.icon}-${s}.png`))),
      ...CUT_OUT.map((s) => png(safe, s, path.join(pub, `icons/${a.maskable}-${s}.png`))),
      png(square, 180, path.join(pub, `icons/${a.icon}-apple.png`)),
      png(square, FULL, path.join(masters, `${a.master}-app-icon-4096.png`)),
    ];
  }),
);
// The Android status bar only keeps the shape.
await png(`<path transform="translate(6 7) scale(.88)" d="${mark}" fill="#fff"/>`, 96, path.join(pub, 'icons/badge-96.png'));

const wordmark = (m, l) => `<path d="${mark}" fill="${m}"/><path d="${letters}" fill="${l}"/>`;
const LOGO_BOX = '0 -2 414 141';
writeFileSync(path.join(pub, 'brand/logo.svg'), svg(414, 141, wordmark(GREEN, INK), LOGO_BOX));
writeFileSync(path.join(pub, 'brand/mark.svg'), svg(100, 100, `<path d="${mark}" fill="${GREEN}"/>`));
writeFileSync(path.join(masters, 'onyx-logo.svg'), svg(414, 141, wordmark(GREEN, INK), LOGO_BOX));
await png(wordmark(GREEN, INK), FULL, path.join(masters, 'onyx-logo-4096.png'), LOGO_BOX);
await png(wordmark('#fff', '#fff'), FULL, path.join(masters, 'onyx-logo-white-4096.png'), LOGO_BOX);

// Link previews: the hero photo under the white logo. Full colour detail keeps the letters clean.
await sharp(path.join(pub, 'photos/hero.webp'))
  .resize(1200, 630, { fit: 'cover', position: 'right', kernel: 'lanczos3' })
  .composite([
    {
      input: Buffer.from(
        svg(1200, 630, `<defs><linearGradient id="g"><stop offset="0" stop-color="${INK}" stop-opacity=".85"/><stop offset=".75" stop-color="${INK}" stop-opacity="0"/></linearGradient></defs>
          <rect width="1200" height="630" fill="url(#g)"/><g transform="translate(80 255) scale(1.15)">${wordmark('#fff', '#fff')}</g>`),
      ),
    },
  ])
  .jpeg({ quality: 92, chromaSubsampling: '4:4:4', mozjpeg: true })
  .toFile(path.join(appDir, 'opengraph-image.jpg'));

console.log('Icons written to apps/web/public/icons and brand; 4096 px originals to brand/');
