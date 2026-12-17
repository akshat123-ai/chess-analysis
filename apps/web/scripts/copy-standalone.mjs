import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const nextDir = path.resolve(__dirname, '..', '.next');
const standaloneDir = path.resolve(nextDir, 'standalone', 'apps', 'web');
const staticSrc = path.resolve(nextDir, 'static');
const staticDest = path.resolve(standaloneDir, '.next', 'static');
const publicSrc = path.resolve(__dirname, '..', 'public');
const publicDest = path.resolve(standaloneDir, 'public');

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// Copy .next/static to .next/standalone/apps/web/.next/static
if (fs.existsSync(staticSrc)) {
  copyRecursive(staticSrc, staticDest);
  console.log('Copied .next/static to standalone');
}

// Copy public to standalone/apps/web/public
if (fs.existsSync(publicSrc)) {
  copyRecursive(publicSrc, publicDest);
  console.log('Copied public to standalone');
}