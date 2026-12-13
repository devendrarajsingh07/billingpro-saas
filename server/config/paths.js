'use strict';

const path = require('path');

/**
 * Where the server keeps files that must survive restarts.
 *
 * Both default to folders inside server/ for local development. In hosted
 * deployments, point them at a persistent volume, e.g. on Railway:
 *   DB_PATH=/data/billing.db
 *   UPLOAD_DIR=/data/uploads
 * Relative values are resolved from the server/ folder.
 */
const SERVER_ROOT = path.resolve(__dirname, '..');

function resolveFromServer(value, fallback) {
  return value ? path.resolve(SERVER_ROOT, value) : fallback;
}

const DB_PATH = process.env.DB_PATH === ':memory:'
  ? ':memory:'
  : resolveFromServer(process.env.DB_PATH, path.join(SERVER_ROOT, 'database', 'billing.db'));

const UPLOAD_ROOT = resolveFromServer(process.env.UPLOAD_DIR, path.join(SERVER_ROOT, 'uploads'));

module.exports = { DB_PATH, UPLOAD_ROOT };
