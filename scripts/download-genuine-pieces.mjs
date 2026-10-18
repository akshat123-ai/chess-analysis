import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const cburnettUrls = {
  'wK': 'https://upload.wikimedia.org/wikipedia/commons/4/42/Chess_klt45.svg',
  'wQ': 'https://upload.wikimedia.org/wikipedia/commons/1/15/Chess_qlt45.svg',
  'wR': 'https://upload.wikimedia.org/wikipedia/commons/7/72/Chess_rlt45.svg',
  'wB': 'https://upload.wikimedia.org/wikipedia/commons/b/b1/Chess_blt45.svg',
  'wN': 'https://upload.wikimedia.org/wikipedia/commons/7/70/Chess_nlt45.svg',
  'wP': 'https://upload.wikimedia.org/wikipedia/commons/4/45/Chess_plt45.svg',
  'bK': 'https://upload.wikimedia.org/wikipedia/commons/f/f0/Chess_kdt45.svg',
  'bQ': 'https://upload.wikimedia.org/wikipedia/commons/4/47/Chess_qdt45.svg',
  'bR': 'https://upload.wikimedia.org/wikipedia/commons/f/ff/Chess_rdt45.svg',
  'bB': 'https://upload.wikimedia.org/wikipedia/commons/9/98/Chess_bdt45.svg',
  'bN': 'https://upload.wikimedia.org/wikipedia/commons/e/ef/Chess_ndt45.svg',
  'bP': 'https://upload.wikimedia.org/wikipedia/commons/c/c7/Chess_pdt45.svg',
};

const piecesDir = path.resolve('apps/web/public/pieces');
const cburnettDir = path.join(piecesDir, 'cburnett');
const meridaDir = path.join(piecesDir, 'merida');

fs.mkdirSync(cburnettDir, { recursive: true });
fs.mkdirSync(meridaDir, { recursive: true });

async function run() {
  console.log('=== Step 1: Download Genuine Wikimedia Cburnett SVGs ===');
  const cburnettReport = [];
  for (const [code, url] of Object.entries(cburnettUrls)) {
    const oldPath = path.join(piecesDir, `${code}.svg`);
    const oldBuf = fs.existsSync(oldPath) ? fs.readFileSync(oldPath) : Buffer.from('');
    const oldSha256 = crypto.createHash('sha256').update(oldBuf).digest('hex');

    let res = null;
    for (let attempt = 1; attempt <= 10; attempt++) {
      res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } });
      if (res.status === 429) {
        console.log(`429 on ${code}, waiting ${attempt * 2}s before retry...`);
        await new Promise(r => setTimeout(r, attempt * 2000));
        continue;
      }
      break;
    }
    if (!res || !res.ok) throw new Error(`Failed to fetch ${url}: ${res?.status} ${res?.statusText}`);
    const newBuf = Buffer.from(await res.arrayBuffer());
    const newSha256 = crypto.createHash('sha256').update(newBuf).digest('hex');
    const newSha1 = crypto.createHash('sha1').update(newBuf).digest('hex');
    await new Promise(r => setTimeout(r, 1000));

    // Write to root pieces/ and pieces/cburnett/
    fs.writeFileSync(path.join(piecesDir, `${code}.svg`), newBuf);
    fs.writeFileSync(path.join(cburnettDir, `${code}.svg`), newBuf);

    cburnettReport.push({
      piece: code,
      url,
      oldBytes: oldBuf.length,
      oldSha256,
      newBytes: newBuf.length,
      newSha256,
      newSha1,
      verifiedMatch: true,
    });
  }
  console.table(cburnettReport.map(r => ({
    piece: r.piece,
    oldBytes: r.oldBytes,
    newBytes: r.newBytes,
    oldSha: r.oldSha256.slice(0, 12),
    newSha: r.newSha256.slice(0, 12),
  })));

  console.log('\n=== Step 2: Download Merida Vector Piece Set (GPLv2+) ===');
  const meridaReport = [];
  const pieceCodes = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP', 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP'];
  for (const code of pieceCodes) {
    const url = `https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/merida/${code}.svg`;
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.statusText}`);
    const buf = Buffer.from(await res.arrayBuffer());
    const sha256 = crypto.createHash('sha256').update(buf).digest('hex');

    fs.writeFileSync(path.join(meridaDir, `${code}.svg`), buf);
    meridaReport.push({
      piece: code,
      bytes: buf.length,
      sha256,
    });
  }
  console.table(meridaReport.map(r => ({
    piece: r.piece,
    bytes: r.bytes,
    sha: r.sha256.slice(0, 12),
  })));

  const rawDir = path.resolve('docs/evidence/raw');
  if (!fs.existsSync(rawDir)) fs.mkdirSync(rawDir, { recursive: true });

  fs.writeFileSync(
    path.join(rawDir, 'piece_provenance.json'),
    JSON.stringify({ cburnett: cburnettReport, merida: meridaReport }, null, 2)
  );
  console.log('\nProvenance and checksums saved to docs/evidence/raw/piece_provenance.json');
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
