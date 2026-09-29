import { TerminalState, ClaimableDraw } from './position';

export interface PlyNode {
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  moveNumber: number;
  color: 'w' | 'b';
  comment?: string;
  clock?: string;
  nags?: number[];
  isTerminal: boolean;
  terminalState: TerminalState;
  claimableDraw: ClaimableDraw;
  children: PlyNode[];
}

export interface GameTree {
  headers: Record<string, string>;
  root: PlyNode;
}
