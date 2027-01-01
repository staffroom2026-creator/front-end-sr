import { writeFile } from 'node:fs/promises';
import { appIcon } from './pwa-launch.mjs';

for (const [file, size, maskable] of [
  ['pwa-192x192.png', 192],
  ['pwa-512x512.png', 512],
  ['pwa-maskable-512x512.png', 512, true],
  ['apple-touch-icon.png', 180],
]) {
  await writeFile(new URL('../public/' + file, import.meta.url), await appIcon(size, maskable));
}
