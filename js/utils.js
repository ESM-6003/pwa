/**
 * Utilities Module - ESM Salta PWA
 * Funciones auxiliares y utilidades generales
 */

class ESMUtils {
  /**
   * Formatear fecha en zona horaria local
   */
  static formatDate(date, format = 'DD/MM/YYYY HH:mm') {
    if (typeof date === 'string') {
      date = new Date(date);
    }

    const pad = (n) => n < 10 ? '0' + n : n;

    const formats = {
      'DD/MM/YYYY HH:mm:ss': () => `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`,
      'DD/MM/YYYY HH:mm': () => `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`,
      'DD/MM/YYYY': () => `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`,
      'DD MMM YYYY': () => {
        const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
        return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
      },
      'HH:mm:ss': () => `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`,
      'HH:mm': () => `${pad(date.getHours())}:${pad(date.getMinutes())}`
    };

    return formats[format] ? formats[format]() : date.toString();
  }

  /**
   * Formatear DNI
   */
  static formatDNI(dni) {
    const cleanDni = String(dni).replace(/\D/g, '');
    
    if (cleanDni.length !== 8) {
      return dni;
    }

    return cleanDni.slice(0, 2) + '.' + 
           cleanDni.slice(2, 5) + '.' + 
           cleanDni.slice(5, 8);
  }

  /**
   * Validar DNI
   */
  static validateDNI(dni) {
    const cleanDni = String(dni).replace(/\D/g, '');

    if (cleanDni.length !== 8) {
      return { valid: false, error: 'DNI debe tener 8 dígitos' };
    }

    if (!/^\d{8}$/.test(cleanDni)) {
      return { valid: false, error: 'DNI debe contener solo números' };
    }

    return { valid: true };
  }

  /**
   * Validar PIN
   */
  static validatePIN(pin) {
    const cleanPin = String(pin).replace(/\D/g, '');

    if (cleanPin.length !== 6) {
      return { valid: false, error: 'PIN debe tener 6 dígitos' };
    }

    if (!/^\d{6}$/.test(cleanPin)) {
      return { valid: false, error: 'PIN debe contener solo números' };
    }

    return { valid: true };
  }

  /**
   * Validar email
   */
  static validateEmail(email) {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return { valid: regex.test(email) };
  }

  /**
   * Mostrar notificación toast
   */
  static showToast(message, type = 'info', duration = 3000) {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;

    // Crear estilos si no existen
    if (!document.getElementById('toast-styles')) {
      const style = document.createElement('style');
      style.id = 'toast-styles';
      style.textContent = `
        .toast {
          position: fixed;
          bottom: 20px;
          right: 20px;
          padding: 16px 24px;
          border-radius: 4px;
          color: white;
          font-size: 14px;
          z-index: 10000;
          animation: slideIn 0.3s ease-out;
          max-width: 90%;
        }

        .toast-success { background-color: #28a745; }
        .toast-error { background-color: #dc3545; }
        .toast-warning { background-color: #ffc107; color: #000; }
        .toast-info { background-color: #17a2b8; }

        @keyframes slideIn {
          from {
            transform: translateX(400px);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }

        @keyframes slideOut {
          from {
            transform: translateX(0);
            opacity: 1;
          }
          to {
            transform: translateX(400px);
            opacity: 0;
          }
        }
      `;
      document.head.appendChild(style);
    }

    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.animation = 'slideOut 0.3s ease-out';
      setTimeout(() => {
        document.body.removeChild(toast);
      }, 300);
    }, duration);
  }

  /**
   * Mostrar modal de confirmación
   */
  static async showConfirm(title, message) {
    return new Promise((resolve) => {
      const modal = document.createElement('div');
      modal.className = 'modal-overlay';
      modal.innerHTML = `
        <div class="modal">
          <div class="modal-header">
            <h2>${title}</h2>
          </div>
          <div class="modal-body">
            <p>${message}</p>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary" data-action="cancel">Cancelar</button>
            <button class="btn btn-primary" data-action="confirm">Confirmar</button>
          </div>
        </div>
      `;

      modal.addEventListener('click', (e) => {
        const action = e.target.dataset.action;
        if (action === 'confirm') {
          document.body.removeChild(modal);
          resolve(true);
        } else if (action === 'cancel') {
          document.body.removeChild(modal);
          resolve(false);
        }
      });

      document.body.appendChild(modal);
    });
  }

  /**
   * Copiar texto al portapapeles
   */
  static async copyToClipboard(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return { success: true };
      } else {
        // Fallback para navegadores antiguos
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        return { success: true };
      }
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Descargar JSON como archivo
   */
  static downloadJSON(data, filename = 'data.json') {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  /**
   * Descargar CSV
   */
  static downloadCSV(data, filename = 'data.csv') {
    if (!Array.isArray(data) || data.length === 0) {
      return;
    }

    // Obtener headers
    const headers = Object.keys(data[0]);
    
    // Crear filas CSV
    let csv = headers.join(',') + '\n';
    
    for (const row of data) {
      const values = headers.map(header => {
        const value = row[header];
        // Escapar comillas y envolver en comillas si contiene comas
        const escaped = String(value).replace(/"/g, '""');
        return /,|"|\n/.test(escaped) ? `"${escaped}"` : escaped;
      });
      csv += values.join(',') + '\n';
    }

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  /**
   * Esperar (delay)
   */
  static delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Obtener parámetro de URL
   */
  static getQueryParam(param) {
    const params = new URLSearchParams(window.location.search);
    return params.get(param);
  }

  /**
   * Obtener todos los parámetros de URL como objeto
   */
  static getQueryParams() {
    const params = new URLSearchParams(window.location.search);
    const result = {};

    for (const [key, value] of params) {
      result[key] = value;
    }

    return result;
  }

  /**
   * Detectar si está en modo offline
   */
  static isOffline() {
    return !navigator.onLine;
  }

  /**
   * Detectar sistema operativo
   */
  static getOS() {
    return ESMGeolocation.getOS();
  }

  /**
   * Detectar navegador
   */
  static getBrowser() {
    return ESMGeolocation.getBrowser();
  }

  /**
   * Detectar si es dispositivo móvil
   */
  static isMobile() {
    return ESMGeolocation.isMobileDevice();
  }

  /**
   * Generar ID único
   */
  static generateId() {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Capitalizar primera letra
   */
  static capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  }

  /**
   * Capitalizar todas las palabras
   */
  static titleCase(str) {
    return str.split(' ')
      .map(word => ESMUtils.capitalize(word))
      .join(' ');
  }

  /**
   * Truncar texto
   */
  static truncate(str, length = 50, suffix = '...') {
    if (str.length <= length) return str;
    return str.substring(0, length) + suffix;
  }

  /**
   * Obtener color por tipo
   */
  static getColorByType(type) {
    const colors = {
      ingreso: '#28a745',
      salida: '#dc3545',
      success: '#28a745',
      error: '#dc3545',
      warning: '#ffc107',
      info: '#17a2b8'
    };

    return colors[type] || '#6c757d';
  }

  /**
   * Obtener icono por tipo
   */
  static getIconByType(type) {
    const icons = {
      ingreso: '✓ Ingreso',
      salida: '✗ Salida',
      success: '✓',
      error: '✗',
      warning: '⚠',
      info: 'ℹ'
    };

    return icons[type] || '';
  }
}

// Exportar instancia global
const esmUtils = ESMUtils;
