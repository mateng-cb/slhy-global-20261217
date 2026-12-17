/**
 * Verifies better-sqlite3 is available for SQLite mode.
 */
try {
  require('better-sqlite3');
  console.log('[setup] better-sqlite3 OK — SQLite mode ready');
  process.exit(0);
} catch {
  console.error('[setup] better-sqlite3 not installed.');
  console.error('[setup] Option A: retry  npm install better-sqlite3');
  console.error('[setup] Option B: switch .env to PostgreSQL (see .env.example) + npm run db:up');
  process.exit(1);
}
