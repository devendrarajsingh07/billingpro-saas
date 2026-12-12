'use strict';

/**
 * Regression tests for the security review fixes:
 *  1. 2FA challenge token can't be used as an access token
 *  2. 2FA can't be reset via re-enrollment
 *  3. Cross-tenant reads through sales-order status / notification read-back
 *  4. Weak JWT secrets refused in production
 *  6. Invoices can't be created already paid / with server-owned fields
 * (Microsoft sign-in, item 5, lives in microsoft-login.test.js.)
 */

const request = require('supertest');
const speakeasy = require('speakeasy');
const { getApp, getDb, seedCompany, getToken } = require('./setup');

let app, db, tokenA, tokenB;

const PASSWORD = 'TestPass123!';

async function registerAndLogin(email, companyName) {
  await request(app).post('/api/v1/auth/register').send({
    name: `${companyName} Owner`, email, password: PASSWORD, company_name: companyName,
  });
  const res = await request(app).post('/api/v1/auth/login').send({ email, password: PASSWORD });
  return res.body.data.accessToken;
}

beforeAll(async () => {
  app = getApp();
  db = getDb();
  await seedCompany(app);
  tokenA = await getToken(app);
  tokenB = await registerAndLogin('tenant-b@test.com', 'Tenant B');
});

