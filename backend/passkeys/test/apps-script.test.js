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
      ['ID', 'DNI', 'Nombre', 'Apellido', 'Email', 'Rol', 'Estado', 'PIN Hash', 'PIN Salt', 'Debe cambiar PIN'],
      ['user-1', 11111111, 'Ana', 'Uno', '', 'docente', 'activo', '123456', ''],
      ['user-2', 22222222, 'Beto', 'Dos', '', 'docente', 'activo', '654321', ''],
      ['admin-1', 99999999, 'Ada', 'Admin', '', 'admin', 'activo', '999999', '']
    ],
    fichajes: [
      ['ID'],
      ['f-1', new Date().toISOString(), '', 11111111],
      ['f-2', new Date().toISOString(), '', 22222222]
    ],
    terminales: [
      ['ID', 'Nombre', 'Ubicación', 'Estado'],
      ['terminal-1', 'Terminal', '', 'activa']
    ]
  };
  const properties = new Map();
  properties.set('ESM_PIN_HMAC_SECRET', 'test-pin-secret');
  const bytes = value => Buffer.from(value);
  const getSheet = name => {
    if (!sheets[name]) sheets[name] = [];
    const rows = sheets[name];
    return {
      getDataRange: () => ({ getValues: () => rows }),
      getLastRow: () => rows.length,
      appendRow: values => rows.push([...values]),
      getRange: (startRow, startColumn, rowCount = 1, columnCount = 1) => ({
        getValue: () => rows[startRow - 1]?.[startColumn - 1] ?? '',
        setValue: value => {
          while (rows.length < startRow) rows.push([]);
          while (rows[startRow - 1].length < startColumn) rows[startRow - 1].push('');
          rows[startRow - 1][startColumn - 1] = value;
        },
        setNumberFormat: () => {},
        setValues: values => {
          values.forEach((valueRow, rowIndex) => {
            const targetRow = startRow - 1 + rowIndex;
            while (rows.length <= targetRow) rows.push([]);
            valueRow.forEach((value, columnIndex) => {
              rows[targetRow][startColumn - 1 + columnIndex] = value;
            });
          });
        }
      })
    };
  };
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
        getSheetByName: getSheet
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
  return { context, post, sheets };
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

test('admin-created accounts must replace the initial PIN before using the app', () => {
  const { context, post, sheets } = loadBackend();
  const adminLogin = post('auth/validate', { dni: '99999999', pin: '999999' });
  const created = post('users/create', {
    sessionToken: adminLogin.sessionToken,
    dni: '33333333',
    nombre: 'Carla',
    apellido: 'Tres',
    email: '',
    rol: 'docente',
    initialPin: '123456'
  });

  assert.equal(created.success, true);
  const storedUser = context.findUser('33333333');
  assert.equal(storedUser.pinChangeRequired, true);
  assert.notEqual(storedUser.pin, '123456');
  assert.ok(storedUser.pinSalt);
  assert.ok(storedUser.sessionVersion);

  const initialLogin = post('auth/validate', { dni: '33333333', pin: '123456' });
  assert.equal(initialLogin.user.pinChangeRequired, true);
  assert.equal(post('historial', { sessionToken: initialLogin.sessionToken }).code, 'SESSION_EXPIRED');
  assert.equal(post('fichaje/registrar', {
    dni: '33333333',
    pin: '123456',
    tipo: 'ingreso',
    origen: 'celular',
    lat: -24.783,
    lng: -65.410,
    accuracy: 10
  }).code, 'PIN_CHANGE_REQUIRED');
  assert.equal(context.lookupUserForPasskey_({ dni: '33333333' }).success, false);

  const unchanged = post('users/change-pin', {
    sessionToken: initialLogin.sessionToken,
    newPin: '123456'
  });
  assert.equal(unchanged.code, 'PIN_UNCHANGED');

  const changed = post('users/change-pin', {
    sessionToken: initialLogin.sessionToken,
    newPin: '456789'
  });
  assert.equal(changed.success, true);
  assert.equal(context.findUser('33333333').pinChangeRequired, false);
  assert.equal(post('historial', { sessionToken: initialLogin.sessionToken }).code, 'SESSION_EXPIRED');
  assert.equal(context.lookupUserForPasskey_({
    dni: '33333333',
    userId: storedUser.id,
    sessionVersion: storedUser.sessionVersion,
    requireSessionVersion: true
  }).success, false);

  const nextLogin = post('auth/validate', { dni: '33333333', pin: '456789' });
  assert.equal(nextLogin.success, true);
  assert.equal(nextLogin.user.pinChangeRequired, false);
  assert.equal(post('auth/validate', { dni: '33333333', pin: '123456' }).success, false);
  assert.equal(sheets.usuarios.length, 5);
});

