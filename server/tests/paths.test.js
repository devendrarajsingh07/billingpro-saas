'use strict';

/**
 * DB_PATH / UPLOAD_DIR let hosted deployments keep the SQLite file and
 * uploads on a persistent volume; defaults stay inside server/.
 */
const path = require('path');

const SERVER_ROOT = path.resolve(__dirname, '..');

function loadPaths(env) {
  const saved = { DB_PATH: process.env.DB_PATH, UPLOAD_DIR: process.env.UPLOAD_DIR };
  try {
    for (const [key, value] of Object.entries(env)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    let paths;
    jest.isolateModules(() => { paths = require('../config/paths'); });
    return paths;
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

describe('config/paths', () => {
  test('defaults to server/database/billing.db and server/uploads', () => {
    const p = loadPaths({ DB_PATH: undefined, UPLOAD_DIR: undefined });
    expect(p.DB_PATH).toBe(path.join(SERVER_ROOT, 'database', 'billing.db'));
    expect(p.UPLOAD_ROOT).toBe(path.join(SERVER_ROOT, 'uploads'));
  });

  test('empty values (as in .env.example) fall back to the defaults', () => {
    const p = loadPaths({ DB_PATH: '', UPLOAD_DIR: '' });
    expect(p.DB_PATH).toBe(path.join(SERVER_ROOT, 'database', 'billing.db'));
    expect(p.UPLOAD_ROOT).toBe(path.join(SERVER_ROOT, 'uploads'));
  });

  test('absolute paths point at a persistent volume', () => {
    const p = loadPaths({ DB_PATH: '/data/billing.db', UPLOAD_DIR: '/data/uploads' });
    expect(p.DB_PATH).toBe(path.resolve('/data/billing.db'));
    expect(p.UPLOAD_ROOT).toBe(path.resolve('/data/uploads'));
  });

  test('relative paths resolve from the server folder', () => {
    const p = loadPaths({ DB_PATH: 'var/app.db', UPLOAD_DIR: 'var/files' });
    expect(p.DB_PATH).toBe(path.join(SERVER_ROOT, 'var', 'app.db'));
    expect(p.UPLOAD_ROOT).toBe(path.join(SERVER_ROOT, 'var', 'files'));
  });

  test('keeps :memory: as an in-memory database', () => {
    expect(loadPaths({ DB_PATH: ':memory:' }).DB_PATH).toBe(':memory:');
  });
});
