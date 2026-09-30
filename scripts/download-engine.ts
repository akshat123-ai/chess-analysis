import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import https from 'https';
import crypto from 'crypto';
import AdmZip from 'adm-zip';

// Config
const SF_VERSION = 'sf_19';
const ASSET_NAME = 'stockfish-windows-x86-64-universal.zip';
const URL = `https://github.com/official-stockfish/Stockfish/releases/download/${SF_VERSION}/${ASSET_NAME}`;
const EXPECTED_HASH = '3C8BF1F9EA66A09350A40DF4F632288285AC206D99F33AB5842C408FC30B48A7'.toLowerCase();

import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ENGINES_DIR = path.resolve(__dirname, '../engines');
const ZIP_PATH = path.join(ENGINES_DIR, ASSET_NAME);
const TARGET_EXE = path.join(ENGINES_DIR, 'stockfish.exe');

async function downloadFile(url: string, dest: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, (response) => {
      if (response.statusCode === 301 || response.statusCode === 302) {
        return downloadFile(response.headers.location!, dest).then(resolve).catch(reject);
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

async function verifyHash(filePath: string, expected: string): Promise<boolean> {
  return new Promise((resolve) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (data) => hash.update(data));
    stream.on('end', () => {
      const result = hash.digest('hex');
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
  const isValid = await verifyHash(ZIP_PATH, EXPECTED_HASH);
  if (!isValid) {
    throw new Error('Hash mismatch! Aborting.');
  }
  console.log('Hash matched successfully.');

  console.log('Extracting archive...');
  const zip = new AdmZip(ZIP_PATH);
  // Zip contains a folder `stockfish/` or just the exe?
  // Usually it contains `stockfish/stockfish-windows-x86-64-universal.exe`
  // We'll extract and find the exe.
  zip.extractAllTo(ENGINES_DIR, true);
  
  const files = fs.readdirSync(ENGINES_DIR, { recursive: true }) as string[];
  const exePath = files.find(f => typeof f === 'string' && f.endsWith('.exe'));
  
  if (!exePath) {
    throw new Error('Could not find extracted exe file');
  }

  const fullExePath = path.join(ENGINES_DIR, exePath);
  fs.copyFileSync(fullExePath, TARGET_EXE);
  fs.chmodSync(TARGET_EXE, 0o755);

  // Cleanup
  console.log('Cleaning up temporary files...');
  fs.unlinkSync(ZIP_PATH);
  
  console.log(`Engine ready at ${TARGET_EXE}`);
}

main().catch(console.error);