test('terminal attendance requires an active administrator session and authorized terminal', () => {
  const { post, sheets } = loadBackend();
  const admin = post('auth/validate', { dni: '99999999', pin: '999999' });
  const teacher = post('auth/validate', { dni: '11111111', pin: '123456' });
  const attendance = {
    dni: '11111111', pin: '123456', tipo: 'ingreso', origen: 'terminal',
    terminalId: 'terminal-1'
  };
  const originalCount = sheets.fichajes.length;

  assert.equal(post('fichaje/registrar', attendance).code, 'SESSION_EXPIRED');
  assert.equal(post('fichaje/registrar', {
    ...attendance, sessionToken: teacher.sessionToken
  }).code, 'FORBIDDEN');
  assert.equal(post('fichaje/registrar', {
    ...attendance, sessionToken: admin.sessionToken, terminalId: null
  }).code, 'TERMINAL_NOT_FOUND');
  assert.equal(post('fichaje/registrar', {
    ...attendance, sessionToken: admin.sessionToken, terminalId: 'other'
  }).code, 'TERMINAL_NOT_FOUND');
  assert.equal(sheets.fichajes.length, originalCount);

  const success = post('fichaje/registrar', { ...attendance, sessionToken: admin.sessionToken });
  assert.equal(success.success, true);
  assert.equal(sheets.fichajes.length, originalCount + 1);
  assert.equal(sheets.fichajes.at(-1)[3], '11111111');

  sheets.usuarios[3][6] = 'inactivo';
  assert.equal(post('fichaje/registrar', {
    ...attendance, sessionToken: admin.sessionToken
  }).code, 'SESSION_EXPIRED');
  assert.equal(sheets.fichajes.length, originalCount + 1);
});

test('user creation is admin-only and rejects duplicate DNI values', () => {
  const { post, sheets } = loadBackend();
  const teacherLogin = post('auth/validate', { dni: '11111111', pin: '123456' });
  const adminLogin = post('auth/validate', { dni: '99999999', pin: '999999' });
  const details = {
    dni: '44444444',
    nombre: 'Diego',
    apellido: 'Cuatro',
    rol: 'docente',
    initialPin: '234567'
  };

  const forbidden = post('users/create', { ...details, sessionToken: teacherLogin.sessionToken });
  assert.equal(forbidden.code, 'FORBIDDEN');

  const duplicate = post('users/create', {
    ...details,
    dni: '11111111',
    sessionToken: adminLogin.sessionToken
  });
  assert.equal(duplicate.code, 'DUPLICATE_DNI');
  assert.equal(sheets.usuarios.length, 4);
});

test('changing an established PIN requires the current PIN', () => {
  const { post, context } = loadBackend();
  const login = post('auth/validate', { dni: '22222222', pin: '654321' });

  const rejected = post('users/change-pin', {
    sessionToken: login.sessionToken,
    currentPin: '000000',
    newPin: '123987'
  });
  assert.equal(rejected.code, 'INVALID_CURRENT_PIN');

  const changed = post('users/change-pin', {
    sessionToken: login.sessionToken,
    currentPin: '654321',
    newPin: '123987'
  });
  assert.equal(changed.success, true);
  assert.equal(context.findUser('22222222').pinChangeRequired, false);
  assert.equal(post('historial', { sessionToken: login.sessionToken }).code, 'SESSION_EXPIRED');
  assert.ok(changed.sessionToken);
});
