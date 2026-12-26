/**
 * Authentication Module - ESM Salta PWA
 * Gestiona login, registro y sesiones de usuario
 */

class ESMAuth {
  constructor() {
    this.currentUser = this.loadUser();
    this.sessionToken = this.loadSessionToken();
    this.passkeySessionToken = this.loadPasskeySessionToken();
    this.passkeyAuthMethod = localStorage.getItem('esm_passkey_auth_method');
    this.maxFailedAttempts = 5;
    this.lockoutDuration = 15 * 60 * 1000; // 15 minutos
  }

  /**
   * Login del usuario
   */
  async login(dni, pin) {
    if (this.isLockedOut(dni)) {
      return {
        success: false,
        error: 'Cuenta bloqueada por demasiados intentos. Intenta más tarde.',
        code: 'ACCOUNT_LOCKED'
      };
    }

    try {
      const response = await esmApi.validateCredentials(dni, pin);

      if (!response.success) {
        if (['INVALID_CREDENTIALS', 'USER_NOT_FOUND'].includes(response.code)) {
          this.recordFailedAttempt(dni);
        }
        return response;
      }

      // Guardár usuario y token
      this.setUser(response.user);
      this.setSessionToken(response.sessionToken);
      this.setPasskeySessionToken(response.passkeySessionToken, 'pin');
      this.clearFailedAttempts(dni);

      console.log('[Auth] Login exitoso:', response.user.nombre);
      return response;
    } catch (error) {
      console.error('[Auth] Error en login:', error);

      return {
        success: false,
        error: 'Error de conexión. Verifica tu conexión a internet.',
        code: 'NETWORK_ERROR'
      };
    }
  }

  async loginWithPasskey(dni) {
    if (this.isLockedOut(dni)) {
      return {
        success: false,
        error: 'Cuenta bloqueada por demasiados intentos. Intenta más tarde.',
        code: 'ACCOUNT_LOCKED'
      };
    }

    try {
      const response = await esmPasskeys.login(dni);
      if (!response.success) {
        this.recordFailedAttempt(dni);
        return response;
      }

      this.setUser(response.user);
      this.setSessionToken(response.sessionToken);
      this.setPasskeySessionToken(response.sessionToken, 'passkey');
      this.clearFailedAttempts(dni);
      return response;
    } catch (error) {
      console.error('[Auth] Error en login con passkey:', error);
      return {
        success: false,
        error: error.message || 'No se pudo completar la autenticación con passkey.',
        code: 'PASSKEY_ERROR'
      };
    }
  }

  async changePin(currentPin, newPin) {
    const response = await esmApi.changePin(
      this.getSessionToken(),
      currentPin,
      newPin
    );
    if (response.success && this.currentUser) {
      this.setSessionToken(response.sessionToken);
      this.setPasskeySessionToken(response.passkeySessionToken, 'pin');
      this.currentUser = { ...this.currentUser, pinChangeRequired: false };
      localStorage.setItem('esm_user', JSON.stringify(this.currentUser));
    }
    return response;
  }

  /**
   * Logout del usuario
   */
  logout() {
    this.clearUser();
    this.clearSessionToken();
    console.log('[Auth] Logout exitoso');
    
    return {
      success: true,
      message: 'Sesión cerrada'
    };
  }

  /**
   * Verificar si usuario está autenticado
   */
  isAuthenticated() {
    return !!this.currentUser && !!this.sessionToken;
  }

  /**
   * Obtener usuario actual
   */
  getUser() {
    return this.currentUser;
  }

  /**
   * Obtener token de sesión
   */
  getSessionToken() {
    return this.sessionToken;
  }

  /**
   * Guardar usuario en localStorage
   */
  setUser(user) {
    this.currentUser = user;
    localStorage.setItem('esm_user', JSON.stringify(user));
    localStorage.setItem('esm_login_time', new Date().toISOString());
  }

  /**
   * Cargar usuario de localStorage
   */
  loadUser() {
    try {
      const user = localStorage.getItem('esm_user');
      return user ? JSON.parse(user) : null;
    } catch (e) {
      console.error('[Auth] Error al cargar usuario:', e);
      return null;
    }
  }

  /**
   * Limpiar usuario
   */
  clearUser() {
    this.currentUser = null;
    localStorage.removeItem('esm_user');
    localStorage.removeItem('esm_login_time');
  }

  /**
   * Guardar token de sesión
   */
  setSessionToken(token) {
    this.sessionToken = token;
    localStorage.setItem('esm_session_token', token);
  }

