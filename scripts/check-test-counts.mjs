import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const baselinePath = path.join(rootDir, 'test-baseline.json');
if (!fs.existsSync(baselinePath)) {
  console.error(`Error: Baseline file not found at ${baselinePath}`);
  process.exit(1);
}

const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));

const resultSources = {
  '@chess/core': {
    file: path.join(rootDir, '.test-results', 'core.json'),
    type: 'vitest',
  },
  '@chess/engine': {
    file: path.join(rootDir, '.test-results', 'engine.json'),
    type: 'vitest',
  },
  '@chess/server': {
    file: path.join(rootDir, '.test-results', 'server.json'),
    type: 'vitest',
  },
  '@chess/web-unit': {
    file: path.join(rootDir, '.test-results', 'web-unit.json'),
    type: 'vitest',
  },
  '@chess/web-e2e': {
    file: path.join(rootDir, '.test-results', 'web-e2e.json'),
    type: 'playwright',
  },
};

let hasFailure = false;
const tableRows = [];

for (const [pkg, expected] of Object.entries(baseline)) {
  const source = resultSources[pkg];
  if (!source) {
    console.error(`Unknown package in baseline: ${pkg}`);
    hasFailure = true;
    continue;
  }

  if (!fs.existsSync(source.file)) {
    console.error(`Missing test results file for ${pkg}: ${source.file}`);
    hasFailure = true;
    tableRows.push({
      package: pkg,
      files: `0 / ${expected.testFiles}`,
      passed: `0 / ${expected.tests}`,
      status: 'MISSING',
    });
    continue;
  }

  let actualFiles = 0;
  let actualPassed = 0;

  try {
    const data = JSON.parse(fs.readFileSync(source.file, 'utf8'));
    if (source.type === 'vitest') {
      actualFiles = data.testResults ? data.testResults.length : 0;
      actualPassed = typeof data.numPassedTests === 'number' ? data.numPassedTests : 0;
    } else if (source.type === 'playwright') {
      actualFiles = data.suites ? data.suites.length : 0;
      actualPassed = data.stats && typeof data.stats.expected === 'number' ? data.stats.expected : 0;
    }
  } catch (err) {
    console.error(`Failed to parse test result for ${pkg}: ${err.message}`);
    hasFailure = true;
    tableRows.push({
      package: pkg,
      files: `ERR / ${expected.testFiles}`,
      passed: `ERR / ${expected.tests}`,
      status: 'PARSE_ERROR',
    });
    continue;
  }

  const passed = actualPassed >= expected.tests && actualFiles >= expected.testFiles;
  if (!passed) {
    hasFailure = true;
  }

  tableRows.push({
    package: pkg,
    files: `${actualFiles} / ${expected.testFiles}`,
    passed: `${actualPassed} / ${expected.tests}`,
    status: passed ? 'PASS' : 'FAIL',
  });
}

console.log('\n=== Test Count Verification Against Baseline ===\n');
console.table(tableRows);

if (hasFailure) {
  console.error('\n❌ Test count guard failed: one or more packages fell below baseline.\n');
  process.exit(1);
} else {
  console.log('\n✅ All packages met or exceeded test baseline counts.\n');
  process.exit(0);
}
