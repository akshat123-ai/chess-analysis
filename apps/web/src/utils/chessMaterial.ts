export interface MaterialStatus {
  whiteCaptured: string[]; // Black pieces captured by White (p, n, b, r, q)
  blackCaptured: string[]; // White pieces captured by Black (p, n, b, r, q)
  whiteMaterial: number;
  blackMaterial: number;
  whiteDiff: number;
  blackDiff: number;
}

const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const STARTING_PIECES: Record<string, number> = {
  p: 8,
  n: 2,
  b: 2,
  r: 2,
  q: 1,
};

export function calculateMaterial(fen: string): MaterialStatus {
  const currentCounts: Record<string, number> = {
    P: 0, N: 0, B: 0, R: 0, Q: 0,
    p: 0, n: 0, b: 0, r: 0, q: 0,
  };

  const piecePlacement = (fen || '').split(' ')[0] || '';
  for (const ch of piecePlacement) {
    if (currentCounts[ch] !== undefined) {
      currentCounts[ch]++;
    }
  }

  const whiteCaptured: string[] = [];
  const blackCaptured: string[] = [];
  let whiteMaterial = 0;
  let blackMaterial = 0;

  for (const [type, count] of Object.entries(STARTING_PIECES)) {
    const whiteRem = currentCounts[type.toUpperCase()] || 0;
    const blackRem = currentCounts[type.toLowerCase()] || 0;

    whiteMaterial += whiteRem * PIECE_VALUES[type];
    blackMaterial += blackRem * PIECE_VALUES[type];

    const capturedByWhite = Math.max(0, count - blackRem);
    for (let i = 0; i < capturedByWhite; i++) {
      whiteCaptured.push(type);
    }

    const capturedByBlack = Math.max(0, count - whiteRem);
    for (let i = 0; i < capturedByBlack; i++) {
      blackCaptured.push(type);
    }
  }

  // Sort captured pieces by value descending (Q, R, B, N, P)
  const sortPieces = (a: string, b: string) => (PIECE_VALUES[b] || 0) - (PIECE_VALUES[a] || 0);
  whiteCaptured.sort(sortPieces);
  blackCaptured.sort(sortPieces);

  const diff = whiteMaterial - blackMaterial;

  return {
    whiteCaptured,
    blackCaptured,
    whiteMaterial,
    blackMaterial,
    whiteDiff: diff > 0 ? diff : 0,
    blackDiff: diff < 0 ? -diff : 0,
  };
}
