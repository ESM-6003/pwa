  /**
  * Google Apps Script Backend - ESM Salta PWA
  * 
  * Este script gestiona:
  * - Autenticación de usuarios
  * - Validación de fichajes
  * - Almacenamiento en Google Sheets
  * - Configuración de establecimientos y terminales
  * 
  * URL de despliegue: https://script.google.com/macros/d/{SCRIPT_ID}/useless
  */

  // ============================================================================
  // CONFIGURACIÓN
  // ============================================================================

  const SPREADSHEET_ID = '1OD2GvuvSvU2BOr2D-1-uBq1fG3Z6nOi3HzKVTvtn1TI';
  const TIMEZONE = 'America/Argentina/Salta';

  // Rango de coordenadas de la institución
  // Av. Lucrecia Barquet esq. Benjamín Ávila, Salta
  const INSTITUTION = {
    lat: -24.783,
    lng: -65.410,
    radius: 100, // metros
    name: 'Escuela Superior de Música de Salta'
  };

  // ============================================================================
  // UTILIDADES
  // ============================================================================

  /**
  * Obtener hora actual en zona horaria local
  */
  function getNowTimestamp() {
    return new Date().toLocaleString('es-AR', {
      timeZone: TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }

  /**
  * Obtener hora actual ISO8601 para almacenamiento
  */
  function getNowISO() {
    const now = new Date();
    const offset = getTimezoneOffset(TIMEZONE);
    const utcDate = new Date(now.getTime() - offset * 60000);
    return utcDate.toISOString().slice(0, 19);
  }

  /**
  * Obtener offset de zona horaria en minutos
  */
  function getTimezoneOffset(tz) {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });

    const now = new Date();
    const utcDate = new Date(now.toLocaleString('en-US', { timeZone: 'UTC' }));
    const tzDate = new Date(now.toLocaleString('en-US', { timeZone: tz }));
    
    return (utcDate - tzDate) / 60000;
  }

  /**
  * Obtener ID único
  */
  function generateId() {
    return Utilities.getUuid();
  }

  /**
  * Hash SHA256 (para validaciones)
  */
  function hashSHA256(input) {
    return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, input);
  }

  // ============================================================================
  // GESTIÓN DE HOJAS
  // ============================================================================

  /**
  * Obtener o crear hoja
  */
  function getOrCreateSheet(sheetName) {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let sheet = ss.getSheetByName(sheetName);
    
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }
    
    return sheet;
  }

  /**
  * Obtener rango de datos
  */
  function getSheetData(sheetName) {
    const sheet = getOrCreateSheet(sheetName);
    const data = sheet.getDataRange().getValues();
    return data.length > 0 ? data : [[]];
  }

  /**
  * Encontrar usuario en la hoja de usuarios
  */
  function findUser(dni) {
    const data = getSheetData('usuarios');
    
    for (let i = 1; i < data.length; i++) {
      if (data[i][1] && String(data[i][1]).trim() === String(dni).trim()) {
        return {
          rowIndex: i + 1,
          id: data[i][0],
          dni: data[i][1],
          nombre: data[i][2],
          apellido: data[i][3],
          email: data[i][4],
          rol: String(data[i][5] || '').trim() === 'admin'
            ? 'administrador'
            : String(data[i][5] || '').trim(),
          estado: data[i][6],
          pin: data[i][7],
          pinSalt: data[i][8],
          pinChangeRequired: data[i][9] === true ||
            String(data[i][9] || '').trim().toLowerCase() === 'true',
          sessionVersion: String(data[i][10] || '')
        };
      }
    }
    
    return null;
  }

  /**
  * Encontrar terminal en la hoja de terminales
  */
  function findTerminal(terminalId) {
    const data = getSheetData('terminales');
    
    for (let i = 1; i < data.length; i++) {
      if (data[i][0] && String(data[i][0]).trim() === String(terminalId).trim()) {
        return {
          rowIndex: i + 1,
          id: data[i][0],
          nombre: data[i][1],
          ubicacion: data[i][2],
          estado: data[i][3],
          ultimoUso: data[i][4],
          ipAutorizada: data[i][5]
        };
      }
    }
    
    return null;
  }

  // ============================================================================
  // AUTENTICACIÓN
  // ============================================================================

  /**
  * Validar credenciales del usuario
  * POST /auth/validate
  */
  function validateCredentials(dni, pin, terminalId = null) {
    const providedPin = pin == null ? '' : String(pin);
    if (!/^\d{6}$/.test(providedPin)) {
      return {
        success: false,
        error: 'El PIN debe tener seis dígitos',
        code: 'INVALID_PIN_FORMAT'
      };
    }

    const user = findUser(dni);
    
    if (!user) {
      return {
        success: false,
        error: 'Usuario no encontrado',
        code: 'USER_NOT_FOUND'
      };
    }
    
    if (user.estado !== 'activo') {
      return {
        success: false,
        error: 'Usuario inactivo',
        code: 'USER_INACTIVE'
      };
    }
    
    const pinCheck = verifyUserPin_(user, providedPin);
    if (pinCheck.configurationError) {
      return {
        success: false,
        error: 'La verificación segura del PIN no está configurada',
        code: 'PIN_CONFIGURATION_ERROR'
      };
    }
    if (!pinCheck.valid) {
      // Registrar intento fallido
      logFailedAttempt(dni, terminalId);
      
      return {
        success: false,
        error: 'Credenciales inválidas',
        code: 'INVALID_CREDENTIALS',
        attempts: getFailedAttempts(dni)
      };
    }
    
    // Validar terminal si se proporciona
    if (terminalId) {
      const terminal = findTerminal(terminalId);
      if (!terminal) {
        return {
          success: false,
          error: 'Terminal no autorizada',
          code: 'TERMINAL_NOT_FOUND'
        };
      }
      if (terminal.estado !== 'activa') {
        return {
          success: false,
          error: 'Terminal inactiva',
          code: 'TERMINAL_INACTIVE'
        };
      }
    }
    
    return {
      success: true,
      user: {
        id: user.id,
        dni: user.dni,
        nombre: user.nombre,
        apellido: user.apellido,
        email: user.email,
        rol: user.rol,
        pinChangeRequired: user.pinChangeRequired
      },
      sessionToken: generateSessionToken_(user),
      passkeySessionToken: generatePasskeySessionToken_(user)
    };
  }

  /**
  * Generar token de sesión firmado
  */
  function generateSessionToken_(user) {
    return signSessionToken_(user, getSessionSecret_(), 24 * 60 * 60);
  }

  function signSessionToken_(user, secret, ttlSeconds) {
    const issuedAt = Math.floor(Date.now() / 1000);
    const payload = {
      sub: String(user.id),
      dni: String(user.dni),
      iat: issuedAt,
      exp: issuedAt + ttlSeconds,
      method: 'pin',
      sessionVersion: String(user.sessionVersion || '')
    };
    const encodedPayload = Utilities.base64EncodeWebSafe(JSON.stringify(payload)).replace(/=+$/, '');

    return encodedPayload + '.' + hmacBase64Url_(encodedPayload, secret);
  }

  function hmacBase64Url_(message, secret) {
    return Utilities.base64EncodeWebSafe(
      Utilities.computeHmacSha256Signature(message, secret)
    ).replace(/=+$/, '');
  }

  /**
  * Secreto de sesión: se crea solo la primera vez
  */
  function getSessionSecret_() {
    const properties = PropertiesService.getScriptProperties();
    let secret = properties.getProperty('ESM_SESSION_SECRET');
    if (secret) return secret;

    const lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
      secret = properties.getProperty('ESM_SESSION_SECRET');
      if (!secret) {
        secret = Utilities.getUuid() + Utilities.getUuid();
        properties.setProperty('ESM_SESSION_SECRET', secret);
      }
      return secret;
    } finally {
      lock.releaseLock();
    }
  }

  /**
  * Devuelve el usuario activo dueño de un token válido, o null.
  * Acepta el token del login con PIN y el que emite el Worker de passkeys.
  */
  function getSessionUser_(token, allowPinChangeRequired = false) {
    const parts = String(token || '').split('.');
    if (parts.length !== 2) return null;

    const signed = [getSessionSecret_(), getPasskeySecret_()]
      .filter(Boolean)
      .some(secret => constantTimeEquals_(hmacBase64Url_(parts[0], secret), parts[1]));
    if (!signed) return null;

    const padded = parts[0] + '='.repeat((4 - parts[0].length % 4) % 4);
    const claims = JSON.parse(
      Utilities.newBlob(Utilities.base64DecodeWebSafe(padded)).getDataAsString()
    );
    if (!claims.sub || !claims.dni || !(claims.exp > Math.floor(Date.now() / 1000))) return null;

    const user = findUser(claims.dni);
    if (!user || user.estado !== 'activo' || String(user.id) !== String(claims.sub)) return null;
    if (String(claims.sessionVersion || '') !== user.sessionVersion) return null;
    if (user.pinChangeRequired && !allowPinChangeRequired) return null;
    return user;
  }

  function getPasskeySecret_() {
    return PropertiesService.getScriptProperties().getProperty('ESM_PASSKEY_HMAC_SECRET');
  }

  function generatePasskeySessionToken_(user) {
    const secret = getPasskeySecret_();
    return secret ? signSessionToken_(user, secret, 8 * 60 * 60) : null;
  }

  function verifyInternalRequest_(payload) {
    const secret = getPasskeySecret_();
    if (!secret || !payload || !payload.timestamp || !payload.nonce ||
        typeof payload.data !== 'string' || typeof payload.signature !== 'string') {
      throw new Error('Solicitud interna no autorizada');
    }

    const timestamp = Number(payload.timestamp);
    if (!Number.isFinite(timestamp) || Math.abs(Date.now() - timestamp) > 5 * 60 * 1000) {
      throw new Error('Solicitud interna vencida');
    }

    const message = String(payload.timestamp) + '\n' + payload.nonce + '\n' + payload.data;
    const expected = Utilities.base64EncodeWebSafe(
      Utilities.computeHmacSha256Signature(message, secret)
    ).replace(/=+$/, '');
    if (!constantTimeEquals_(expected, payload.signature.replace(/=+$/, ''))) {
      throw new Error('Firma interna inválida');
    }

    const lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
      const cache = CacheService.getScriptCache();
      const nonceKey = 'passkey_nonce_' + payload.nonce;
      if (cache.get(nonceKey)) {
        throw new Error('Solicitud interna repetida');
      }
      cache.put(nonceKey, '1', 300);
    } finally {
      lock.releaseLock();
    }

    return JSON.parse(payload.data);
  }

  function constantTimeEquals_(left, right) {
    let difference = left.length ^ right.length;
    const length = Math.max(left.length, right.length);
    for (let i = 0; i < length; i++) {
      difference |= (left.charCodeAt(i) || 0) ^ (right.charCodeAt(i) || 0);
    }
    return difference === 0;
  }

  function getPinSecret_() {
    return PropertiesService.getScriptProperties().getProperty('ESM_PIN_HMAC_SECRET');
  }

  function hashPin_(pin, salt, secret) {
    return Utilities.base64EncodeWebSafe(
      Utilities.computeHmacSha256Signature(salt + ':' + pin, secret)
    ).replace(/=+$/, '');
  }

  function verifyUserPin_(user, pin) {
    const secret = getPinSecret_();
    const salt = user.pinSalt == null ? '' : String(user.pinSalt).trim();

    if (salt) {
      if (!secret) return { valid: false, configurationError: true };
      const storedHash = String(user.pin == null ? '' : user.pin).trim();
      return { valid: constantTimeEquals_(hashPin_(pin, salt, secret), storedHash) };
    }

    const valid = user.pin != null && String(user.pin).trim() === pin;
    if (valid && secret) {
      const newSalt = Utilities.getUuid();
      const newHash = hashPin_(pin, newSalt, secret);
      getOrCreateSheet('usuarios').getRange(user.rowIndex, 8, 1, 2)
        .setValues([[newHash, newSalt]]);
    }
    return { valid: valid };
  }

  /**
  * Registrar intento fallido
  */
  function logFailedAttempt(dni, terminalId = null) {
    const sheet = getOrCreateSheet('intentos-fallidos');
    sheet.appendRow([
      generateId(),
      dni,
      terminalId || 'web',
      getNowISO(),
      new Date()
    ]);
  }

  /**
  * Obtener intentos fallidos
  */
  function getFailedAttempts(dni) {
    const sheet = getOrCreateSheet('intentos-fallidos');
    const data = sheet.getDataRange().getValues();
    
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    let count = 0;
    
    for (let i = 1; i < data.length; i++) {
      if (data[i][1] === dni) {
        const timestamp = new Date(data[i][3]);
        if (timestamp > oneHourAgo) {
          count++;
        }
      }
    }
    
    return count;
  }

  function lookupUserForPasskey_(data) {
    const user = findUser(data.dni);
    if (!user || user.estado !== 'activo' ||
        user.pinChangeRequired ||
        (data.requireSessionVersion === true &&
          String(data.sessionVersion || '') !== user.sessionVersion) ||
        (data.userId && String(user.id) !== String(data.userId))) {
      return { success: false, error: 'Usuario no disponible', code: 'USER_NOT_FOUND' };
    }

    return {
      success: true,
      user: {
        id: String(user.id),
        dni: String(user.dni),
        nombre: String(user.nombre || ''),
        apellido: String(user.apellido || ''),
        email: String(user.email || ''),
        rol: String(user.rol || ''),
        pinChangeRequired: user.pinChangeRequired,
        sessionVersion: user.sessionVersion
      }
    };
  }

  function registrarFichajeConPasskey_(params) {
    const user = findUser(params.dni);
    if (!user || user.estado !== 'activo' ||
        user.pinChangeRequired ||
        String(params.sessionVersion || '') !== user.sessionVersion ||
        String(user.id) !== String(params.userId)) {
      return { success: false, error: 'Usuario no disponible', code: 'USER_NOT_FOUND' };
    }

    if (!['ingreso', 'salida'].includes(params.tipo)) {
      return { success: false, error: 'Tipo de marcación inválido', code: 'INVALID_TYPE' };
    }

    const lat = Number(params.lat);
    const lng = Number(params.lng);
    const accuracy = Number(params.accuracy);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(accuracy)) {
      return { success: false, error: 'Ubicación inválida', code: 'INVALID_LOCATION' };
    }

    const geoValidation = validateGeolocation(lat, lng, accuracy);
    if (!geoValidation.valid) {
      return {
        success: false,
        error: 'Ubicación fuera del rango permitido',
        code: 'GEOLOCATION_OUT_OF_RANGE',
        details: geoValidation
      };
    }

    const fichajeId = generateId();
    const timestamp = getNowISO();
    const timestampLocal = getNowTimestamp();
    getOrCreateSheet('fichajes').appendRow([
      fichajeId,
      timestamp,
      timestampLocal,
      user.dni,
      user.id,
      user.nombre,
      user.apellido,
      params.tipo,
      'WebAuthn (Passkey)',
      'celular',
      '',
      lat,
      lng,
      accuracy,
      'validado',
      ''
    ]);
    logAuditAction('fichaje_registrado_passkey', user.id, {
      fichajeId: fichajeId,
      tipo: params.tipo,
      origen: 'celular'
    });

    return {
      success: true,
      fichajeId: fichajeId,
      timestamp: timestamp,
      usuario: user.nombre + ' ' + user.apellido,
      tipo: params.tipo,
      origen: 'celular',
      message: params.tipo.charAt(0).toUpperCase() + params.tipo.slice(1) +
        ' registrado correctamente'
    };
  }

  // ============================================================================
  // FICHAJE
  // ============================================================================

  /**
  * Registrar fichaje
  * POST /fichaje/registrar
  */
  function registrarFichaje(params) {
    const { dni, pin, tipo, origen, lat, lng, accuracy, terminalId, sessionToken } = params;
    
    // Validar entrada
    if (!dni || !pin || !tipo || !origen) {
      return {
        success: false,
        error: 'Parámetros requeridos faltantes',
        code: 'MISSING_PARAMS'
      };
    }
    
    if (!['ingreso', 'salida'].includes(tipo)) {
      return {
        success: false,
        error: 'Tipo de marcación inválido',
        code: 'INVALID_TYPE'
      };
    }

    if (origen === 'terminal') {
      const actor = getSessionUser_(sessionToken);
      if (!actor) {
        return { success: false, error: 'La sesión venció o no es válida.', code: 'SESSION_EXPIRED' };
      }
      if (actor.rol !== 'administrador') {
        return { success: false, error: 'Solo un administrador puede usar la terminal de fichaje.', code: 'FORBIDDEN' };
      }
      if (!terminalId) {
        return { success: false, error: 'Terminal no autorizada', code: 'TERMINAL_NOT_FOUND' };
      }
    }

    // Validar credenciales
    const authResult = validateCredentials(dni, pin, terminalId);
    if (!authResult.success) {
      return authResult;
    }
    if (authResult.user.pinChangeRequired) {
      return {
        success: false,
        error: 'Debes cambiar tu PIN antes de continuar.',
        code: 'PIN_CHANGE_REQUIRED'
      };
    }
    
    // Validar geolocalización (si viene del celular)
    if (origen === 'celular' && (lat !== null && lng !== null)) {
      const geoValidation = validateGeolocation(lat, lng, accuracy);
      if (!geoValidation.valid) {
        return {
          success: false,
          error: 'Ubicación fuera del rango permitido',
          code: 'GEOLOCATION_OUT_OF_RANGE',
          details: geoValidation
        };
      }
    }
    
    // Crear registro de fichaje
    const fichajeId = generateId();
    const timestamp = getNowISO();
    const timestampLocal = getNowTimestamp();
    
    const fichajeData = [
      fichajeId,
      timestamp,
      timestampLocal,
      dni,
      authResult.user.id,
      authResult.user.nombre,
      authResult.user.apellido,
      tipo,
      origen === 'terminal' ? 'PIN (Terminal)' : 'PIN (Celular)',
      origen,
      terminalId || '',
      lat || '',
      lng || '',
      accuracy || '',
      'validado',
      ''
    ];
    
    // Guardar en hoja de fichajes
    const sheet = getOrCreateSheet('fichajes');
    sheet.appendRow(fichajeData);
    
    // Registrar en log de auditoría
    logAuditAction('fichaje_registrado', authResult.user.id, {
      fichajeId: fichajeId,
      tipo: tipo,
      origen: origen
    });
    
    return {
      success: true,
      fichajeId: fichajeId,
      timestamp: timestamp,
      usuario: authResult.user.nombre + ' ' + authResult.user.apellido,
      tipo: tipo,
      origen: origen,
      message: `${tipo.charAt(0).toUpperCase() + tipo.slice(1)} registrado correctamente`
    };
  }

  /**
  * Validar geolocalización
  */
  function validateGeolocation(lat, lng, accuracy) {
    const distance = calculateDistance(lat, lng, INSTITUTION.lat, INSTITUTION.lng);
    
    return {
      valid: distance <= INSTITUTION.radius,
      distance: Math.round(distance),
      maxDistance: INSTITUTION.radius,
      accuracy: accuracy || 0
    };
  }

  /**
  * Calcular distancia Haversine entre dos puntos
  */
  function calculateDistance(lat1, lng1, lat2, lng2) {
    const R = 6371000; // Radio de la Tierra en metros
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    
    return R * c;
  }

  /**
  * Historial del usuario de la sesión
  * POST /historial { sessionToken, days }
  */
  function consultarHistorial_(params) {
    const user = getSessionUser_(params.sessionToken);
    if (!user) {
      return {
        success: false,
        error: 'La sesión venció o no es válida. Vuelve a iniciar sesión.',
        code: 'SESSION_EXPIRED'
      };
    }

    const days = Math.min(Math.max(parseInt(params.days, 10) || 30, 1), 90);
    return { success: true, data: getFichajeHistorial_(user.dni, days) };
  }

  function getFichajeHistorial_(dni, days) {
    const data = getSheetData('fichajes');
    const historial = [];
    
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][3]).trim() === String(dni).trim()) {
        const timestamp = new Date(data[i][1]);
        
        if (timestamp >= startDate) {
          historial.push({
            id: data[i][0],
            timestamp: data[i][1],
            tipo: data[i][7],
            origen: data[i][9],
            terminal: data[i][10],
            estado: data[i][14],
            observaciones: data[i][15]
          });
        }
      }
    }
    
    return historial.reverse(); // Más recientes primero
  }

  // ============================================================================
  // AUDITORÍA
  // ============================================================================

  /**
  * Registrar acción en log de auditoría
  */
  function logAuditAction(action, userId, details = {}) {
    const sheet = getOrCreateSheet('auditoria');
    sheet.appendRow([
      generateId(),
      getNowISO(),
      action,
      userId,
      JSON.stringify(details),
      new Date()
    ]);
  }

  // ============================================================================
  // DOGET - ENDPOINT GET
  // ============================================================================

  // No se entregan datos por GET: las consultas requieren un token en el cuerpo del POST
  function doGet() {
    return ContentService
      .createTextOutput(JSON.stringify({
        success: false,
        error: 'Endpoint no encontrado'
      }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // ============================================================================
  // DOPOST - ENDPOINT POST
  // ============================================================================

  function doPost(e) {
    const path = e.parameter.path || '';
    
    try {
      const payload = JSON.parse(e.postData.contents);

      if (path === 'internal/passkey/user-lookup' ||
          path === 'internal/passkey/attendance') {
        const internalData = verifyInternalRequest_(payload);
        const internalResult = path === 'internal/passkey/user-lookup'
          ? lookupUserForPasskey_(internalData)
          : registrarFichajeConPasskey_(internalData);
        return ContentService
          .createTextOutput(JSON.stringify(internalResult))
          .setMimeType(ContentService.MimeType.JSON);
      }
      
      if (path === 'auth/validate') {
        const result = validateCredentials(payload.dni, payload.pin, payload.terminalId);
        return ContentService
          .createTextOutput(JSON.stringify(result))
          .setMimeType(ContentService.MimeType.JSON);
      }

      if (path === 'users/create') {
        return ContentService
          .createTextOutput(JSON.stringify(createUser_(payload)))
          .setMimeType(ContentService.MimeType.JSON);
      }

      if (path === 'users/change-pin') {
        return ContentService
          .createTextOutput(JSON.stringify(changeUserPin_(payload)))
          .setMimeType(ContentService.MimeType.JSON);
      }
      
      if (path === 'historial') {
        return ContentService
          .createTextOutput(JSON.stringify(consultarHistorial_(payload)))
          .setMimeType(ContentService.MimeType.JSON);
      }
      
      if (path === 'fichaje/registrar') {
        const result = registrarFichaje(payload);
        return ContentService
          .createTextOutput(JSON.stringify(result))
          .setMimeType(ContentService.MimeType.JSON);
      }
      
      return ContentService
        .createTextOutput(JSON.stringify({
          success: false,
          error: 'Endpoint no encontrado'
        }))
        .setMimeType(ContentService.MimeType.JSON);
    } catch (error) {
      return ContentService
        .createTextOutput(JSON.stringify({
          success: false,
          error: error.message
        }))
        .setMimeType(ContentService.MimeType.JSON);
    }
  }

  // ============================================================================
  // FUNCIONES DE INICIALIZACIÓN
  // ============================================================================

  /**
  * Crear estructura de hojas iniciales
  * Ejecutar una vez para configurar la hoja
  */
  function initializeSpreadsheet() {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    
    // Crear hoja de usuarios
    const usersSheet = getOrCreateSheet('usuarios');
    ensureUsersSheetSchema_(usersSheet);
    
    // Crear hoja de fichajes
    const fichajeSheet = getOrCreateSheet('fichajes');
    if (fichajeSheet.getLastRow() === 0) {
      fichajeSheet.appendRow([
        'ID Fichaje', 'Timestamp ISO', 'Timestamp Local', 'DNI', 
        'ID Usuario', 'Nombre', 'Apellido', 'Tipo', 'Método Auth', 
        'Origen', 'ID Terminal', 'Latitud', 'Longitud', 'Precisión (m)', 
        'Estado', 'Observaciones'
      ]);
    }
    
    // Crear hoja de terminales
    const terminalsSheet = getOrCreateSheet('terminales');
    if (terminalsSheet.getLastRow() === 0) {
      terminalsSheet.appendRow([
        'ID Terminal', 'Nombre', 'Ubicación', 'Estado', 
        'Último Uso', 'IP Autorizada'
      ]);
    }
    
    // Crear hoja de intentos fallidos
    const attemptsSheet = getOrCreateSheet('intentos-fallidos');
    if (attemptsSheet.getLastRow() === 0) {
      attemptsSheet.appendRow([
        'ID', 'DNI', 'Terminal/Web', 'Timestamp', 'Fecha'
      ]);
    }
    
    // Crear hoja de auditoría
    const auditSheet = getOrCreateSheet('auditoria');
    if (auditSheet.getLastRow() === 0) {
      auditSheet.appendRow([
        'ID Acción', 'Timestamp', 'Acción', 'Usuario ID', 'Detalles', 'Fecha'
      ]);
    }
    
    Logger.log('Spreadsheet inicializado correctamente');
  }

  /**
  * Agregar usuario de prueba
  */
  function addTestUser() {
    const secret = getPinSecret_();
    if (!secret) {
      throw new Error('Configura ESM_PIN_HMAC_SECRET antes de crear usuarios de prueba.');
    }

    const sheet = getOrCreateSheet('usuarios');
    ensureUsersSheetSchema_(sheet);
    const salt = Utilities.getUuid();
    sheet.appendRow([
      generateId(),
      '12345678',
      'Juan',
      'Pérez',
      'juan.perez@esm.edu.ar',
      'docente',
      'activo',
      hashPin_('123456', salt, secret),
      salt,
      false
    ]);
    Logger.log('Usuario de prueba agregado');
  }

  function migratePlaintextPins() {
    const secret = getPinSecret_();
    if (!secret) {
      throw new Error('Agrega ESM_PIN_HMAC_SECRET en las propiedades del script antes de migrar.');
    }

    const sheet = getOrCreateSheet('usuarios');
    ensureUsersSheetSchema_(sheet);
    const lastRow = sheet.getLastRow();
    sheet.getRange(1, 8).setValue('PIN Hash');
    sheet.getRange(1, 9).setValue('PIN Salt');
    if (lastRow < 2) return;

    const values = sheet.getRange(2, 8, lastRow - 1, 2).getValues();
    const migrated = values.map((row, index) => {
      const hashOrPin = String(row[0] == null ? '' : row[0]).trim();
      const salt = String(row[1] == null ? '' : row[1]).trim();
      if (salt) return [hashOrPin, salt];
      if (!/^\d{6}$/.test(hashOrPin)) {
        throw new Error('PIN inválido o fila sin PIN en usuarios, fila ' + (index + 2));
      }

      const newSalt = Utilities.getUuid();
      return [hashPin_(hashOrPin, newSalt, secret), newSalt];
    });

    sheet.getRange(2, 8, migrated.length, 2).setValues(migrated);
    Logger.log('Migración de PIN completada: ' + migrated.length + ' filas revisadas.');
  }

  function ensureUsersSheetSchema_(sheet) {
    const headers = [
      'ID', 'DNI', 'Nombre', 'Apellido', 'Email',
      'Rol', 'Estado', 'PIN Hash', 'PIN Salt', 'Debe cambiar PIN', 'Versión de sesión'
    ];
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(headers);
      return;
    }

    const currentHeader = sheet.getRange(1, 10).getValue();
    if (!currentHeader) {
      sheet.getRange(1, 10).setValue(headers[9]);
    } else if (String(currentHeader).trim() !== headers[9]) {
      throw new Error('La columna J de usuarios debe llamarse "Debe cambiar PIN".');
    }
    const sessionHeader = sheet.getRange(1, 11).getValue();
    if (!sessionHeader) {
      sheet.getRange(1, 11).setValue(headers[10]);
    } else if (String(sessionHeader).trim() !== headers[10]) {
      throw new Error('La columna K de usuarios debe llamarse "Versión de sesión".');
    }
  }

  function createUser_(params) {
    const actor = getSessionUser_(params.sessionToken);
    if (!actor) {
      return { success: false, error: 'La sesión venció o no es válida.', code: 'SESSION_EXPIRED' };
    }
    if (actor.rol !== 'administrador') {
      return { success: false, error: 'No tienes permiso para dar de alta usuarios.', code: 'FORBIDDEN' };
    }

    const dni = String(params.dni || '').trim();
    const nombre = String(params.nombre || '').trim();
    const apellido = String(params.apellido || '').trim();
    const email = String(params.email || '').trim();
    const rol = String(params.rol || '').trim();
    const initialPin = String(params.initialPin || '');

    if (!/^\d{8}$/.test(dni)) {
      return { success: false, error: 'El DNI debe tener ocho dígitos.', code: 'INVALID_DNI' };
    }
    if (!nombre || nombre.length > 100 || /^[=+\-@]/.test(nombre) ||
        !apellido || apellido.length > 100 || /^[=+\-@]/.test(apellido)) {
      return { success: false, error: 'Ingresa nombre y apellido válidos.', code: 'INVALID_NAME' };
    }
    if (email.length > 254 || /^[=+\-@]/.test(email) ||
        (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      return { success: false, error: 'El correo electrónico no es válido.', code: 'INVALID_EMAIL' };
    }
    if (!['administrador', 'docente', 'personal_administrativo', 'estudiante'].includes(rol)) {
      return { success: false, error: 'El rol seleccionado no es válido.', code: 'INVALID_ROLE' };
    }
    if (!/^\d{6}$/.test(initialPin)) {
      return { success: false, error: 'El PIN inicial debe tener seis dígitos.', code: 'INVALID_PIN_FORMAT' };
    }

    const secret = getPinSecret_();
    if (!secret) {
      return {
        success: false,
        error: 'La configuración segura de PIN no está disponible.',
        code: 'PIN_CONFIGURATION_ERROR'
      };
    }

    const lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
      const currentActor = findUser(actor.dni);
      if (!currentActor || currentActor.estado !== 'activo' ||
          currentActor.rol !== 'administrador' || String(currentActor.id) !== String(actor.id)) {
        return { success: false, error: 'La cuenta administradora no está habilitada.', code: 'FORBIDDEN' };
      }
      if (findUser(dni)) {
        return { success: false, error: 'Ya existe un usuario con ese DNI.', code: 'DUPLICATE_DNI' };
      }

      const sheet = getOrCreateSheet('usuarios');
      ensureUsersSheetSchema_(sheet);
      const salt = Utilities.getUuid();
      const row = sheet.getLastRow() + 1;
      sheet.getRange(row, 2).setNumberFormat('@');
      sheet.getRange(row, 1, 1, 11).setValues([[
        generateId(), dni, nombre, apellido, email, rol, 'activo',
        hashPin_(initialPin, salt, secret), salt, true, generateId()
      ]]);

      logAuditAction('usuario_creado', actor.id, { dni, rol });
      return { success: true, message: 'Usuario creado. Debe cambiar el PIN en su primer acceso.' };
    } finally {
      lock.releaseLock();
    }
  }

  function changeUserPin_(params) {
    const user = getSessionUser_(params.sessionToken, true);
    if (!user) {
      return { success: false, error: 'La sesión venció o no es válida.', code: 'SESSION_EXPIRED' };
    }

    const currentPin = String(params.currentPin || '');
    const newPin = String(params.newPin || '');
    if (!/^\d{6}$/.test(newPin)) {
      return { success: false, error: 'El nuevo PIN debe tener seis dígitos.', code: 'INVALID_PIN_FORMAT' };
    }

    const secret = getPinSecret_();
    if (!secret) {
      return {
        success: false,
        error: 'La configuración segura de PIN no está disponible.',
        code: 'PIN_CONFIGURATION_ERROR'
      };
    }

    const lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
      const currentUser = findUser(user.dni);
      if (!currentUser || currentUser.estado !== 'activo' ||
          String(currentUser.id) !== String(user.id)) {
        return { success: false, error: 'La sesión venció o no es válida.', code: 'SESSION_EXPIRED' };
      }

      if (!currentUser.pinChangeRequired) {
        if (!/^\d{6}$/.test(currentPin)) {
          return { success: false, error: 'Ingresa tu PIN actual.', code: 'INVALID_CURRENT_PIN' };
        }
        const currentPinCheck = verifyUserPin_(currentUser, currentPin);
        if (currentPinCheck.configurationError) {
          return {
            success: false,
            error: 'La verificación segura del PIN no está configurada.',
            code: 'PIN_CONFIGURATION_ERROR'
          };
        }
        if (!currentPinCheck.valid) {
          return { success: false, error: 'El PIN actual es incorrecto.', code: 'INVALID_CURRENT_PIN' };
        }
      }

      const samePinCheck = verifyUserPin_(currentUser, newPin);
      if (samePinCheck.configurationError) {
        return {
          success: false,
          error: 'La verificación segura del PIN no está configurada.',
          code: 'PIN_CONFIGURATION_ERROR'
        };
      }
      if (samePinCheck.valid) {
        return { success: false, error: 'El nuevo PIN debe ser diferente al actual.', code: 'PIN_UNCHANGED' };
      }

      const salt = Utilities.getUuid();
      const pinHash = hashPin_(newPin, salt, secret);
      const sessionVersion = generateId();
      getOrCreateSheet('usuarios').getRange(currentUser.rowIndex, 8, 1, 4)
        .setValues([[pinHash, salt, false, sessionVersion]]);
      logAuditAction('pin_actualizado', currentUser.id, { dni: currentUser.dni });
      const updatedUser = {
        ...currentUser,
        pin: pinHash,
        pinSalt: salt,
        pinChangeRequired: false,
        sessionVersion
      };
      return {
        success: true,
        message: 'PIN actualizado correctamente.',
        sessionToken: generateSessionToken_(updatedUser),
        passkeySessionToken: generatePasskeySessionToken_(updatedUser)
      };
    } finally {
      lock.releaseLock();
    }
  }
