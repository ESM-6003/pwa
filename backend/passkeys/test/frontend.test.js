import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = path => readFileSync(new URL(path, import.meta.url), 'utf8');

function loadPasskeys(configured = false) {
  const context = vm.createContext({
    window: {
      ESM_CONFIG: { passkeyApiUrl: configured ? 'https://passkeys.example' : '' },
      isSecureContext: true,
      PublicKeyCredential: function () {}
    },
    navigator: { credentials: {} }
  });
  vm.runInContext(source('../../../js/passkeys.js') + '\nglobalThis.passkeys = esmPasskeys;', context);
  return context;
}

test('explains why biometric access is unavailable and preserves supported access', () => {
  const unconfigured = loadPasskeys();
  assert.equal(unconfigured.passkeys.isSupported(), false);
  assert.match(unconfigured.passkeys.unavailableReason(), /institución.*PIN/);

  const configured = loadPasskeys(true);
  assert.equal(configured.passkeys.isSupported(), true);
  configured.window.isSecureContext = false;
  assert.match(configured.passkeys.unavailableReason(), /HTTPS/);
  configured.window.isSecureContext = true;
  configured.window.PublicKeyCredential = undefined;
  assert.match(configured.passkeys.unavailableReason(), /navegador/);
});

test('shows why passkeys are unavailable on login and retains PIN login', () => {
  const context = loadPasskeys();
  context.esmPasskeys = context.passkeys;
  context.document = { addEventListener() {} };
  context.window.addEventListener = () => {};
  vm.runInContext(source('../../../js/app.js') + '\nglobalThis.Login = ESMLoginModule;', context);
  const module = new context.Login();
  module.setupStyles = () => {};
  const container = {};
  module.render(container);
  assert.match(container.innerHTML, /aún no está habilitado por la institución/);
  assert.match(container.innerHTML, /id="btn-login"/);
  assert.doesNotMatch(container.innerHTML, /id="btn-passkey-login"/);

  context.passkeys.apiUrl = 'https://passkeys.example';
  module.render(container);
  assert.match(container.innerHTML, /id="btn-passkey-login"/);
  assert.match(container.innerHTML, /id="btn-login"/);
});

test('remembering DNI is optional, follows successful logins, and can be undone', async () => {
  const context = loadPasskeys(true);
  const values = new Map();
  const handlers = {};
  const node = () => ({
    value: '', checked: false, textContent: '', style: {}, disabled: false,
    addEventListener(type, handler) { handlers[`${this.id}:${type}`] = handler; },
    focus() {}
  });
  const nodes = Object.fromEntries(
    ['login-form', 'dni', 'pin', 'remember-dni', 'btn-login', 'btn-passkey-login',
      'dni-error', 'pin-error', 'login-errors', 'login-info']
      .map(id => [id, Object.assign(node(), { id })])
  );
  context.localStorage = {
    getItem: key => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key)
  };
  context.document = {
    getElementById: id => nodes[id],
    addEventListener() {}
  };
  context.window.addEventListener = () => {};
  context.window.location = { hash: '' };
  context.esmUtils = {
    validateDNI: () => ({ valid: true }),
    validatePIN: () => ({ valid: true }),
    showToast() {}
  };
  let success = false;
  context.esmAuth = {
    login: async () => success ? { success: true, user: { nombre: 'Usuario' } } : { success: false, error: 'Error' },
    loginWithPasskey: async () => ({ success: true, user: { nombre: 'Usuario' } })
  };
  vm.runInContext(
    source('../../../js/app.js') +
      '\nglobalThis.Login = ESMLoginModule; app = { showHomeModule() {} };',
    context
  );
  const login = new context.Login();
  login.init();
  assert.equal(nodes['remember-dni'].checked, false);
  nodes.dni.value = '12345678';
  nodes.pin.value = '123456';
  nodes['remember-dni'].checked = true;
  await login.handleLogin({ preventDefault() {} });
  assert.equal(values.has('esm_remembered_dni'), false);

  success = true;
  await login.handleLogin({ preventDefault() {} });
  assert.equal(values.get('esm_remembered_dni'), '12345678');
  assert.equal([...values.values()].includes('123456'), false);

  nodes.dni.value = '';
  nodes['remember-dni'].checked = false;
  new context.Login().init();
  assert.equal(nodes.dni.value, '12345678');
  assert.equal(nodes['remember-dni'].checked, true);
  nodes['remember-dni'].checked = false;
  handlers['remember-dni:change']();
  assert.equal(values.has('esm_remembered_dni'), false);

  nodes.dni.value = '87654321';
  nodes['remember-dni'].checked = true;
  await login.handlePasskeyLogin();
  assert.equal(values.get('esm_remembered_dni'), '87654321');
});

