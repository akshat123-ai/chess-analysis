import fs from 'node:fs';
import path from 'node:path';

function walk(dir, fileList = []) {
  if (!fs.existsSync(dir)) return fileList;
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const full = path.join(dir, file);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      walk(full, fileList);
    } else if (file.endsWith('.ts') || file.endsWith('.tsx')) {
      fileList.push(full);
    }
  }
  return fileList;
}

const dirs = [
  'packages/core/src',
  'packages/engine/src',
  'apps/server/src',
  'apps/web/src'
];

let total = 0;
const results = [];

for (const d of dirs) {
  const files = walk(d);
  for (const f of files) {
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      // Skip pure single line comment lines
      if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;
      // Strip trailing comment if present
      const codePart = trimmed.split('//')[0];
      // match explicit any like ": any", "as any", "<any>", "any[]"
      if (/(\bas\s+any\b|:\s*any\b|<any>|\bany\[\])/.test(codePart)) {
        results.push({ file: f.replace(/\\/g, '/'), line: idx + 1, content: trimmed });
        total++;
      }
    });
  }
}

console.log(`Total explicit any matches: ${total}`);
for (const r of results) {
  console.log(`${r.file}:${r.line}: ${r.content}`);
}
