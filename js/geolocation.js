/**
 * Geolocation Module - ESM Salta PWA
 * Gestiona solicitud y validación de ubicación
 */

class ESMGeolocation {
  constructor() {
    this.permissions = this.checkPermissions();
    this.maxRetries = 3;
    this.timeout = 30000; // 30 segundos
  }

  /**
   * Verificar permisos de geolocalización
   */
  checkPermissions() {
    return {
      supported: 'geolocation' in navigator,
      permission: null
    };
  }

  /**
   * Solicitar ubicación actual
   */
  async requestLocation() {
    if (!this.permissions.supported) {
      return {
        success: false,
        error: 'Geolocalización no soportada en este dispositivo',
        code: 'NOT_SUPPORTED'
      };
    }

    return new Promise((resolve) => {
      const options = {
        enableHighAccuracy: true,
        timeout: this.timeout,
        maximumAge: 0 // No usar caché
      };

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude, accuracy } = position.coords;
          
          resolve({
            success: true,
            latitude: latitude,
            longitude: longitude,
            accuracy: Math.round(accuracy),
            timestamp: new Date().toISOString(),
            source: 'browser-geolocation'
          });
        },
        (error) => {
          resolve({
            success: false,
            error: this.getErrorMessage(error.code),
            code: `GEOLOCATION_${error.code}`,
            userDenied: error.code === error.PERMISSION_DENIED
          });
        },
        options
      );
    });
  }

  /**
   * Obtener mensaje de error amigable
   */
  getErrorMessage(errorCode) {
    const messages = {
      1: 'Permiso denegado. Habilita la ubicación en tu dispositivo.',
      2: 'Ubicación no disponible. Intenta en un lugar con mejor señal.',
      3: 'Tiempo de espera agotado. Intenta de nuevo.'
    };

    return messages[errorCode] || 'Error desconocido en geolocalización';
  }

  /**
   * Solicitar permiso de geolocalización
   */
  async requestPermission() {
    if (!this.permissions.supported) {
      return { success: false, supported: false };
    }

    try {
      const permission = await navigator.permissions.query({ name: 'geolocation' });
      
      this.permissions.permission = permission.state;

      permission.addEventListener('change', () => {
        this.permissions.permission = permission.state;
      });

      return {
        success: true,
        permission: permission.state
      };
    } catch (error) {
      console.warn('[Geolocation] Error al verificar permisos:', error);
      return { success: false };
    }
  }

  /**
   * Obtener estado del permiso
   */
  async getPermissionStatus() {
    if (!this.permissions.supported) {
      return 'not-supported';
    }

    try {
      const permission = await navigator.permissions.query({ name: 'geolocation' });
      return permission.state; // 'prompt', 'granted', 'denied'
    } catch (error) {
      return 'unknown';
    }
  }

  /**
   * Localización de baja precisión (aproximada)
   * Usar IP para obtener ubicación aproximada
   */
  async getApproximateLocation() {
    try {
      const response = await fetch('https://ipapi.co/json/');
      const data = await response.json();

      return {
        success: true,
        latitude: data.latitude,
        longitude: data.longitude,
        accuracy: 5000, // ~5km de precisión
        source: 'ip-geolocation',
        country: data.country_code,
        region: data.region
      };
    } catch (error) {
      return {
        success: false,
        error: 'No se pudo obtener ubicación aproximada',
        code: 'IP_GEOLOCATION_FAILED'
      };
    }
  }

  /**
   * Detectar si está en dispositivo móvil
   */
  static isMobileDevice() {
    const userAgent = navigator.userAgent || navigator.vendor || window.opera;
    
    return /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(userAgent.toLowerCase());
  }

  /**
   * Detectar sistema operativo
   */
  static getOS() {
    if (navigator.userAgent.indexOf('Win') > -1) return 'Windows';
    if (navigator.userAgent.indexOf('Mac') > -1) return 'Mac';
    if (navigator.userAgent.indexOf('Linux') > -1) return 'Linux';
    if (navigator.userAgent.indexOf('Android') > -1) return 'Android';
    if (navigator.userAgent.indexOf('like Mac') > -1) return 'iOS';
    return 'Desconocido';
  }

  /**
   * Detectar navegador
   */
  static getBrowser() {
    const ua = navigator.userAgent;
    
    if (ua.indexOf('Firefox') > -1) return 'Firefox';
    if (ua.indexOf('Chrome') > -1 && ua.indexOf('Edge') === -1) return 'Chrome';
    if (ua.indexOf('Safari') > -1 && ua.indexOf('Chrome') === -1) return 'Safari';
    if (ua.indexOf('Edge') > -1) return 'Edge';
    if (ua.indexOf('MSIE') > -1 || ua.indexOf('Trident') > -1) return 'IE';
    
    return 'Desconocido';
  }

  /**
   * Verificar si es dispositivo con WiFi
   * (Aproximado basado en tipo de conexión)
   */
  static async getConnectionType() {
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    
    if (!connection) {
      return 'unknown';
    }

    return connection.type || connection.effectiveType || 'unknown';
  }

  /**
   * Verificar si está conectado a internet
   */
  static isOnline() {
    return navigator.onLine;
  }

  /**
   * Escuchar cambios de conexión
   */
  static onConnectionChange(callback) {
    window.addEventListener('online', () => callback(true));
    window.addEventListener('offline', () => callback(false));
  }
}

// Exportar instancia global
const esmGeolocation = new ESMGeolocation();
