import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import worker from '../src/index.js';

const env = {
  ALLOWED_ORIGIN: 'https://esm-6003.github.io'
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

test('allows preflight for the configured application origin', async () => {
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

test('attendance checks the account and credential concurrently without bypassing either check', async () => {
  const secret = 'test-secret';
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    sub: 'user-1', dni: '12345678', method: 'pin', iat: now, exp: now + 3600,
    sessionVersion: 'version-1'
  };
  const encoded = Buffer.from(JSON.stringify(claims)).toString('base64url');
  const signature = createHmac('sha256', secret).update(encoded).digest('base64url');

  for (const [path, body, enabled] of [
    ['/passkeys/attendance/options', { tipo: 'ingreso', lat: -24, lng: -65, accuracy: 10 }, false],
    ['/passkeys/attendance/options', { tipo: 'ingreso', lat: -24, lng: -65, accuracy: 10 }, true],
    ['/passkeys/attendance/verify', { credential: { id: 'credential-1' } }, false],
    ['/passkeys/attendance/verify', { credential: { id: 'credential-1' } }, true]
  ]) {
    let startLookup;
    let startCredential;
    let finishLookup;
    let finishCredential;
    const lookupStarted = new Promise(resolve => { startLookup = resolve; });
    const credentialStarted = new Promise(resolve => { startCredential = resolve; });
    const lookupResult = new Promise(resolve => { finishLookup = resolve; });
    const credentialResult = new Promise(resolve => { finishCredential = resolve; });
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async url => {
      assert.equal(new URL(url).searchParams.get('path'), 'internal/passkey/user-lookup');
      startLookup();
      return { ok: true, json: () => lookupResult };
    };
    const db = {
      prepare(sql) {
        assert.match(sql, /FROM passkey_credentials/);
        return {
          bind() {
            return {
              all() { startCredential(); return credentialResult; },
              first() { startCredential(); return credentialResult; }
            };
          }
        };
      }
    };
    const request = new Request(`https://passkeys.example${path}`, {
      method: 'POST',
      headers: {
        Origin: env.ALLOWED_ORIGIN,
        Authorization: `Bearer ${encoded}.${signature}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });
    const responsePromise = worker.fetch(request, {
      ...env, DB: db, GAS_WEB_APP_URL: 'https://gas.example/exec',
      ESM_PASSKEY_HMAC_SECRET: secret
    });
    let timeout;
    try {
      await Promise.race([
        Promise.all([lookupStarted, credentialStarted]),
        new Promise((_, reject) => {
          timeout = setTimeout(() => reject(new Error('Account and credential checks did not start concurrently')), 2000);
        })
      ]);
      finishLookup({ success: enabled });
      finishCredential(path.endsWith('/options')
        ? { results: enabled ? [] : [{ credential_id: 'credential-1', transports: '[]' }] }
        : enabled ? null : { credential_id: 'credential-1' });
      const response = await responsePromise;
      assert.equal(response.status, 400);
      const expected = !enabled ? 'La cuenta no está habilitada'
        : path.endsWith('/options') ? 'No hay una passkey registrada para esta cuenta'
          : 'La passkey no pertenece a esta cuenta';
      assert.equal((await response.json()).error, expected);
    } finally {
      clearTimeout(timeout);
      finishLookup({ success: false });
      finishCredential(path.endsWith('/options') ? { results: [] } : null);
      await responsePromise;
      globalThis.fetch = originalFetch;
    }
  }
});
