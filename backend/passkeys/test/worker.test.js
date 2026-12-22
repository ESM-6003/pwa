import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import worker from '../src/index.js';

const env = {
  ALLOWED_ORIGIN: 'https://escuelademusicasalta.com'
};

test('health endpoint is available without exposing account data', async () => {
  const response = await worker.fetch(
    new Request('https://passkeys.example/health'),
    env
  );

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true });
});

test('rejects API calls from an unapproved origin', async () => {
  const response = await worker.fetch(
    new Request('https://passkeys.example/passkeys/auth/options', {
      method: 'POST',
      headers: {
        Origin: 'https://attacker.example',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ dni: '12345678' })
    }),
    env
  );

  assert.equal(response.status, 403);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), null);
});

test('allows preflight only for the institutional origin', async () => {
  const response = await worker.fetch(
    new Request('https://passkeys.example/passkeys/auth/options', {
      method: 'OPTIONS',
      headers: {
        Origin: env.ALLOWED_ORIGIN,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'authorization,content-type'
      }
    }),
    env
  );

  assert.equal(response.status, 204);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), env.ALLOWED_ORIGIN);
  assert.match(response.headers.get('Access-Control-Allow-Headers'), /Authorization/i);
});

test('requires a recent PIN login before registering a passkey', async () => {
  const secret = 'test-secret';
  const now = Math.floor(Date.now() / 1000);
  const sessions = [
    { method: 'pin', iat: now - 301 },
    { method: 'passkey', iat: now }
  ];

  for (const session of sessions) {
    const claims = {
      sub: 'user-1',
      dni: '12345678',
      ...session,
      exp: now + 3600
    };
    const encoded = Buffer.from(JSON.stringify(claims)).toString('base64url');
    const signature = createHmac('sha256', secret).update(encoded).digest('base64url');
    const response = await worker.fetch(
      new Request('https://passkeys.example/passkeys/register/options', {
        method: 'POST',
        headers: {
          Origin: env.ALLOWED_ORIGIN,
          Authorization: `Bearer ${encoded}.${signature}`,
          'Content-Type': 'application/json'
        },
        body: '{}'
      }),
      { ...env, ESM_PASSKEY_HMAC_SECRET: secret }
    );

    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /iniciar sesión con PIN/i);
  }
});
