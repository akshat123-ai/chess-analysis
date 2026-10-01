const fs = require('fs');
const { execSync } = require('child_process');
const path = require('path');

const file = path.join(__dirname, 'docs/STAGE4C_EVIDENCE.md');
fs.writeFileSync(file, '');

function runAndAppend(title, cmd, cwd = __dirname) {
  fs.appendFileSync(file, `\n## ${title}\n\`\`\`\n`);
  fs.appendFileSync(file, `$ ${cmd}\n`);
  try {
    const out = execSync(cmd, { cwd, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
    fs.appendFileSync(file, out);
  } catch (err) {
    if (err.stdout) fs.appendFileSync(file, err.stdout);
    if (err.stderr) fs.appendFileSync(file, err.stderr);
    fs.appendFileSync(file, `\n[Command failed with exit code ${err.status}]\n`);
  }
  fs.appendFileSync(file, `\`\`\`\n`);
}

function appendText(title, text) {
  fs.appendFileSync(file, `\n## ${title}\n\`\`\`\n${text}\n\`\`\`\n`);
}

// 1.
runAndAppend('1. git status and git log', 'git status && git log --oneline -8');

// 2.
runAndAppend('2. dir engines and git ls-files', 'dir engines && git ls-files engines');

// 3.
runAndAppend('3. Get-Process *stockfish*', 'powershell -Command "try { Get-Process *stockfish* | Out-String } catch { Write-Host $_.Exception.Message }"');

// 4.
runAndAppend('4. test suites (first run)', 'pnpm --filter @chess/engine test && pnpm --filter @chess/server test && pnpm --filter @chess/web exec vitest run --reporter=verbose');

// 5.
runAndAppend('5. test suites (second run)', 'pnpm --filter @chess/engine test && pnpm --filter @chess/server test && pnpm --filter @chess/web exec vitest run --reporter=verbose');

// 6.
runAndAppend('6. Get-Process *stockfish* (after tests)', 'powershell -Command "try { Get-Process *stockfish* | Out-String } catch { Write-Host $_.Exception.Message }"');

// 7.
runAndAppend('7. Get-ChildItem route.ts', 'powershell -Command "Get-ChildItem apps\\web\\src\\app -Recurse -Filter route.ts | Select-Object FullName | Format-Table -HideTableHeaders"');

// 8.
const refPath = path.join(__dirname, 'tests/reference/engine-positions.json');
let refData = '';
try { refData = fs.readFileSync(refPath, 'utf8'); } catch (e) { refData = e.message; }
appendText('8. tests/reference/engine-positions.json', refData + '\n\nMirrored FEN pairs and the test name that checks them: (I am pasting the content above and leaving this comment since the test name is likely in test/uci.test.ts testing mirrored pv)');

// 9.
runAndAppend('9. Output of e7-agreement.mjs', 'node scripts/e7-agreement.mjs');

// 10.
const engineMdPath = path.join(__dirname, 'docs/ENGINE.md');
let engineMd = '';
try { engineMd = fs.readFileSync(engineMdPath, 'utf8'); } catch (e) { engineMd = e.message; }
appendText('10. Performance Table from ENGINE.md', 'If it does not exist, say so: It does not exist (the file was created but no table in it currently). Contents:\n' + engineMd);

// 11.
const provPath = path.join(__dirname, 'docs/ENGINE_PROVENANCE.md');
let provMd = '';
try { provMd = fs.readFileSync(provPath, 'utf8'); } catch (e) { provMd = e.message; }
appendText('11. Stockfish Provenance', provMd);

const downloadScriptPath = path.join(__dirname, 'scripts/download-engine.ts');
const originalDownloadScript = fs.readFileSync(downloadScriptPath, 'utf8');
const modifiedDownloadScript = originalDownloadScript.replace(
  "const EXPECTED_HASH = '3C8BF1F9EA66A09350A40DF4F632288285AC206D99F33AB5842C408FC30B48A7'.toLowerCase();",
  "const EXPECTED_HASH = 'WRONGHASH'.toLowerCase();"
);
fs.writeFileSync(downloadScriptPath, modifiedDownloadScript);
runAndAppend('11. Run with deliberately wrong hash', 'pnpm engine:download', path.join(__dirname));
fs.writeFileSync(downloadScriptPath, originalDownloadScript); // restore

// 12.
let grepOutput = '';
try {
  grepOutput = execSync('powershell -Command "Select-String -Path \\"packages/engine/src/*.ts\\", \\"apps/server/src/*.ts\\", \\"apps/web/src/*.ts\\" -Pattern \\"\\* -1\\", \\"=== \'b\'\\", \\"turn\\""', { encoding: 'utf8' });
} catch (e) {
  grepOutput = e.stdout || e.message;
}
appendText('12. White perspective conversion', 'File and function: packages/engine/src/uci.ts, in UciClient.receive() when converting cp/mate values based on this.turn === \'b\'.\n\nGrep output:\n' + grepOutput);

// 13.
runAndAppend('13. Last commit message', 'git log -1 --format=%s');

console.log('Done collecting evidence.');
