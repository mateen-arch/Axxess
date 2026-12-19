import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

let auth;
before(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'qa-auth-secret-with-at-least-thirty-two-bytes';
  const require = createRequire(import.meta.url);
  auth = require('../../backend/dist/authUtils.js');
});

describe('auth utility behavior', () => {
  it('hashes and verifies passwords without storing the clear value', () => {
    const password = 'QaOnly-Passphrase-42!';
    const hash = auth.hashPassword(password);
    assert.match(hash, /^scrypt:/);
    assert.equal(hash.includes(password), false);
    assert.equal(auth.verifyPassword(password, hash), true);
    assert.equal(auth.verifyPassword('wrong', hash), false);
    assert.equal(auth.verifyPassword(password, 'invalid'), false);
  });
  it('signs tokens, rejects tampering, malformed values and expiry', () => {
    const payload = { id: 'qa-user', email: 'qa@example.invalid', role: 'staff', isSuperAdmin: false, fullName: 'QA User' };
    const token = auth.signToken(payload, 1);
    assert.equal(auth.verifyToken(token)?.id, payload.id);
    assert.equal(auth.verifyToken(`${token.slice(0, -1)}x`), null);
    assert.equal(auth.verifyToken('not-a-token'), null);
    assert.equal(auth.verifyToken(auth.signToken(payload, -1)), null);
  });
});
