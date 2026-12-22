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

test('home explains unavailable passkeys and preserves registration errors', async () => {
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
  vm.runInContext(source('../../../js/modules/home.js') + '\nglobalThis.Home = ESMHomeModule;', context);
  const home = new context.Home();
  await home.updatePasskeyStatus();
  assert.equal(button.disabled, true);
  assert.match(status.textContent, /institución/);

  context.passkeys.apiUrl = 'https://passkeys.example';
  context.passkeys.register = async () => { throw new Error('Registro cancelado'); };
  context.passkeys.hasCredential = async () => false;
  await home.registerPasskey();
  assert.equal(button.disabled, false);
  assert.equal(status.textContent, 'Registro cancelado');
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
  vm.runInContext(source('../../../service-worker.js'), context);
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
