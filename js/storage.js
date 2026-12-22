/**
 * Storage Module - ESM Salta PWA
 * Gestiona almacenamiento local (localStorage, IndexedDB)
 */

class ESMStorage {
  constructor() {
    this.dbName = 'esm-pwa-db';
    this.dbVersion = 1;
    this.db = null;
    this.initDB();
  }

  /**
   * Inicializar IndexedDB
   */
  async initDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onerror = () => {
        console.error('[Storage] Error abriendo IndexedDB:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        this.db = request.result;
        console.log('[Storage] IndexedDB inicializado');
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        // Crear almacenes de objetos
        if (!db.objectStoreNames.contains('pending-fichajes')) {
          db.createObjectStore('pending-fichajes', { keyPath: 'id', autoIncrement: true });
        }

        if (!db.objectStoreNames.contains('fichajes-cache')) {
          db.createObjectStore('fichajes-cache', { keyPath: 'id' });
        }

        if (!db.objectStoreNames.contains('user-preferences')) {
          db.createObjectStore('user-preferences', { keyPath: 'key' });
        }

        if (!db.objectStoreNames.contains('app-data')) {
          db.createObjectStore('app-data', { keyPath: 'key' });
        }

        console.log('[Storage] Almacenes de IndexedDB creados');
      };
    });
  }

  /**
   * Guardar fichaje pendiente (para sincronizar después)
   */
  async savePendingFichaje(fichajeData) {
    if (!this.db) await this.initDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['pending-fichajes'], 'readwrite');
      const store = transaction.objectStore('pending-fichajes');
      const request = store.add({
        ...fichajeData,
        savedAt: new Date().toISOString()
      });

      request.onsuccess = () => {
        console.log('[Storage] Fichaje guardado localmente:', request.result);
        resolve(request.result);
      };

      request.onerror = () => {
        console.error('[Storage] Error guardando fichaje:', request.error);
        reject(request.error);
      };
    });
  }

  /**
   * Obtener fichajes pendientes
   */
  async getPendingFichajes() {
    if (!this.db) await this.initDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['pending-fichajes'], 'readonly');
      const store = transaction.objectStore('pending-fichajes');
      const request = store.getAll();

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(request.error);
      };
    });
  }

  /**
   * Eliminar fichaje pendiente (tras sincronizar)
   */
  async removePendingFichaje(id) {
    if (!this.db) await this.initDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['pending-fichajes'], 'readwrite');
      const store = transaction.objectStore('pending-fichajes');
      const request = store.delete(id);

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        reject(request.error);
      };
    });
  }

  /**
   * Cachear historial de fichajes
   */
  async cacheFichajeHistorial(dni, historial) {
    if (!this.db) await this.initDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['fichajes-cache'], 'readwrite');
      const store = transaction.objectStore('fichajes-cache');
      const request = store.put({
        id: `historial_${dni}`,
        dni: dni,
        data: historial,
        cachedAt: new Date().toISOString()
      });

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        reject(request.error);
      };
    });
  }

  /**
   * Obtener historial cacheado
   */
  async getCachedFichajeHistorial(dni) {
    if (!this.db) await this.initDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['fichajes-cache'], 'readonly');
      const store = transaction.objectStore('fichajes-cache');
      const request = store.get(`historial_${dni}`);

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(request.error);
      };
    });
  }

  /**
   * Guardar preferencias de usuario
   */
  async setUserPreference(key, value) {
    if (!this.db) await this.initDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['user-preferences'], 'readwrite');
      const store = transaction.objectStore('user-preferences');
      const request = store.put({
        key: key,
        value: value,
        updatedAt: new Date().toISOString()
      });

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        reject(request.error);
      };
    });
  }

  /**
   * Obtener preferencia de usuario
   */
  async getUserPreference(key, defaultValue = null) {
    if (!this.db) await this.initDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['user-preferences'], 'readonly');
      const store = transaction.objectStore('user-preferences');
      const request = store.get(key);

      request.onsuccess = () => {
        resolve(request.result ? request.result.value : defaultValue);
      };

      request.onerror = () => {
        reject(request.error);
      };
    });
  }

  /**
   * Guardar dato de aplicación
   */
  async setAppData(key, value) {
    if (!this.db) await this.initDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['app-data'], 'readwrite');
      const store = transaction.objectStore('app-data');
      const request = store.put({
        key: key,
        value: value,
        updatedAt: new Date().toISOString()
      });

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        reject(request.error);
      };
    });
  }

  /**
   * Obtener dato de aplicación
   */
  async getAppData(key, defaultValue = null) {
    if (!this.db) await this.initDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['app-data'], 'readonly');
      const store = transaction.objectStore('app-data');
      const request = store.get(key);

      request.onsuccess = () => {
        resolve(request.result ? request.result.value : defaultValue);
      };

      request.onerror = () => {
        reject(request.error);
      };
    });
  }

  /**
   * Limpiar todos los datos de IndexedDB
   */
  async clearAll() {
    if (!this.db) await this.initDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(
        ['pending-fichajes', 'fichajes-cache', 'user-preferences', 'app-data'],
        'readwrite'
      );

      transaction.objectStore('pending-fichajes').clear();
      transaction.objectStore('fichajes-cache').clear();
      transaction.objectStore('user-preferences').clear();
      transaction.objectStore('app-data').clear();

      transaction.oncomplete = () => {
        console.log('[Storage] IndexedDB limpiado completamente');
        resolve();
      };

      transaction.onerror = () => {
        reject(transaction.error);
      };
    });
  }

  /**
   * Limpiar datos sensibles (logout)
   */
  async clearSensitiveData() {
    if (!this.db) await this.initDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['pending-fichajes'], 'readwrite');
      transaction.objectStore('pending-fichajes').clear();

      transaction.oncomplete = () => {
        // También limpiar localStorage sensible
        localStorage.removeItem('esm_user');
        localStorage.removeItem('esm_session_token');
        localStorage.removeItem('esm_login_time');

        console.log('[Storage] Datos sensibles limpiados');
        resolve();
      };

      transaction.onerror = () => {
        reject(transaction.error);
      };
    });
  }

  /**
   * Obtener tamaño de IndexedDB
   */
  async getStorageInfo() {
    if (!navigator.storage || !navigator.storage.estimate) {
      return { supported: false };
    }

    try {
      const estimate = await navigator.storage.estimate();
      return {
        supported: true,
        usage: estimate.usage,
        quota: estimate.quota,
        percentUsed: Math.round((estimate.usage / estimate.quota) * 100)
      };
    } catch (error) {
      return { supported: false, error: error.message };
    }
  }

  /**
   * Solicitar almacenamiento persistente
   */
  async requestPersistentStorage() {
    if (!navigator.storage || !navigator.storage.persist) {
      return { supported: false };
    }

    try {
      const persistent = await navigator.storage.persist();
      return {
        supported: true,
        persistent: persistent
      };
    } catch (error) {
      return { supported: false, error: error.message };
    }
  }
}

// Exportar instancia global
const esmStorage = new ESMStorage();