// ── 1 & 2: two-factor authentication ──────────────────────────────
describe('2FA hardening', () => {
  const email = 'twofa-user@test.com';
  let userToken, secret;

  beforeAll(async () => {
    userToken = await registerAndLogin(email, 'TwoFA Co');
    const enroll = await request(app)
      .post('/api/v1/auth/2fa/enroll')
      .set('Authorization', `Bearer ${userToken}`);
    secret = enroll.body.data.secret;
    const code = speakeasy.totp({ secret, encoding: 'base32' });
    const verify = await request(app)
      .post('/api/v1/auth/2fa/enroll/verify')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ code });
    expect(verify.status).toBe(200);
  });

  async function passwordStep() {
    const res = await request(app).post('/api/v1/auth/login').send({ email, password: PASSWORD });
    expect(res.body.data.requiresTwoFactor).toBe(true);
    return res.body.data.tempToken;
  }

  test('the 2FA challenge token is rejected as a Bearer token', async () => {
    const tempToken = await passwordStep();
    const res = await request(app)
      .get('/api/v1/customers')
      .set('Authorization', `Bearer ${tempToken}`);
    expect(res.status).toBe(401);
  });

  test('the challenge token cannot reach the 2FA enroll endpoint either', async () => {
    const tempToken = await passwordStep();
    const res = await request(app)
      .post('/api/v1/auth/2fa/enroll')
      .set('Authorization', `Bearer ${tempToken}`);
    expect(res.status).toBe(401);
    const row = db.prepare('SELECT totp_enabled FROM users WHERE email = ?').get(email);
    expect(row.totp_enabled).toBe(1);
  });

  test('a refresh token is rejected as a Bearer token', async () => {
    const reg = await request(app).post('/api/v1/auth/login').send({ email: 'tenant-b@test.com', password: PASSWORD });
    const res = await request(app)
      .get('/api/v1/customers')
      .set('Authorization', `Bearer ${reg.body.data.refreshToken}`);
    expect(res.status).toBe(401);
  });

  test('an access token is rejected by the 2FA verify step', async () => {
    const code = speakeasy.totp({ secret, encoding: 'base32' });
    const res = await request(app)
      .post('/api/v1/auth/2fa/verify')
      .send({ tempToken: userToken, totpToken: code });
    expect(res.status).toBe(401);
  });

  test('password + correct code still completes login', async () => {
    const tempToken = await passwordStep();
    const code = speakeasy.totp({ secret, encoding: 'base32' });
    const res = await request(app)
      .post('/api/v1/auth/2fa/verify')
      .send({ tempToken, totpToken: code });
    expect(res.status).toBe(200);
    const access = res.body.data.accessToken;
    const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${access}`);
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe(email);
  });

  test('re-enrolling while 2FA is on is refused and leaves 2FA enabled', async () => {
    const tempToken = await passwordStep();
    const code = speakeasy.totp({ secret, encoding: 'base32' });
    const login = await request(app).post('/api/v1/auth/2fa/verify').send({ tempToken, totpToken: code });
    const access = login.body.data.accessToken;

    const res = await request(app)
      .post('/api/v1/auth/2fa/enroll')
      .set('Authorization', `Bearer ${access}`);
    expect(res.status).toBe(400);

    const row = db.prepare('SELECT totp_enabled, totp_secret FROM users WHERE email = ?').get(email);
    expect(row.totp_enabled).toBe(1);
    expect(row.totp_secret).toBe(secret);
  });
});

// ── 3: tenant isolation on read-backs ─────────────────────────────
describe('cross-tenant read-backs', () => {
  test("PATCH /sales-orders/:id/status can't read or change another company's order", async () => {
    const cust = await request(app)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ name: 'B Private Customer', email: 'b-private@example.com' });
    const so = await request(app)
      .post('/api/v1/sales-orders')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        customer_id: cust.body.data.id,
        notes: 'confidential to B',
        items: [{ name: 'Secret item', qty: 1, unit_price: 99999, tax_rate: 0 }],
      });
    expect(so.status).toBe(201);
    const soId = so.body.data.id;

    const res = await request(app)
      .patch(`/api/v1/sales-orders/${soId}/status`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'cancelled' });
    expect(res.status).toBe(404);
    expect(JSON.stringify(res.body)).not.toContain('confidential to B');

    const row = db.prepare('SELECT status FROM sales_orders WHERE id = ?').get(soId);
    expect(row.status).toBe('draft');

    // Owner of the order can still update it
    const own = await request(app)
      .patch(`/api/v1/sales-orders/${soId}/status`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ status: 'confirmed' });
    expect(own.status).toBe(200);
    expect(own.body.data.status).toBe('confirmed');
  });

  test("PATCH /notifications/:id/read can't read another user's notification", async () => {
    const bUser = db.prepare("SELECT id, company_id FROM users WHERE email = 'tenant-b@test.com'").get();
    const inserted = db.prepare(`
      INSERT INTO notifications (company_id, user_id, type, title, body)
      VALUES (?, ?, 'info', 'B private title', 'B private body')
    `).run(bUser.company_id, bUser.id);
    const id = inserted.lastInsertRowid;

    const res = await request(app)
      .patch(`/api/v1/notifications/${id}/read`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(res.status).toBe(404);
    expect(JSON.stringify(res.body)).not.toContain('B private');
    expect(db.prepare('SELECT is_read FROM notifications WHERE id = ?').get(id).is_read).toBe(0);

    const own = await request(app)
      .patch(`/api/v1/notifications/${id}/read`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(own.status).toBe(200);
    expect(own.body.data.is_read).toBe(1);
  });
});

// ── 6: invoice creation can't skip the payment flow ───────────────
describe('invoice creation field protection', () => {
  let customerId;

  beforeAll(async () => {
    const res = await request(app)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Invoice Guard Customer', email: 'guard@example.com' });
    customerId = res.body.data.id;
  });

  const invoiceBody = (extra = {}) => ({
    customer_id: customerId,
    date: '2026-12-01',
    items: [{ description: 'Service', qty: 1, unit_price: 500 }],
    ...extra,
  });

  test.each(['paid', 'partial', 'overdue', 'cancelled', 'viewed'])(
    'refuses to create an invoice with status "%s"', async (status) => {
      const res = await request(app)
        .post('/api/v1/invoices')
        .set('Authorization', `Bearer ${tokenA}`)
        .send(invoiceBody({ status }));
      expect(res.status).toBe(400);
    }
  );

  test('defaults to draft and ignores server-owned fields', async () => {
    const res = await request(app)
      .post('/api/v1/invoices')
      .set('Authorization', `Bearer ${tokenA}`)
      .send(invoiceBody({
        amount_paid: 500, amount_due: 0, paid_at: '2026-12-01',
        invoice_no: 'HACK-1', company_id: 999, is_deleted: 1,
      }));
    expect(res.status).toBe(201);
    const inv = res.body.data;
    expect(inv.status).toBe('draft');
    expect(inv.amount_paid).toBe(0);
    expect(inv.amount_due).toBe(500);
    expect(inv.paid_at).toBeNull();
    expect(inv.invoice_no).not.toBe('HACK-1');
    expect(inv.company_id).not.toBe(999);
    expect(inv.is_deleted).toBe(0);
  });

  test.each(['draft', 'pending', 'sent'])('still allows creating as "%s"', async (status) => {
    const res = await request(app)
      .post('/api/v1/invoices')
      .set('Authorization', `Bearer ${tokenA}`)
      .send(invoiceBody({ status }));
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe(status);
  });
});

// ── 4: production refuses weak JWT secrets ────────────────────────
describe('JWT secret checks', () => {
  const { findSecretProblems } = require('../config/secretCheck');
  const strong = (c) => c.repeat(64);

  test('flags placeholders, short values and reused secrets', () => {
    expect(findSecretProblems({
      JWT_SECRET: 'replace_with_a_long_random_string_for_access_tokens',
      JWT_REFRESH_SECRET: 'replace_with_a_long_random_string_for_refresh_tokens',
    }).length).toBeGreaterThan(0);
    expect(findSecretProblems({ JWT_SECRET: 'short', JWT_REFRESH_SECRET: strong('b') }).length).toBeGreaterThan(0);
    expect(findSecretProblems({ JWT_SECRET: strong('a'), JWT_REFRESH_SECRET: strong('a') }))
      .toContain('JWT_SECRET and JWT_REFRESH_SECRET must be different.');
  });

  test('accepts long random secrets', () => {
    const crypto = require('crypto');
    expect(findSecretProblems({
      JWT_SECRET: crypto.randomBytes(48).toString('hex'),
      JWT_REFRESH_SECRET: crypto.randomBytes(48).toString('hex'),
    })).toEqual([]);
  });

  test('config refuses to load in production with placeholder secrets', () => {
    const saved = { ...process.env };
    try {
      Object.assign(process.env, {
        NODE_ENV: 'production',
        JWT_SECRET: 'replace_with_a_long_random_string_for_access_tokens',
        JWT_REFRESH_SECRET: 'replace_with_a_long_random_string_for_refresh_tokens',
      });
      jest.isolateModules(() => {
        expect(() => require('../config/env')).toThrow(/Insecure JWT secrets/);
      });
    } finally {
      process.env = saved;
    }
  });
});
