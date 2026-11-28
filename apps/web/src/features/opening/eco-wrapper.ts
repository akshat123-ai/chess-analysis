// ECO wrapper for dynamic import
// This allows Next.js to properly code-split the ECO module

export async function loadEcoModule() {
  const { detectGameOpening } = await import('@chess/core/eco');
  return { detectGameOpening };
}