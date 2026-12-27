/**
 * Service Worker - ESM Salta PWA
 * Gestiona caché, sincronización y funcionamiento offline
 */

const CACHE_VERSION = 'v1.1.9';
const CACHE_NAME = `esm-pwa-${CACHE_VERSION}`;

// Archivos a cachear al instalar
const STATIC_ASSETS = [
  'index.html',
  'offline.html',
  'manifest.json',
  'css/pwa-style.css',
  'css/responsive.css',
  'css/institucional.css',
  'js/config.js',
  'js/app.js',
  'js/api.js',
  'js/auth.js',
  'js/passkeys.js',
  'js/geolocation.js',
  'js/storage.js',
  'js/utils.js',
  'js/modules/home.js',
  'js/modules/fichaje-personal.js',
  'js/modules/fichaje-terminal.js',
  'js/modules/historial.js',
  'js/modules/usuarios.js',
  'js/modules/cambiar-pin.js',
  'js/modules/datos-biometricos.js',
  'img/icon-192.svg',
  'img/icon-512.svg',
  'img/logo-escuela.png'
].map(path => new URL(path, self.registration.scope).href);

/**
 * Instalar Service Worker
 * Cachea los archivos estáticos básicos
 */
self.addEventListener('install', (event) => {
  console.log('[Service Worker] Instalando...', CACHE_NAME);

  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[Service Worker] Cacheando archivos estáticos');
      return cache.addAll(STATIC_ASSETS);
    }).catch((error) => {
      console.error('[Service Worker] Error al instalar:', error);
    })
  );

  // Fuerza que el nuevo service worker sea activado inmediatamente
  self.skipWaiting();
});

/**
 * Activar Service Worker
 * Limpia cachés antiguos
 */
self.addEventListener('activate', (event) => {
  console.log('[Service Worker] Activando...');

  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('[Service Worker] Eliminando caché antiguo:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );

  // Toma control de todas las páginas inmediatamente
  self.clients.claim();
});

/**
 * Interceptar requests
 * Estrategia: Network First (intentar red, fallback a caché)
 */
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // El verificador debe recibir y devolver sus respuestas sin interferencia.
  if (!url.protocol.startsWith('http') ||
      url.origin !== self.location.origin ||
      url.pathname.includes('/passkeys/')) {
    return;
  }

  // Excluir requests a Google APIs
  if (url.hostname.includes('googleapis.com') || url.hostname.includes('script.google.com')) {
    return;
  }

  // Estrategia diferenciada por tipo de request
  if (request.method === 'GET') {
    // GET: Network First con caché como fallback
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Cachear respuestas exitosas
          if (response.ok && !url.pathname.includes('/api/')) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return response;
        })
        .catch((error) => {
          console.warn('[Service Worker] Error en fetch, usando caché:', request.url);
          // Si falla la red, intentar caché
          return caches.match(request).then((response) => {
            if (response) {
              return response;
            }
            // Si no hay caché, retornar página offline
            if (request.destination === 'document') {
              return caches.match(new URL('offline.html', self.registration.scope).href);
            }
            throw error;
          });
        })
    );
  } else if (request.method === 'POST') {
    // POST: Intentar red, guardar para sincronizar si falla
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            return response;
          }
          throw new Error('Response not ok');
        })
        .catch((error) => {
          console.warn('[Service Worker] Error en POST, guardando para sincronizar:', request.url);
          
          // Guardar request para sincronizar después
          if (url.pathname.includes('/api/fichaje')) {
            return request.clone().json().then((body) => {
              // Guardar en IndexedDB para sincronizar después
              return indexedDBStore('pending-syncs', body).then(() => {
                return new Response(
                  JSON.stringify({
                    success: true,
                    offline: true,
                    message: 'Guardado localmente. Se sincronizará cuando haya conexión.'
                  }),
                  {
                    headers: { 'Content-Type': 'application/json' }
                  }
                );
              });
            }).catch(() => {
              return new Response(
                JSON.stringify({
                  success: false,
                  error: 'No hay conexión a internet'
                }),
                {
                  status: 503,
                  headers: { 'Content-Type': 'application/json' }
                }
              );
            });
          }

          throw error;
        })
    );
  }
});

/**
 * Escuchar Background Sync
 * Sincronizar fichajes pendientes cuando hay conexión
 */
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-fichajes') {
    event.waitUntil(syncPendingFichajes());
  }
});

/**
 * Sincronizar fichajes pendientes con el servidor
 */
async function syncPendingFichajes() {
  try {
    console.log('[Service Worker] Sincronizando fichajes pendientes...');
    // Implementar lógica de sincronización
    // Obtener de IndexedDB, enviar al servidor, eliminar si éxito
  } catch (error) {
    console.error('[Service Worker] Error sincronizando:', error);
    throw error;
  }
}

/**
 * Escuchar Push Notifications
 */
self.addEventListener('push', (event) => {
  if (!event.data) {
    return;
  }

  const options = {
    body: event.data.text(),
    icon: new URL('img/icon-192.svg', self.registration.scope).href,
    tag: 'esm-notification',
    requireInteraction: false
  };

  event.waitUntil(
    self.registration.showNotification('Escuela Superior de Música', options)
  );
});

/**
 * Manejar click en notificación
 */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  event.waitUntil(
    clients.matchAll({ type: 'window' }).then((clientList) => {
      // Si ya hay una ventana abierta, traerla al frente
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url.startsWith(self.registration.scope) && 'focus' in client) {
          return client.focus();
        }
      }
      // Si no, abrir nueva ventana
      if (clients.openWindow) {
        return clients.openWindow(self.registration.scope);
      }
    })
  );
});

/**
 * Función auxiliar para almacenar en IndexedDB
 * Será implementada conjuntamente con storage.js
 */
function indexedDBStore(storeName, data) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('esm-pwa-db', 1);

    request.onsuccess = function() {
      const db = request.result;
      const transaction = db.transaction([storeName], 'readwrite');
      const store = transaction.objectStore(storeName);
      store.add(data);

      transaction.oncomplete = function() {
        resolve();
      };
      transaction.onerror = function() {
        reject(transaction.error);
      };
    };

    request.onerror = function() {
      reject(request.error);
    };
  });
}
