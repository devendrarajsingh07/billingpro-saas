'use strict';

const MIN_SECRET_LENGTH = 32;

// Values copied from .env.example (or obvious stand-ins) that must never
// sign real tokens.
const PLACEHOLDER_PATTERN = /replace|change[_-]?me|your[_-]|example|placeholder|secret[_-]?key|^secret$|^password$|^test/i;

/**
 * Returns a list of problems with the JWT secrets in `env`. Empty list = OK.
 * @param {NodeJS.ProcessEnv} env
 * @returns {string[]}
 */
function findSecretProblems(env) {
  const problems = [];

  for (const name of ['JWT_SECRET', 'JWT_REFRESH_SECRET']) {
    const value = env[name] || '';
    if (value.length < MIN_SECRET_LENGTH) {
      problems.push(`${name} must be at least ${MIN_SECRET_LENGTH} characters long.`);
    }
    if (PLACEHOLDER_PATTERN.test(value)) {
      problems.push(`${name} still looks like a placeholder value. Generate a random one.`);
    }
  }

  if (env.JWT_SECRET && env.JWT_SECRET === env.JWT_REFRESH_SECRET) {
    problems.push('JWT_SECRET and JWT_REFRESH_SECRET must be different.');
  }

  return problems;
}

module.exports = { findSecretProblems, MIN_SECRET_LENGTH };
