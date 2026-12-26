class ESMPasskeys {
  constructor() {
    this.apiUrl = (window.ESM_CONFIG && window.ESM_CONFIG.passkeyApiUrl || '').replace(/\/+$/, '');
  }

  isConfigured() {
    return Boolean(this.apiUrl);
  }

  isSupported() {
    return !this.unavailableReason();
  }

  unavailableReason() {
    if (!this.isConfigured()) {
      return 'El acceso con huella o rostro aún no está habilitado por la institución. Usa tu PIN.';
    }
    if (!window.isSecureContext) {
      return 'Para usar huella o rostro, abre la aplicación mediante HTTPS. También puedes usar tu PIN.';
    }
    if (!window.PublicKeyCredential || !navigator.credentials) {
      return 'Este navegador no admite passkeys. Usa tu PIN o prueba con un navegador compatible.';
    }
    return '';
  }

  async register() {
    this.requireSupport();
    if (esmAuth.getPasskeyAuthMethod() !== 'pin') {
      throw new Error('Para registrar otra passkey, cierra sesión e inicia nuevamente con DNI y PIN.');
    }
    const token = esmAuth.getPasskeySessionToken();
    if (!token) {
      throw new Error('Vuelve a iniciar sesión con DNI y PIN para habilitar passkeys.');
    }

    const result = await this.request('/passkeys/register/options', {}, token);
    const credential = await navigator.credentials.create({
      publicKey: this.creationOptions(result.options)
    });
    if (!credential) throw new Error('No se completó el registro de la passkey.');

    return this.request('/passkeys/register/verify', {
      credential: this.serializeCredential(credential)
    }, token);
  }

  async login(dni) {
    this.requireSupport();
    const result = await this.request('/passkeys/auth/options', { dni: String(dni).trim() });
    const credential = await navigator.credentials.get({
      publicKey: this.requestOptions(result.options)
    });
    if (!credential) throw new Error('No se completó la autenticación con passkey.');

    return this.request('/passkeys/auth/verify', {
      dni: String(dni).trim(),
      credential: this.serializeCredential(credential)
    });
  }

  async hasCredential() {
    const token = esmAuth.getPasskeySessionToken();
    if (!token || !this.isSupported()) return false;
    const result = await this.request('/passkeys/status', {}, token);
    return result.registered === true;
  }

  async authenticateAttendance(data) {
    this.requireSupport();
    const token = esmAuth.getPasskeySessionToken();
    if (!token) throw new Error('La sesión no permite autenticación con passkey. Inicia sesión nuevamente.');

    const result = await this.request('/passkeys/attendance/options', data, token);
    const credential = await navigator.credentials.get({
      publicKey: this.requestOptions(result.options)
    });
    if (!credential) throw new Error('Se canceló la autenticación con passkey.');

    return this.request('/passkeys/attendance/verify', {
      credential: this.serializeCredential(credential)
    }, token);
  }

  async request(path, body, token = '') {
    if (!this.isConfigured()) {
      throw new Error('El servicio de passkeys todavía no está configurado.');
    }

    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(`${this.apiUrl}${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      cache: 'no-store'
    });
    const result = await response.json();
    if (!response.ok || !result.success) {
      const error = new Error(result.error || `Error del servicio de passkeys (${response.status}).`);
      error.code = result.code;
      error.details = result.details;
      throw error;
    }
    return result;
  }

  creationOptions(options) {
    return {
      ...options,
      challenge: this.base64UrlToBuffer(options.challenge),
      user: {
        ...options.user,
        id: this.base64UrlToBuffer(options.user.id)
      },
      excludeCredentials: (options.excludeCredentials || []).map(item => ({
        ...item,
        id: this.base64UrlToBuffer(item.id)
      }))
    };
  }

  requestOptions(options) {
    return {
      ...options,
      challenge: this.base64UrlToBuffer(options.challenge),
      allowCredentials: (options.allowCredentials || []).map(item => ({
        ...item,
        id: this.base64UrlToBuffer(item.id)
      }))
    };
  }

  serializeCredential(credential) {
    const response = credential.response;
    const result = {
      id: credential.id,
      rawId: this.bufferToBase64Url(credential.rawId),
      type: credential.type,
      authenticatorAttachment: credential.authenticatorAttachment,
      clientExtensionResults: credential.getClientExtensionResults(),
      response: {
        clientDataJSON: this.bufferToBase64Url(response.clientDataJSON)
      }
    };

    if (response.attestationObject) {
      result.response.attestationObject = this.bufferToBase64Url(response.attestationObject);
      if (typeof response.getTransports === 'function') {
        result.response.transports = response.getTransports();
      }
    } else {
      result.response.authenticatorData = this.bufferToBase64Url(response.authenticatorData);
      result.response.signature = this.bufferToBase64Url(response.signature);
      if (response.userHandle) {
        result.response.userHandle = this.bufferToBase64Url(response.userHandle);
      }
    }

    return result;
  }

  bufferToBase64Url(buffer) {
    let binary = '';
    for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  base64UrlToBuffer(value) {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(base64 + '='.repeat((4 - base64.length % 4) % 4));
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
    return bytes.buffer;
  }

  requireSupport() {
    const reason = this.unavailableReason();
    if (reason) throw new Error(reason);
  }
}

const esmPasskeys = new ESMPasskeys();
