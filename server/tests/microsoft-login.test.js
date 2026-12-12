'use strict';

/**
 * Microsoft sign-in: signature/audience/issuer verification, tenant
 * restriction, and that only a trusted email is matched to an account.
 * Microsoft's JWKS endpoint is replaced with a local test key.
 */

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { getApp, seedCompany } = require('./setup');

const CLIENT_ID = 'test-ms-client-id';
const CONSUMER_TID = '9188040d-6c67-4c5b-b112-36a304b66dad';
const ORG_TID = '11111111-2222-3333-4444-555555555555';
const OTHER_TID = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const KID = 'test-key-1';

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const attacker = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });

let AuthService;
let fetchCalls = 0;
const realFetch = global.fetch;
const savedTenant = process.env.MICROSOFT_TENANT_ID;

function msToken(claims = {}, { key = privateKey, kid = KID, tid = CONSUMER_TID, audience = CLIENT_ID } = {}) {
  return jwt.sign(
    { tid, oid: 'oid-123', email: 'owner@test.com', ...claims },
    key,
    {
      algorithm: 'RS256',
      keyid: kid,
      audience,
      issuer: `https://login.microsoftonline.com/${tid}/v2.0`,
      expiresIn: '5m',
    }
  );
}

beforeAll(async () => {
  const app = getApp();
  await seedCompany(app);
  AuthService = require('../services/AuthService');
  process.env.MICROSOFT_CLIENT_ID = CLIENT_ID;

  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: KID, use: 'sig', alg: 'RS256' };
  global.fetch = async (url) => {
    fetchCalls += 1;
    if (!String(url).includes('login.microsoftonline.com')) throw new Error(`unexpected fetch ${url}`);
    return { ok: true, json: async () => ({ keys: [jwk] }) };
  };
});

beforeEach(() => {
  process.env.MICROSOFT_TENANT_ID = 'common';
  AuthService._resetMicrosoftKeyCache();
});

afterAll(() => {
  global.fetch = realFetch;
  if (savedTenant === undefined) delete process.env.MICROSOFT_TENANT_ID;
  else process.env.MICROSOFT_TENANT_ID = savedTenant;
  delete process.env.MICROSOFT_CLIENT_ID;
});

describe('loginWithMicrosoft', () => {
  test('logs in a personal Microsoft account with a valid token', async () => {
    const result = await AuthService.loginWithMicrosoft(msToken());
    expect(result.accessToken).toBeTruthy();
    expect(result.user.email).toBe('owner@test.com');
  });

  test('caches signing keys between logins', async () => {
    const before = fetchCalls;
    await AuthService.loginWithMicrosoft(msToken());
    await AuthService.loginWithMicrosoft(msToken());
    expect(fetchCalls - before).toBe(1);
  });

  test('rejects a token signed with a different key', async () => {
    await expect(AuthService.loginWithMicrosoft(msToken({}, { key: attacker.privateKey })))
      .rejects.toThrow(/verification failed/);
  });

  test('rejects a token issued for another app', async () => {
    await expect(AuthService.loginWithMicrosoft(msToken({}, { audience: 'someone-elses-app' })))
      .rejects.toThrow(/verification failed/);
  });

  test('rejects a token whose issuer does not match its tenant', async () => {
    const forged = jwt.sign(
      { tid: ORG_TID, email: 'owner@test.com', xms_edov: true },
      privateKey,
      { algorithm: 'RS256', keyid: KID, audience: CLIENT_ID,
        issuer: `https://login.microsoftonline.com/${OTHER_TID}/v2.0`, expiresIn: '5m' }
    );
    await expect(AuthService.loginWithMicrosoft(forged)).rejects.toThrow(/verification failed/);
  });

  test('never logs in by preferred_username', async () => {
    const token = msToken({ email: undefined, preferred_username: 'owner@test.com' }, { tid: ORG_TID });
    await expect(AuthService.loginWithMicrosoft(token)).rejects.toThrow(/verified email/);
  });

  test('rejects an unverified work-account email under the "common" setting', async () => {
    await expect(AuthService.loginWithMicrosoft(msToken({}, { tid: ORG_TID })))
      .rejects.toThrow(/verified email/);
  });

  test('accepts a work-account email Microsoft marks as domain-verified', async () => {
    const result = await AuthService.loginWithMicrosoft(msToken({ xms_edov: true }, { tid: ORG_TID }));
    expect(result.user.email).toBe('owner@test.com');
  });

  test('when locked to one tenant, rejects tokens from any other tenant', async () => {
    process.env.MICROSOFT_TENANT_ID = ORG_TID;
    await expect(AuthService.loginWithMicrosoft(msToken({ xms_edov: true }, { tid: OTHER_TID })))
      .rejects.toThrow(/verification failed/);
    // ...and trusts the email from its own tenant
    const result = await AuthService.loginWithMicrosoft(msToken({}, { tid: ORG_TID }));
    expect(result.user.email).toBe('owner@test.com');
  });

  test('rejects a malformed or missing token', async () => {
    await expect(AuthService.loginWithMicrosoft('not-a-jwt')).rejects.toThrow(/verification failed/);
    await expect(AuthService.loginWithMicrosoft(undefined)).rejects.toThrow(/no ID token/);
  });
});
