import { readFileSync } from 'node:fs';
import sharp from 'sharp';

export const launchColor = '#073e35';
const read = file => readFileSync(new URL('../src/launch/' + file, import.meta.url), 'utf8');
const brand = read('brand.svg');
const pages = read('pages.svg');

// Logical screen width, height and scale. iOS chooses a startup image by its exact device size.
const screens = [
  [320,568,2], [375,667,2], [414,736,3], [375,812,3], [390,844,3],
  [393,852,3], [402,874,3], [414,896,2], [414,896,3], [420,912,3],
  [428,926,3], [430,932,3], [440,956,3], [744,1133,2], [768,1024,2],
  [810,1080,2], [820,1180,2], [834,1112,2], [834,1194,2], [834,1210,2],
  [1024,1366,2], [1032,1376,2],
];

function render(width, height, content) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="100%" height="100%" fill="${launchColor}"/>${content}</svg>`;
  return sharp(Buffer.from(svg)).removeAlpha().png().toBuffer();
}

function place(svg, x, y, width, height) {
  return svg.replace(/width="\d+" height="\d+"/, `x="${x}" y="${y}" width="${width}" height="${height}"`);
}

// The same artwork and positioning are used by the inline launch screen.
function startupImage(width, height, scale) {
  const w = Math.min(206 * scale, Math.max(156 * scale, width * 0.46), height * 0.46);
  const h = w * 76 / 140;
  const pageHeight = Math.min(height * 0.24, width * 0.46, 280 * scale);
  return render(width, height,
    place(pages, 0, height - pageHeight, width, pageHeight) +
    place(brand, (width - w) / 2, height * 0.46 - h / 2, w, h));
}

export function appIcon(size, maskable = false) {
  const mark = brand.match(/<path id="schoolhouse" [^>]+\/>/)[0];
  const w = size * (maskable ? 0.69 : 0.78);
  const h = w * 20 / 41;
  return render(size, size, `<svg x="${(size-w)/2}" y="${(size-h)/2}" width="${w}" height="${h}" viewBox="29 0 82 40">${mark}</svg>`);
}

export function pwaLaunch() {
  const assets = new Map();
  const links = [];
  for (const [sw, sh, scale] of screens) {
    for (const orientation of ['portrait', 'landscape']) {
      const [width, height] = orientation === 'portrait' ? [sw * scale, sh * scale] : [sh * scale, sw * scale];
      const href = `/startup/${width}x${height}.png`;
      assets.set(href, () => startupImage(width, height, scale));
      links.push({
        tag: 'link', injectTo: 'head',
        attrs: {
          rel: 'apple-touch-startup-image', href,
          media: `(device-width: ${sw}px) and (device-height: ${sh}px) and (-webkit-device-pixel-ratio: ${scale}) and (orientation: ${orientation})`,
        },
      });
    }
  }
  return {
    name: 'staffroom-launch',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return {
          html: html.replace('<!-- launch-brand -->', brand).replace('<!-- launch-pages -->', pages)
            .replace('/* launch-styles */', read('launch.css'))
            .replace('/* launch-script */', read('launch.js')),
          tags: links,
        };
      },
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const image = assets.get(req.url);
        if (!image) return next();
        image().then(png => {
          res.setHeader('Content-Type', 'image/png');
          res.end(png);
        }).catch(next);
      });
    },
    async generateBundle() {
      for (const [href, image] of assets) {
        this.emitFile({ type: 'asset', fileName: href.slice(1), source: await image() });
      }
    },
  };
}
