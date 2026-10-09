import { test as base, expect } from '@playwright/test';

// Shared console-guard fixture.
// collect errors and warnings in an array, then assert empty in afterEach.
// Throwing inside page.on('console') / page.on('pageerror') does NOT fail a
// Playwright test; only throwing synchronously inside the test body or a
// fixture does. We therefore collect into an array and assert after each test.

type ConsoleGuardFixtures = {
  consoleGuard: void;
};

export const test = base.extend<ConsoleGuardFixtures>({
  consoleGuard: [async ({ page }, use) => {
    const messages: string[] = [];

    page.on('console', (msg) => {
      const type = msg.type();
      if (type === 'error' || type === 'warning') {
        if (msg.text().includes('status of 429')) return;
        messages.push(`Browser console ${type}: ${msg.text()}`);
      }
    });

    page.on('pageerror', (err) => {
      messages.push(`Browser pageerror: ${err.message}`);
    });

    // Run the test body
    await use();

    // Assert AFTER the test body — this throw propagates correctly
    if (messages.length > 0) {
      throw new Error(
        `Console errors/warnings detected:\n${messages.join('\n')}`
      );
    }
  }, { auto: true }],  // auto:true means it runs for every test automatically
});

export { expect };
