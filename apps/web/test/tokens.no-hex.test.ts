import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

// D-04: No hardcoded hex in Phase 8/9/10 v3.0 component files
// Following Phase 7 Plan 00 pattern

describe('No hardcoded hex in Phase 8/9/10 v3.0 files', () => {
  const testDir = __dirname;
  const files = [
    resolve(testDir, '../src/components/EvalGraph.tsx'),
    resolve(testDir, '../src/components/EvalGraphTooltip.tsx'),
    resolve(testDir, '../src/components/OpeningExplorerPanel.tsx'),
    resolve(testDir, '../src/components/PlayPanel.tsx'),
    resolve(testDir, '../src/components/ReviewPanel.tsx'),
    resolve(testDir, '../src/components/ChessBoard.tsx'),
    resolve(testDir, '../src/hooks/useGraphViewport.ts'),
  ];

  // Regex to match hex color literals (3, 4, 6, or 8 digit)
  const hexColorRegex = /#[0-9a-fA-F]{3,8}/g;

  files.forEach(filePath => {
    const fileName = filePath.split('/').pop()?.replace('.tsx', '').replace('.ts', '') || 'file';
    
    it(`no hardcoded hex in ${fileName}`, () => {
      const content = readFileSync(filePath, 'utf-8');
      const matches = content.match(hexColorRegex) || [];
      expect(matches).toHaveLength(0);
    });
  });
});