  setPasskeySessionToken(token, method = null) {
    this.passkeySessionToken = token || null;
    if (this.passkeySessionToken) {
      localStorage.setItem('esm_passkey_session_token', this.passkeySessionToken);
      this.passkeyAuthMethod = method;
      localStorage.setItem('esm_passkey_auth_method', method || '');
    } else {
      localStorage.removeItem('esm_passkey_session_token');
      this.passkeyAuthMethod = null;
      localStorage.removeItem('esm_passkey_auth_method');
    }
  }

  getPasskeySessionToken() {
    return this.passkeySessionToken;
  }

  getPasskeyAuthMethod() {
    return this.passkeyAuthMethod;
  }

  /**
   * Cargar token de sesión
   */
  loadSessionToken() {
    return localStorage.getItem('esm_session_token');
  }

  loadPasskeySessionToken() {
    return localStorage.getItem('esm_passkey_session_token');
  }

  /**
   * Limpiar token de sesión
   */
  clearSessionToken() {
    this.sessionToken = null;
    localStorage.removeItem('esm_session_token');
    this.setPasskeySessionToken(null);
  }

  /**
   * Registrar intento fallido
   */
  recordFailedAttempt(dni) {
    const key = `failed_attempts_${dni}`;
    const data = this.getFailedAttempts(dni);
    
    data.attempts.push(Date.now());
    localStorage.setItem(key, JSON.stringify(data));
  }

  /**
   * Obtener intentos fallidos
   */
  getFailedAttempts(dni) {
    const key = `failed_attempts_${dni}`;
    const data = localStorage.getItem(key);

    if (!data) {
      return {
        attempts: [],
        lockedUntil: null
      };
    }

    return JSON.parse(data);
  }

  /**
   * Limpiar intentos fallidos
   */
  clearFailedAttempts(dni) {
    const key = `failed_attempts_${dni}`;
    localStorage.removeItem(key);
  }

  /**
   * Verificar si cuenta está bloqueada
   */
  isLockedOut(dni) {
    const data = this.getFailedAttempts(dni);
    
    if (data.attempts.length >= this.maxFailedAttempts) {
      const oldestAttempt = Math.min(...data.attempts);
      const now = Date.now();
      
      if (now - oldestAttempt < this.lockoutDuration) {
        return true;
      } else {
        // Reset si ya pasó el tiempo
        this.clearFailedAttempts(dni);
        return false;
      }
    }

    return false;
  }

  /**
   * Tiempo hasta desbloqueo (en segundos)
   */
  getTimeUntilUnlock(dni) {
    const data = this.getFailedAttempts(dni);
    
    if (data.attempts.length >= this.maxFailedAttempts) {
      const oldestAttempt = Math.min(...data.attempts);
      const now = Date.now();
      const remaining = this.lockoutDuration - (now - oldestAttempt);
      
      return Math.max(0, Math.ceil(remaining / 1000));
    }

    return 0;
  }

  /**
   * Verificar si usuario tiene un rol específico
   */
  hasRole(role) {
    return this.currentUser && this.currentUser.rol === role;
  }

  /**
   * Verificar si usuario tiene alguno de los roles
   */
  hasAnyRole(...roles) {
    return this.currentUser && roles.includes(this.currentUser.rol);
  }

  /**
   * Requerir autenticación
   * Redirige a login si no está autenticado
   */
  requireAuth(callback = null) {
    if (!this.isAuthenticated()) {
      window.location.hash = '#/login';
      return false;
    }

    if (callback) {
      callback();
    }

    return true;
  }

  /**
   * Requerir rol específico
   */
  requireRole(role, callback = null) {
    if (!this.requireAuth()) {
      return false;
    }

    if (!this.hasRole(role)) {
      window.location.hash = '#/unauthorized';
      return false;
    }

    if (callback) {
      callback();
    }

    return true;
  }

  /**
   * Obtener duración de sesión en minutos
   */
  getSessionDuration() {
    const loginTime = localStorage.getItem('esm_login_time');
    if (!loginTime) return 0;

    const now = new Date();
    const login = new Date(loginTime);
    const diff = now - login;

    return Math.floor(diff / (1000 * 60));
  }

  /**
   * Sesión expirada (máximo 24 horas)
   */
  isSessionExpired() {
    return this.getSessionDuration() > 24 * 60; // 24 horas
  }

  /**
   * Verificar y renovar sesión si es necesario
   */
  validateSession() {
    if (this.isSessionExpired()) {
      this.logout();
      return false;
    }

    return this.isAuthenticated();
  }
}

// Exportar instancia global
const esmAuth = new ESMAuth();
