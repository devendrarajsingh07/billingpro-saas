'use strict';

/**
 * JWT `type` claim values. Access and 2FA-challenge tokens share JWT_SECRET,
 * so every verifier must check the type it expects.
 */
const TOKEN_TYPES = Object.freeze({
  ACCESS: 'access',
  REFRESH: 'refresh',
  TWO_FACTOR_CHALLENGE: '2fa_challenge',
});

module.exports = { TOKEN_TYPES };
