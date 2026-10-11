import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const nextDir = path.resolve(__dirname, '..', '.next');

function rmMap(d) {
  if (!fs.existsSync(d)) return;
  for (const f of fs.readdirSync(d, { recursive: true })) {
    if (typeof f === 'string' && f.endsWith('.map')) {
      try {
        fs.unlinkSync(path.join(d, f));
      } catch (err) {
        void err;
      }
    }
  }
}

rmMap(nextDir);
