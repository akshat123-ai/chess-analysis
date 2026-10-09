import { test, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { buildGameTree } from '../src/pgn.js';
import { ChessPosition } from '../src/position.js';

const fixturesPath = path.resolve(__dirname, '../../../tests/reference/fixtures.json');
const fixtures = JSON.parse(fs.readFileSync(fixturesPath, 'utf8'));

for (const fixture of fixtures) {
  test(`Reference: ${fixture.name}`, () => {
    if (fixture.pgn) {
      const tree = buildGameTree(fixture.pgn);
      
      // Navigate to leaf
      let node = tree.root;
      let plyCount = 0;
      while (node.children.length > 0) {
        node = node.children[0];
        plyCount++;
      }
      
      expect(node.terminalState).toBe(fixture.terminalState);
      if (fixture.finalFen) {
        // the last FEN stored in the node is fenAfter
        expect(node.fenAfter).toBe(fixture.finalFen);
      }
      if (fixture.name.includes("Synthetic Long Game")) {
        expect(plyCount).toBe(272);
      }
      if (fixture.name.includes("Kasparov")) {
        expect(tree.headers.Result).toBe("1-0");
        expect(plyCount).toBe(87);
      }
      if (fixture.name.includes("Byrne")) {
        expect(tree.headers.Result).toBe("0-1");
        expect(plyCount).toBe(82);
      }
      if (fixture.name.includes("Opera Game")) {
        expect(tree.headers.Result).toBe("1-0");
        expect(plyCount).toBe(33);
      }
      if (fixture.name.includes("Evergreen Game")) {
        expect(tree.headers.Result).toBe("1-0");
        expect(plyCount).toBe(47);
      }
    } else if (fixture.fen) {
      const pos = ChessPosition.fromFen(fixture.fen);
      if (fixture.legalMoves !== undefined) {
        expect(pos.legalMoves().length).toBe(fixture.legalMoves);
      }
      if (fixture.terminalState) {
        expect(pos.getTerminalState().terminal).toBe(fixture.terminalState === 'draw-insufficient' ? 'insufficient' : fixture.terminalState);
      }
    }
  });
}