test('first PIN change does not ask for the temporary PIN again', () => {
  const context = loadPasskeys();
  context.esmAuth = { getUser: () => ({ pinChangeRequired: true }) };
  vm.runInContext(
    source('../../../js/modules/cambiar-pin.js') + '\nglobalThis.ChangePin = ESMChangePinModule;',
    context
  );

  const module = new context.ChangePin();
  const container = {};
  module.render(container);
  assert.match(container.innerHTML, /Cambia el PIN inicial/);
  assert.doesNotMatch(container.innerHTML, /id="current-pin"/);
  assert.match(container.innerHTML, /id="confirm-new-pin"/);

  context.esmAuth.getUser = () => ({ pinChangeRequired: false });
  module.render(container);
  assert.match(container.innerHTML, /id="current-pin"/);
});

test('users with a temporary PIN cannot navigate to other modules', () => {
  const context = loadPasskeys();
  context.window.location = { hash: '#/historial' };
  context.esmAuth = {
    isAuthenticated: () => true,
    getUser: () => ({ pinChangeRequired: true })
  };
  context.document = { addEventListener() {} };
  context.window.addEventListener = () => {};
  vm.runInContext(source('../../../js/app.js') + '\nglobalThis.App = ESMApp;', context);

  const app = new context.App();
  let redirected = false;
  app.showHomeModule = () => { redirected = true; };
  app.handleNavigation();
  assert.equal(redirected, true);
});

test('only administrators can see and navigate to terminal attendance', () => {
  const context = loadPasskeys();
  let role = 'docente';
  context.window.location = { hash: '#/fichaje-terminal' };
  context.esmAuth = {
    isAuthenticated: () => true,
    getUser: () => ({ nombre: 'Usuario', rol: role })
  };
  context.esmUtils = { showToast() {} };
  context.document = { addEventListener() {} };
  context.window.addEventListener = () => {};
  vm.runInContext(source('../../../js/app.js') + '\nglobalThis.App = ESMApp;', context);
  vm.runInContext(source('../../../js/modules/home.js') + '\nglobalThis.Home = ESMHomeModule;', context);
  const app = new context.App();
  const home = new context.Home();
  let shown = '';
  app.modules['fichaje-terminal'] = class {};
  app.showHomeModule = () => { shown = 'home'; };
  app.showModule = name => { shown = name; };

  assert.equal(app.getMenuItems(role).some(item => item.id === 'fichaje-terminal'), false);
  assert.equal(home.getHomeCards(role).some(item => item.id === 'fichaje-terminal'), false);
  assert.ok(home.getHomeCards(role).some(item => item.id === 'fichaje-personal'));
  app.handleNavigation();
  assert.equal(shown, 'home');
  assert.equal(context.window.location.hash, '#/home');

  role = 'administrador';
  assert.ok(app.getMenuItems(role).some(item => item.id === 'fichaje-terminal'));
  assert.ok(home.getHomeCards(role).some(item => item.id === 'fichaje-terminal'));
  context.window.location.hash = '#/fichaje-terminal';
  app.handleNavigation();
  assert.equal(shown, 'fichaje-terminal');
});

