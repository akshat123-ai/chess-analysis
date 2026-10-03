import fs from 'fs';
import path from 'path';
import https from 'https';
import crypto from 'crypto';
import AdmZip from 'adm-zip';
import { fileURLToPath } from 'url';

// Config
const SF_VERSION = 'sf_19';
const ASSET_NAME = 'stockfish-windows-x86-64-universal.zip';
const URL = `https://github.com/official-stockfish/Stockfish/releases/download/${SF_VERSION}/${ASSET_NAME}`;
// Hash computed on 2026-09-30 from official asset stockfish-windows-x86-64-universal.zip at Stockfish 19 release page.
const EXPECTED_HASH = '3c8bf1f9ea66a09350a40df4f632288285ac206d99f33ab5842c408fc30b48a7';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ENGINES_DIR = process.env.TEMP_ENGINES_DIR || path.resolve(__dirname, '../engines');
const STOCKFISH_DIR = path.join(ENGINES_DIR, 'stockfish');
const ZIP_PATH = path.join(ENGINES_DIR, ASSET_NAME);
const TARGET_EXE = path.join(STOCKFISH_DIR, 'stockfish.exe');

async function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, (response) => {
      if (response.statusCode === 301 || response.statusCode === 302) {
        return downloadFile(response.headers.location, dest).then(resolve).catch(reject);
      }
      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download: ${response.statusCode}`));
        return;
      }
      response.pipe(file);
      file.on('finish', () => {
        file.close();
        resolve();
      });
    }).on('error', (err) => {
      fs.unlink(dest, () => reject(err));
    });
  });
}

async function verifyHash(filePath, expected) {
  return new Promise((resolve) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (data) => hash.update(data));
    stream.on('end', () => {
      const result = hash.digest('hex');
      console.log('Actual hash:', result);
      resolve(result === expected);
    });
  });
}

async function main() {
  if (!fs.existsSync(ENGINES_DIR)) {
    fs.mkdirSync(ENGINES_DIR, { recursive: true });
  }

  console.log(`Downloading Stockfish from ${URL}...`);
  await downloadFile(URL, ZIP_PATH);

  console.log('Verifying hash...');
  // Force a wrong hash for testing if env var WRONG_HASH is set
  const expectedHash = process.env.WRONG_HASH ? '12345' : EXPECTED_HASH;
  const isValid = await verifyHash(ZIP_PATH, expectedHash);
  if (!isValid) {
    fs.unlinkSync(ZIP_PATH); // Don't leave half-written zip
    throw new Error('Hash mismatch! Aborting. Deleted invalid archive.');
  }
  console.log('Hash matched successfully.');

  console.log('Extracting archive...');
  const zip = new AdmZip(ZIP_PATH);
  zip.extractAllTo(ENGINES_DIR, true);
  
  // Recursively find the extracted exe
  let exePath = null;
  const findExe = (dir) => {
    const files = fs.readdirSync(dir);
    for (const f of files) {
      const fp = path.join(dir, f);
      if (fs.statSync(fp).isDirectory()) {
        findExe(fp);
      } else if (f.endsWith('.exe')) {
        exePath = fp;
      }
    }
  };
  findExe(ENGINES_DIR);
  
  if (!exePath) {
    throw new Error('Could not find extracted exe file');
  }

  // Rename to standard target
  if (exePath !== TARGET_EXE) {
    if (!fs.existsSync(STOCKFISH_DIR)) {
      fs.mkdirSync(STOCKFISH_DIR, { recursive: true });
    }
    fs.renameSync(exePath, TARGET_EXE);
  }
  fs.chmodSync(TARGET_EXE, 0o755);

  // Cleanup
  console.log('Cleaning up temporary files...');
  fs.unlinkSync(ZIP_PATH);
  
  console.log(`Engine ready at ${TARGET_EXE}`);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
