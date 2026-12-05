import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

function findEmittedErrorCodes(srcDir: string): string[] {
  const codes = new Set<string>();

  function walk(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) {
        const content = fs.readFileSync(fullPath, 'utf8');
        
        // 1. error: 'CODE' or error = 'CODE' or "error":"CODE"
        const r1 = /["']?error["']?\s*[:=]\s*['"]([A-Z0-9_]+)['"]/g;
        let m: RegExpExecArray | null;
        while ((m = r1.exec(content)) !== null) codes.add(m[1]);

        // 2. throw new Error('CODE')
        const r2 = /throw new Error\(['"]([A-Z0-9_]+)['"]\)/g;
        while ((m = r2.exec(content)) !== null) codes.add(m[1]);

        // 3. new ImportError('CODE'
        const r3 = /new ImportError\(['"]([A-Z0-9_]+)['"]/g;
        while ((m = r3.exec(content)) !== null) codes.add(m[1]);

        // 4. errorCode: 'CODE' or errorCode = 'CODE'
        const r4 = /errorCode\s*[:=]\s*['"]([A-Z0-9_]+)['"]/g;
        while ((m = r4.exec(content)) !== null) codes.add(m[1]);
      }
    }
  }

  walk(srcDir);
  return Array.from(codes)
    .filter(c => c !== 'CONFIG' && c !== 'SIGTERM' && c !== 'SIGINT')
    .sort();
}

describe('Server Error Code Documentation Guard', () => {
  it('every error code emitted by apps/server/src appears in docs/ARCHITECTURE.md', () => {
    const serverSrc = path.resolve(__dirname, '../src');
    const architectureDocPath = path.resolve(__dirname, '../../../docs/ARCHITECTURE.md');

    expect(fs.existsSync(architectureDocPath)).toBe(true);
    const docContent = fs.readFileSync(architectureDocPath, 'utf8');

    const emittedCodes = findEmittedErrorCodes(serverSrc);
    expect(emittedCodes.length).toBe(27);

    const missingCodes: string[] = [];
    for (const code of emittedCodes) {
      if (!docContent.includes(`\`${code}\``)) {
        missingCodes.push(code);
      }
    }

    expect(missingCodes, `Missing error codes in docs/ARCHITECTURE.md: ${missingCodes.join(', ')}`).toEqual([]);
  });
});