test('terminal attendance sends the administrator session to the backend', async () => {
  const context = loadPasskeys();
  const nodes = {
    'terminal-dni': { value: '11111111' },
    'terminal-pin': { value: '123456' }
  };
  context.localStorage = { getItem: () => 'terminal-1' };
  context.document = { getElementById: id => nodes[id] };
  context.esmAuth = { getSessionToken: () => 'admin-session' };
  context.esmUtils = {
    validateDNI: () => ({ valid: true }),
    validatePIN: () => ({ valid: true })
  };
  context.app = { showLoading() {} };
  vm.runInContext(source('../../../js/api.js') + '\nglobalThis.api = esmApi;', context);
  vm.runInContext(
    source('../../../js/modules/fichaje-terminal.js') +
      '\nglobalThis.Terminal = ESMFichajeTerminalModule;',
    context
  );
  let submitted;
  context.api.request = async (_method, _path, body) => {
    submitted = body;
    return { success: true };
  };
  const terminal = new context.Terminal();
  terminal.disableInputs = () => {};
  terminal.showSuccessMessage = () => {};
  terminal.clearInputs = () => {};
  await terminal.handleTerminalFichaje('ingreso');
  assert.equal(submitted.origen, 'terminal');
  assert.equal(submitted.terminalId, 'terminal-1');
  assert.equal(submitted.sessionToken, 'admin-session');
});

