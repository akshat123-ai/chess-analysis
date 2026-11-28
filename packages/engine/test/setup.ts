// Suppress unhandled rejection warnings from test mocks
// These are expected in tests where mocks throw in async functions
process.on('unhandledRejection', (reason, promise) => {
  // Only suppress rejections from test mocks (contain "Job cancelled" or "Pool Error")
  const msg = String(reason);
  if (msg.includes('Job cancelled') || msg.includes('Pool Error') || msg.includes('Crash')) {
    return;
  }
  // Let other unhandled rejections surface
  console.error('UNHANDLED REJECTION:', reason);
});