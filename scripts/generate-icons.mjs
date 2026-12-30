/**
 * Draws every app icon, the logo files and the social preview from the logo's paths (the same
 * ones as in apps/web/src/components/brand.tsx). Run after changing the logo:
 *
 *   npm run icons
 *
 * The logo is a drawing made of curves, not a photo: it is sharp at any size. Each picture is
 * drawn at 4096 px, then reduced once to its final size, which gives the cleanest edges.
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
/** The white mark centred on the app's colour, filling `scale` of a 100-unit square. */
const icon = (color, scale, radius = 0) =>
  `<rect width="100" height="100" rx="${radius}" fill="${color}"/><path transform="translate(${50 - 50 * scale} ${50.5 - 50 * scale}) scale(${scale})" d="${mark}" fill="#fff"/>`;

/** Draw at 4096 px, then reduce to `size`. */
async function png(body, size, file, box = '0 0 100 100') {
  const [, , w, h] = box.split(' ').map(Number);
  const large = await sharp(Buffer.from(svg(FULL, Math.round((FULL * h) / w), body, box)), { limitInputPixels: false }).png().toBuffer();
  const out = size === FULL ? sharp(large) : sharp(large).resize({ width: size, kernel: 'lanczos3' });
  await out.png({ compressionLevel: 9 }).toFile(file);
}

// ONYX is green, ONYX Pro is black: told apart at a glance on a home screen.
const APPS = [
  { color: GREEN, icon: 'icon', maskable: 'maskable', master: 'onyx' },
  { color: INK, icon: 'pro', maskable: 'pro-maskable', master: 'onyx-pro' },
];
await Promise.all(
  APPS.flatMap((a) => {
    const rounded = icon(a.color, 0.62, 23);
    // Android and iOS cut their own shape: these are full squares, the first within the 80% safe zone.
    const safe = icon(a.color, 0.52);
    const square = icon(a.color, 0.6);
    writeFileSync(path.join(pub, `icons/${a.icon}.svg`), svg(100, 100, icon(a.color, 0.68, 23)));
    writeFileSync(path.join(masters, `${a.master}-app-icon.svg`), svg(1024, 1024, square, '0 0 100 100'));
    return [
      ...[192, 512, 1024].map((s) => png(rounded, s, path.join(pub, `icons/${a.icon}-${s}.png`))),
      ...[512, 1024].map((s) => png(safe, s, path.join(pub, `icons/${a.maskable}-${s}.png`))),
      png(icon(a.color, 0.68, 23), 96, path.join(pub, `icons/${a.icon}-96.png`)),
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