test('personal attendance requests location then passkey without confirmation dialogs', async () => {
  const context = loadPasskeys();
  const calls = [];
  context.app = { showLoading: () => {} };
  context.esmGeolocation = {
    requestLocation: async () => ({
      success: true,
      latitude: -24.783,
      longitude: -65.41,
      accuracy: 12
    })
  };
  context.esmUtils = { showToast() {} };
  context.confirm = () => { throw new Error('Unexpected confirmation dialog'); };
  vm.runInContext(
    source('../../../js/modules/fichaje-personal.js') +
      '\nglobalThis.PersonalAttendance = ESMFichajePersonalModule;',
    context
  );

  const module = new context.PersonalAttendance();
  module.submitFichajeWithPasskey = async (type, location) => {
    calls.push({ type, location });
  };
  await module.startFichaje('ingreso');

  assert.equal(calls.length, 1);
  assert.equal(calls[0].type, 'ingreso');
  assert.equal(calls[0].location.latitude, -24.783);
  assert.doesNotMatch(source('../../../js/modules/fichaje-personal.js'), /\bconfirm\s*\(/);
});

test('out-of-range attendance shows server distances without asking for PIN', async () => {
  const context = loadPasskeys(true);
  const nodes = Object.fromEntries(
    ['fichaje-form', 'fichaje-result', 'result-header', 'result-content']
      .map(id => [id, { style: {}, textContent: '', innerHTML: '' }])
  );
  const rejection = {
    success: false,
    error: 'Ubicación fuera del rango permitido',
    code: 'GEOLOCATION_OUT_OF_RANGE',
    details: { distance: 257, maxDistance: 100 }
  };
  context.fetch = async () => ({ ok: false, status: 400, json: async () => rejection });
  context.passkeys.authenticateAttendance =
    () => context.passkeys.request('/passkeys/attendance/verify', {});
  context.document = { getElementById: id => nodes[id] };
  context.app = { showLoading() {} };
  context.console = { error() {} };
  vm.runInContext(
    source('../../../js/modules/fichaje-personal.js') +
      '\nglobalThis.PersonalAttendance = ESMFichajePersonalModule;',
    context
  );
  const module = new context.PersonalAttendance();
  let pinPrompts = 0;
  module.showPinPrompt = async () => { pinPrompts++; };

  await module.submitFichajeWithPasskey('ingreso', { latitude: 0, longitude: 0, accuracy: 10 });
  assert.equal(pinPrompts, 0);
  assert.match(nodes['result-content'].textContent, /máximo de 100 metros/);
  assert.match(nodes['result-content'].textContent, /aproximadamente a 257 metros/);
  assert.equal(nodes['fichaje-result'].style.display, 'block');

  module.showErrorResult({ code: rejection.code });
  assert.match(nodes['result-content'].textContent, /debes estar cerca/);

  context.esmApi = { registrarFichaje: async () => rejection };
  await module.submitFichaje('ingreso', '123', '123456', {
    latitude: 0, longitude: 0, accuracy: 10
  });
  assert.match(nodes['result-content'].textContent, /máximo de 100 metros/);
  assert.match(nodes['result-content'].textContent, /aproximadamente a 257 metros/);

  context.passkeys.authenticateAttendance = async () => { throw new Error('Cancelada'); };
  await module.submitFichajeWithPasskey('ingreso', { latitude: 0, longitude: 0, accuracy: 10 });
  assert.equal(pinPrompts, 1);
});

test('biometric settings explain unavailable passkeys and preserve registration errors', async () => {
  const context = loadPasskeys();
  const status = { textContent: '' };
  const button = { disabled: false, textContent: '' };
  context.esmPasskeys = context.passkeys;
  context.document = {
    getElementById: id => id === 'passkey-status' ? status : button
  };
  context.esmAuth = {
    getPasskeySessionToken: () => 'token',
    getPasskeyAuthMethod: () => 'pin'
  };
  context.esmUtils = { showToast() {} };
  vm.runInContext(
    source('../../../js/modules/datos-biometricos.js') +
      '\nglobalThis.BiometricSettings = ESMDatosBiometricosModule;',
    context
  );
  const settings = new context.BiometricSettings();
  await settings.updatePasskeyStatus();
  assert.equal(button.disabled, true);
  assert.match(status.textContent, /institución/);

  context.passkeys.apiUrl = 'https://passkeys.example';
  context.passkeys.register = async () => { throw new Error('Registro cancelado'); };
  context.passkeys.hasCredential = async () => false;
  await settings.registerPasskey();
  assert.equal(button.disabled, false);
  assert.equal(status.textContent, 'Registro cancelado');
});

test('biometric settings are in the menu, not the home page', () => {
  const context = loadPasskeys();
  context.esmAuth = { getUser: () => ({ nombre: 'Usuario', rol: 'docente' }) };
  context.document = { addEventListener() {} };
  context.window.addEventListener = () => {};
  vm.runInContext(source('../../../js/app.js') + '\nglobalThis.App = ESMApp;', context);
  vm.runInContext(source('../../../js/modules/home.js') + '\nglobalThis.Home = ESMHomeModule;', context);
  const menu = new context.App().getMenuItems('docente');
  assert.ok(menu.some(item => item.id === 'datos-biometricos'));
  const container = {};
  new context.Home().render(container);
  assert.doesNotMatch(container.innerHTML, /btn-register-passkey|home-info/);
});

test('service worker does not intercept verifier requests', () => {
  const handlers = {};
  const context = vm.createContext({
    URL,
    self: {
      location: { origin: 'https://escuelademusicasalta.com' },
      registration: { scope: 'https://escuelademusicasalta.com/pwa/' },
      addEventListener: (name, handler) => { handlers[name] = handler; }
    }
  });
  const serviceWorker = source('../../../service-worker.js');
  assert.match(serviceWorker, /js\/modules\/usuarios\.js/);
  assert.match(serviceWorker, /js\/modules\/cambiar-pin\.js/);
  assert.match(serviceWorker, /js\/modules\/datos-biometricos\.js/);
  vm.runInContext(serviceWorker, context);
  for (const url of [
    'https://passkeys.example/passkeys/auth/options',
    'https://escuelademusicasalta.com/passkeys/register/options'
  ]) {
    let intercepted = false;
    handlers.fetch({
      request: { url, method: 'POST' },
      respondWith() { intercepted = true; }
    });
    assert.equal(intercepted, false);
  }
});
