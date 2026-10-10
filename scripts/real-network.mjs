import { buildApp, disposePool } from '../apps/server/src/app';
import { resetDefaultRegistry } from '../apps/server/src/importers/registry';

async function run() {
  console.log('--- Real Network Test Through Server Routes (Lichess & Chess.com) ---');

  // Reset base URLs to production defaults
  delete process.env.LICHESS_BASE_URL;
  delete process.env.CHESSCOM_BASE_URL;
  resetDefaultRegistry();

  const app = await buildApp();

  try {
    // 1. Lichess: /api/import/lichess/thibault/games?max=1
    console.log('\n[1] GET /api/import/lichess/thibault/games?max=1');
    const resLichess = await app.inject({
      method: 'GET',
      url: '/api/import/lichess/thibault/games?max=1',
    });
    console.log('HTTP Status:', resLichess.statusCode);
    const lichessData = JSON.parse(resLichess.body);
    if (lichessData.games && lichessData.games.length > 0) {
      const g = lichessData.games[0];
      console.log('Game Count:', lichessData.games.length);
      console.log('Sample Game Summary:');
      console.log('  ID:', g.id);
      console.log('  White:', g.white);
      console.log('  Black:', g.black);
      console.log('  Result:', g.result);
      console.log('  Parse Status:', g.parseStatus);
      console.log('  Time Control:', g.timeControl);
      console.log('  Source URL:', g.sourceUrl);
      console.log('  Has PGN text:', !!g.pgn, `(length: ${g.pgn ? g.pgn.length : 0})`);
    } else {
      console.log('Response body:', lichessData);
    }

    // 2. Chess.com Archives: /api/import/chesscom/erik/archives
    console.log('\n[2] GET /api/import/chesscom/erik/archives');
    const resArchives = await app.inject({
      method: 'GET',
      url: '/api/import/chesscom/erik/archives',
    });
    console.log('HTTP Status:', resArchives.statusCode);
    const archivesData = JSON.parse(resArchives.body);
    if (archivesData.archives) {
      console.log('Archives Count:', archivesData.archives.length);
      console.log('First 3 Archives:', archivesData.archives.slice(0, 3));
      console.log('Latest Archive:', archivesData.archives[archivesData.archives.length - 1]);
    } else {
      console.log('Response body:', archivesData);
    }

    // 3. Chess.com Games: /api/import/chesscom/erik/games?year=2024&month=1
    console.log('\n[3] GET /api/import/chesscom/erik/games?year=2024&month=1');
    const resChesscomGames = await app.inject({
      method: 'GET',
      url: '/api/import/chesscom/erik/games?year=2024&month=1',
    });
    console.log('HTTP Status:', resChesscomGames.statusCode);
    const chesscomGamesData = JSON.parse(resChesscomGames.body);
    if (chesscomGamesData.games && chesscomGamesData.games.length > 0) {
      const g = chesscomGamesData.games[0];
      console.log('Game Count:', chesscomGamesData.games.length);
      console.log('Sample Game Summary:');
      console.log('  ID:', g.id);
      console.log('  White:', g.white);
      console.log('  Black:', g.black);
      console.log('  Result:', g.result);
      console.log('  Parse Status:', g.parseStatus);
      console.log('  Time Control:', g.timeControl);
      console.log('  Source URL:', g.sourceUrl);
      console.log('  Has PGN text:', !!g.pgn, `(length: ${g.pgn ? g.pgn.length : 0})`);
    } else {
      console.log('Response body:', chesscomGamesData);
    }
  } finally {
    await app.close();
    await disposePool();
    process.exit(0);
  }
}

run().catch(err => {
  console.error('Real network test failed:', err);
  process.exit(1);
});
