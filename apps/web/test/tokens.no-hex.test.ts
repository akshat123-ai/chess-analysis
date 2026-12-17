import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

// D-04: No hardcoded hex in Phase 8/9/10 v3.0 component files
// Following Phase 7 Plan 00 pattern. Note: tokens.css is the token DEFINITION file
// where hex values are expected — this test covers component/consumer files only.

describe('No hardcoded hex in Phase 8/9/10 v3.0 component files', () => {
  const testDir = __dirname;
  const componentFiles = [
    resolve(testDir, '../src/components/EvalGraph.tsx'),
    resolve(testDir, '../src/components/EvalGraphTooltip.tsx'),
    resolve(testDir, '../src/components/OpeningExplorerPanel.tsx'),
    resolve(testDir, '../src/components/PlayPanel.tsx'),
    resolve(testDir, '../src/components/ReviewPanel.tsx'),
    resolve(testDir, '../src/components/ChessBoard.tsx'),
    resolve(testDir, '../src/components/CoachCard.tsx'),
    resolve(testDir, '../src/components/EngineControls.tsx'),
    resolve(testDir, '../src/hooks/useGraphViewport.ts'),
  ];

  // Regex to match hex color literals (3, 4, 6, or 8 digit)
  const hexColorRegex = /#[0-9a-fA-F]{3,8}/g;

  componentFiles.forEach(filePath => {
    const fileName = filePath.split('/').pop()?.replace('.tsx', '').replace('.ts', '') || 'file';

    it(`no hardcoded hex in ${fileName}`, () => {
      const content = readFileSync(filePath, 'utf-8');
      const matches = content.match(hexColorRegex) || [];
      expect(matches).toHaveLength(0);
    });
  });
});