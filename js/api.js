/**
 * API Module - ESM Salta PWA
 * Gestiona la comunicación con Google Apps Script backend
 */

class ESMApi {
  constructor(backendUrl = '') {
    this.backendUrl = backendUrl || this.getBackendUrl();
    this.timeout = 10000; // 10 segundos
    this.maxRetries = 3;
  }

  /**
   * Obtener URL del backend desde localStorage o config
   */
  getBackendUrl() {
    return localStorage.getItem('esm_backend_url') || 
           'https://script.google.com/macros/s/AKfycbyle-C6Sevj5V1sZfKuYVo2R6iqFEI0GP2TwbLNxafNB2kIj23yNca6dCCyjGTuNmWe/exec';
  }

  /**
   * Realizar request con reintentos
   */
  async request(method, path, data = null, retries = 0) {
    try {
      const url = `${this.backendUrl}?path=${encodeURIComponent(path)}`;
      const options = {
        method: method,
        headers: {
          // Apps Script can process JSON sent as texto plano sin disparar preflight CORS.
          'Content-Type': 'text/plain;charset=utf-8'
        },
        timeout: this.timeout
      };

      if (data) {
        options.body = JSON.stringify(data);
      }

      const response = await fetch(url, options);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      return result;
    } catch (error) {
      console.error(`[API] Error en ${method} ${path}:`, error);

      // Reintentar si no hemos alcanzado el límite
      if (retries < this.maxRetries) {
        console.log(`[API] Reintentando (${retries + 1}/${this.maxRetries})...`);
        await this.delay(1000 * (retries + 1)); // Backoff exponencial
        return this.request(method, path, data, retries + 1);
      }

      throw error;
    }
  }

  /**
   * Delay
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Validar credenciales
   */
  async validateCredentials(dni, pin, terminalId = null) {
    return this.request('POST', 'auth/validate', {
      dni,
      pin,
      terminalId
    });
  }

  /**
   * Registrar fichaje
   */
  async registrarFichaje(dni, pin, tipo, origen, lat = null, lng = null, accuracy = null, terminalId = null, sessionToken = null) {
    return this.request('POST', 'fichaje/registrar', {
      dni,
      pin,
      tipo,
      origen,
      lat,
      lng,
      accuracy,
      terminalId,
      sessionToken
    });
  }

  /**
   * Obtener historial de fichajes
   */
  async getFichajeHistorial(sessionToken, days = 30) {
    return this.request('POST', 'historial', { sessionToken, days });
  }

  async createUser(sessionToken, userData) {
    return this.request('POST', 'users/create', { sessionToken, ...userData });
  }

  async changePin(sessionToken, currentPin, newPin) {
    return this.request('POST', 'users/change-pin', {
      sessionToken,
      currentPin,
      newPin
    });
  }

  /**
   * Configurar URL del backend
   */
  setBackendUrl(url) {
    this.backendUrl = url;
    localStorage.setItem('esm_backend_url', url);
  }
}

// Exportar instancia global
const esmApi = new ESMApi();
