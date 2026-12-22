// Carga ../../Code.gs con servicios de Apps Script simulados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const code = readFileSync(new URL('../../Code.gs', import.meta.url), 'utf8');

function loadBackend() {
  const sheets = {
    usuarios: [
      ['ID', 'DNI'],
      ['user-1', 11111111, 'Ana', 'Uno', '', 'docente', 'activo', '123456', ''],
      ['user-2', 22222222, 'Beto', 'Dos', '', 'docente', 'activo', '654321', '']
    ],
    fichajes: [
      ['ID'],
      ['f-1', new Date().toISOString(), '', 11111111],
      ['f-2', new Date().toISOString(), '', 22222222]
    ]
  };
  const properties = new Map();
  const bytes = value => Buffer.from(value);
  const context = vm.createContext({
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: key => properties.get(key) ?? null,
        setProperty: (key, value) => properties.set(key, value)
      })
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    SpreadsheetApp: {
      openById: () => ({
        getSheetByName: name => ({
          getDataRange: () => ({ getValues: () => sheets[name] })
        })
      })
    },
    Utilities: {
      getUuid: randomUUID,
      computeHmacSha256Signature: (message, secret) =>
        createHmac('sha256', secret).update(message).digest(),
      base64EncodeWebSafe: value =>
        bytes(value).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      base64DecodeWebSafe: value => Buffer.from(value, 'base64url'),
      newBlob: value => ({ getDataAsString: () => bytes(value).toString('utf8') })
    },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: text => ({ setMimeType: () => JSON.parse(text) })
    }
  });
  vm.runInContext(code, context);

  const post = (path, body) => context.doPost({
    parameter: { path },
    postData: { contents: JSON.stringify(body) }
  });
  return { context, post };
}

test('history returns only the records of the signed-in user', () => {
  const { context, post } = loadBackend();
  const login = post('auth/validate', { dni: '11111111', pin: '123456' });

  const result = post('historial', { sessionToken: login.sessionToken, dni: '22222222' });

  assert.equal(result.success, true);
  assert.deepEqual(Array.from(result.data, item => item.id), ['f-1']);
  assert.equal(context.doGet({ parameter: { path: 'historial', dni: '11111111' } }).data, undefined);
});

test('history rejects missing, forged, altered and expired tokens', () => {
  const { context, post } = loadBackend();
  const { sessionToken } = post('auth/validate', { dni: '11111111', pin: '123456' });
  const [, signature] = sessionToken.split('.');
  const claims = { sub: 'user-2', dni: '22222222', exp: Math.floor(Date.now() / 1000) + 60 };
  const encoded = Buffer.from(JSON.stringify(claims)).toString('base64url');
  const expired = context.signSessionToken_(
    { id: 'user-1', dni: '11111111' }, context.getSessionSecret_(), -1);

  for (const token of [
    undefined,
    Buffer.from(JSON.stringify({ userId: 'user-1' })).toString('base64'),
    `${encoded}.${signature}`,
    expired
  ]) {
    const result = post('historial', { sessionToken: token });
    assert.equal(result.code, 'SESSION_EXPIRED');
    assert.equal(result.data, undefined);
  }
});
