/**
 * Checks PostgreSQL connectivity before starting Strapi.
 * Usage: node scripts/check-db.js
 */
const net = require('net');

const host = process.env.DATABASE_HOST || '127.0.0.1';
const port = Number(process.env.DATABASE_PORT || 5433);

const socket = net.createConnection({ host, port });

socket.setTimeout(3000);

socket.on('connect', () => {
  console.log(`[setup] PostgreSQL reachable at ${host}:${port}`);
  socket.end();
  process.exit(0);
});

socket.on('timeout', fail);
socket.on('error', fail);

function fail(err) {
  console.error(`[setup] Cannot connect to database server at ${host}:${port}`);
  console.error('[setup] Start database first:');
  console.error('  npm run docker:up  # Docker (recommended)');
  console.error('  Or install MySQL 8 and create database example_strapi');
  if (err?.message) console.error(`  Error: ${err.message}`);
  process.exit(1);
}
