import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse
} from '@simplewebauthn/server';

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const MAX_CREDENTIALS_PER_USER = 5;

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    try {
      const url = new URL(request.url);
      if (url.pathname !== '/health' && !isAllowedOrigin(request, env)) {
        return json({ success: false, error: 'Origen no autorizado' }, 403, cors);
      }

      if (request.method === 'GET' && url.pathname === '/health') {
        return json({ success: true }, 200, cors);
      }
      if (request.method !== 'POST') {
        return json({ success: false, error: 'Método no permitido' }, 405, cors);
      }

      const body = await request.json();
      const response = await routeRequest(url.pathname, body, request, env);
      return json(response, response.success === false ? 400 : 200, cors);
    } catch (error) {
      console.error('[passkeys] Request failed:', error.name || 'Error');
      return json({ success: false, error: safeErrorMessage(error) }, 400, cors);
    }
  },

  async scheduled(_event, env, context) {
    context.waitUntil(Promise.all([
      env.DB.prepare(
        'DELETE FROM passkey_challenges WHERE expires_at <= ? OR consumed_at IS NOT NULL'
      ).bind(Date.now()).run(),
      env.DB.prepare(
        'DELETE FROM passkey_rate_limits WHERE window_started_at <= ?'
      ).bind(Date.now() - 60 * 60 * 1000).run()
    ]));
  }
};

async function routeRequest(path, body, request, env) {
  switch (path) {
    case '/passkeys/register/options':
      return registrationOptions(request, env);
    case '/passkeys/register/verify':
      return verifyRegistration(body, request, env);
    case '/passkeys/auth/options':
      return authenticationOptions(body, env);
    case '/passkeys/auth/verify':
      return verifyAuthentication(body, env);
    case '/passkeys/status':
      return credentialStatus(request, env);
    case '/passkeys/attendance/options':
      return attendanceOptions(body, request, env);
    case '/passkeys/attendance/verify':
      return verifyAttendance(body, request, env);
    default:
      return { success: false, error: 'Endpoint no encontrado' };
  }
}

async function registrationOptions(request, env) {
  const claims = await requireSession(request, env);
  if (!isFreshPinSession(claims)) {
    return { success: false, error: 'Para registrar una passkey, vuelve a iniciar sesión con PIN.' };
  }
  const userResult = await lookupSessionUser(env, claims);
  if (!userResult.success) {
    return { success: false, error: 'La cuenta no está habilitada para passkeys' };
  }

  const existing = await env.DB.prepare(
    'SELECT credential_id, transports FROM passkey_credentials WHERE user_id = ?'
  ).bind(claims.sub).all();
  if (existing.results.length >= MAX_CREDENTIALS_PER_USER) {
    return { success: false, error: 'La cuenta alcanzó el máximo de dispositivos registrados' };
  }

  const options = await generateRegistrationOptions({
    rpName: env.RP_NAME,
    rpID: env.RP_ID,
    userID: new TextEncoder().encode(claims.sub),
    userName: userResult.user.dni,
    userDisplayName: `${userResult.user.nombre} ${userResult.user.apellido}`.trim(),
    attestationType: 'none',
    excludeCredentials: existing.results.map(row => ({
      id: row.credential_id,
      transports: parseJsonArray(row.transports)
    })),
    authenticatorSelection: {
      authenticatorAttachment: 'platform',
      residentKey: 'preferred',
      userVerification: 'required'
    }
  });

  await saveChallenge(env.DB, options.challenge, claims.sub, 'registration', {});
  return { success: true, options };
}

async function verifyRegistration(body, request, env) {
  const claims = await requireSession(request, env);
  if (!isFreshPinSession(claims)) {
    return { success: false, error: 'La autorización para registrar la passkey venció. Inicia sesión con PIN.' };
  }
  const userResult = await lookupSessionUser(env, claims);
  if (!userResult.success) {
    return { success: false, error: 'La cuenta ya no está habilitada' };
  }

  const credential = body.credential;
  if (!credential || !credential.id) {
    return { success: false, error: 'Respuesta de passkey incompleta' };
  }

  const challenge = await consumeChallenge(
    env.DB,
    credential.response && credential.response.clientDataJSON,
    claims.sub,
    'registration'
  );
  if (!challenge) {
    return { success: false, error: 'El desafío venció o ya fue utilizado. Intenta de nuevo.' };
  }

  const verification = await verifyRegistrationResponse({
    response: credential,
    expectedChallenge: challenge.challenge,
    expectedOrigin: env.ALLOWED_ORIGIN,
    expectedRPID: env.RP_ID,
    requireUserVerification: true
  });

  if (!verification.verified || !verification.registrationInfo) {
    return { success: false, error: 'No se pudo verificar el registro de la passkey' };
  }

  const storedCredential = verification.registrationInfo.credential;
  await env.DB.prepare(
    `INSERT INTO passkey_credentials
       (credential_id, user_id, public_key, sign_count, transports, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).bind(
    storedCredential.id,
    claims.sub,
    bytesToBase64Url(storedCredential.publicKey),
    storedCredential.counter,
    JSON.stringify(storedCredential.transports || []),
    Date.now()
  ).run();

  return { success: true, message: 'Passkey registrada en este dispositivo' };
}

async function authenticationOptions(body, env) {
  const dni = normalizeDni(body.dni);
  await applyRateLimit(env.DB, `auth:${await hashBase64Url(dni)}`, 10, 15 * 60 * 1000);
  const lookup = await gasInternal(env, 'internal/passkey/user-lookup', { dni });
  if (!lookup.success) {
    return { success: false, error: 'No se encontró una passkey para ese DNI. Usa el PIN o consulta a administración.' };
  }

  const rows = await env.DB.prepare(
    `SELECT credential_id, transports
     FROM passkey_credentials WHERE user_id = ?`
  ).bind(lookup.user.id).all();
  if (!rows.results.length) {
    return { success: false, error: 'No se encontró una passkey para ese DNI. Usa el PIN o consulta a administración.' };
  }

  const options = await generateAuthenticationOptions({
    rpID: env.RP_ID,
    allowCredentials: rows.results.map(row => ({
      id: row.credential_id,
      transports: parseJsonArray(row.transports)
    })),
    userVerification: 'required'
  });
  await saveChallenge(env.DB, options.challenge, lookup.user.id, 'authentication', {});
  return { success: true, options };
}

async function verifyAuthentication(body, env) {
  const credential = body.credential;
  const dni = normalizeDni(body.dni);
  if (!credential || !credential.id) {
    return { success: false, error: 'Respuesta de passkey incompleta' };
  }

  const lookup = await gasInternal(env, 'internal/passkey/user-lookup', { dni });
  if (!lookup.success) {
    return { success: false, error: 'La cuenta no está habilitada' };
  }
  const userId = lookup.user.id;
  const stored = await getCredential(env.DB, userId, credential.id);
  if (!stored) {
    return { success: false, error: 'La passkey no pertenece a esta cuenta' };
  }

  const challenge = await consumeChallenge(
    env.DB,
    credential.response && credential.response.clientDataJSON,
    userId,
    'authentication'
  );
  if (!challenge) {
    return { success: false, error: 'El desafío venció o ya fue utilizado. Intenta de nuevo.' };
  }

  const verification = await verifyAuthenticationResponse({
    response: credential,
    expectedChallenge: challenge.challenge,
    expectedOrigin: env.ALLOWED_ORIGIN,
    expectedRPID: env.RP_ID,
    credential: credentialForVerification(stored),
    requireUserVerification: true
  });
  if (!verification.verified) {
    return { success: false, error: 'No se pudo verificar la passkey' };
  }

  await updateCredentialCounter(env.DB, stored.credential_id, verification.authenticationInfo.newCounter);
  return {
    success: true,
    user: {
      id: lookup.user.id,
      dni: lookup.user.dni,
      nombre: lookup.user.nombre,
      apellido: lookup.user.apellido,
      email: lookup.user.email,
      rol: lookup.user.rol,
      pinChangeRequired: lookup.user.pinChangeRequired
    },
    sessionToken: await createSessionToken(lookup.user, env.ESM_PASSKEY_HMAC_SECRET)
  };
}

async function credentialStatus(request, env) {
  const claims = await requireSession(request, env);
  const lookup = await lookupSessionUser(env, claims);
  if (!lookup.success) {
    return { success: false, error: 'La cuenta no está habilitada' };
  }
  const count = await env.DB.prepare(
    'SELECT COUNT(*) AS count FROM passkey_credentials WHERE user_id = ?'
  ).bind(claims.sub).first();
  return { success: true, registered: Number(count.count) > 0 };
}

async function attendanceOptions(body, request, env) {
  const claims = await requireSession(request, env);
  const payload = validateAttendancePayload(body);
  const [lookup, rows] = await Promise.all([
    lookupSessionUser(env, claims),
    env.DB.prepare(
      `SELECT credential_id, transports
       FROM passkey_credentials WHERE user_id = ?`
    ).bind(claims.sub).all()
  ]);
  if (!lookup.success) {
    return { success: false, error: 'La cuenta no está habilitada' };
  }

  if (!rows.results.length) {
    return { success: false, error: 'No hay una passkey registrada para esta cuenta' };
  }

  const options = await generateAuthenticationOptions({
    rpID: env.RP_ID,
    allowCredentials: rows.results.map(row => ({
      id: row.credential_id,
      transports: parseJsonArray(row.transports)
    })),
    userVerification: 'required'
  });
  await saveChallenge(env.DB, options.challenge, claims.sub, 'attendance', payload);
  return { success: true, options };
}

async function verifyAttendance(body, request, env) {
  const claims = await requireSession(request, env);
  const credential = body.credential;
  if (!credential || !credential.id) {
    return { success: false, error: 'Respuesta de passkey incompleta' };
  }
  const [lookup, stored] = await Promise.all([
    lookupSessionUser(env, claims),
    getCredential(env.DB, claims.sub, credential.id)
  ]);
  if (!lookup.success) {
    return { success: false, error: 'La cuenta no está habilitada' };
  }
  if (!stored) {
    return { success: false, error: 'La passkey no pertenece a esta cuenta' };
  }

  const challenge = await consumeChallenge(
    env.DB,
    credential.response && credential.response.clientDataJSON,
    claims.sub,
    'attendance'
  );
  if (!challenge) {
    return { success: false, error: 'El desafío venció o ya fue utilizado. Intenta de nuevo.' };
  }

  const verification = await verifyAuthenticationResponse({
    response: credential,
    expectedChallenge: challenge.challenge,
    expectedOrigin: env.ALLOWED_ORIGIN,
    expectedRPID: env.RP_ID,
    credential: credentialForVerification(stored),
    requireUserVerification: true
  });
  if (!verification.verified) {
    return { success: false, error: 'No se pudo verificar la passkey' };
  }

  await updateCredentialCounter(env.DB, stored.credential_id, verification.authenticationInfo.newCounter);
  const attendance = JSON.parse(challenge.payload_json);
  return gasInternal(env, 'internal/passkey/attendance', {
    userId: claims.sub,
    dni: lookup.user.dni,
    sessionVersion: String(claims.sessionVersion || ''),
    ...attendance
  });
}

function lookupSessionUser(env, claims) {
  return gasInternal(env, 'internal/passkey/user-lookup', {
    dni: claims.dni,
    userId: claims.sub,
    sessionVersion: String(claims.sessionVersion || ''),
    requireSessionVersion: true
  });
}

function credentialForVerification(row) {
  return {
    id: row.credential_id,
    publicKey: base64UrlToBytes(row.public_key),
    counter: Number(row.sign_count),
    transports: parseJsonArray(row.transports)
  };
}

async function getCredential(db, userId, credentialId) {
  return db.prepare(
    `SELECT credential_id, user_id, public_key, sign_count, transports
     FROM passkey_credentials WHERE user_id = ? AND credential_id = ?`
  ).bind(userId, credentialId).first();
}

async function updateCredentialCounter(db, credentialId, counter) {
  await db.prepare(
    'UPDATE passkey_credentials SET sign_count = ?, last_used_at = ? WHERE credential_id = ?'
  ).bind(Number(counter), Date.now(), credentialId).run();
}

async function saveChallenge(db, challenge, userId, purpose, payload) {
  await db.prepare(
    'DELETE FROM passkey_challenges WHERE expires_at <= ? OR consumed_at IS NOT NULL'
  ).bind(Date.now()).run();
  await db.prepare(
    `INSERT INTO passkey_challenges
       (challenge, user_id, purpose, payload_json, expires_at)
     VALUES (?, ?, ?, ?, ?)`
  ).bind(challenge, userId, purpose, JSON.stringify(payload), Date.now() + CHALLENGE_TTL_MS).run();
}

async function consumeChallenge(db, clientDataJSON, userId, purpose) {
  const challengeValue = readClientChallenge(clientDataJSON);
  if (!challengeValue) return null;
  const row = await db.prepare(
    `UPDATE passkey_challenges SET consumed_at = ?
     WHERE challenge = ? AND user_id = ? AND purpose = ?
       AND consumed_at IS NULL AND expires_at > ?
     RETURNING challenge, payload_json`
  ).bind(Date.now(), challengeValue, userId, purpose, Date.now()).first();
  if (row) {
    await db.prepare('UPDATE passkey_challenges SET payload_json = ? WHERE challenge = ?')
      .bind('{}', challengeValue).run();
  }
  return row;
}

function readClientChallenge(clientDataJSON) {
  if (typeof clientDataJSON !== 'string') return null;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(base64UrlToBytes(clientDataJSON)));
    return typeof parsed.challenge === 'string' ? parsed.challenge : null;
  } catch {
    return null;
  }
}

async function applyRateLimit(db, key, maxAttempts, windowMs) {
  const now = Date.now();
  const cutoff = now - windowMs;
  await db.prepare('DELETE FROM passkey_rate_limits WHERE window_started_at <= ?')
    .bind(now - windowMs * 2).run();
  const row = await db.prepare(
    `INSERT INTO passkey_rate_limits (rate_key, window_started_at, attempts)
     VALUES (?, ?, 1)
     ON CONFLICT(rate_key) DO UPDATE SET
       attempts = CASE WHEN window_started_at <= ? THEN 1 ELSE attempts + 1 END,
       window_started_at = CASE WHEN window_started_at <= ? THEN excluded.window_started_at
                                ELSE window_started_at END
     RETURNING attempts`
  ).bind(key, now, cutoff, cutoff).first();
  if (Number(row.attempts) > maxAttempts) {
    throw new Error('Demasiados intentos. Espera unos minutos antes de volver a probar.');
  }
}

function validateAttendancePayload(body) {
  const tipo = body.tipo;
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  const accuracy = Number(body.accuracy);
  if (!['ingreso', 'salida'].includes(tipo) ||
      !Number.isFinite(lat) || lat < -90 || lat > 90 ||
      !Number.isFinite(lng) || lng < -180 || lng > 180 ||
      !Number.isFinite(accuracy) || accuracy <= 0) {
    throw new Error('Datos de fichaje o ubicación inválidos');
  }
  return { tipo, lat, lng, accuracy };
}

async function gasInternal(env, path, data) {
  if (!env.GAS_WEB_APP_URL || !env.ESM_PASSKEY_HMAC_SECRET) {
    throw new Error('El servicio de passkeys no está configurado');
  }

  const timestamp = String(Date.now());
  const nonce = crypto.randomUUID();
  const dataJson = JSON.stringify(data);
  const message = `${timestamp}\n${nonce}\n${dataJson}`;
  const signature = await hmacBase64Url(message, env.ESM_PASSKEY_HMAC_SECRET);
  const envelope = JSON.stringify({ timestamp, nonce, data: dataJson, signature });
  const url = new URL(env.GAS_WEB_APP_URL);
  url.searchParams.set('path', path);
  const response = await fetch(url.toString(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: envelope
  });
  if (!response.ok) {
    throw new Error('No se pudo contactar el servicio institucional');
  }
  return response.json();
}

async function requireSession(request, env) {
  const authorization = request.headers.get('Authorization') || '';
  const match = authorization.match(/^Bearer ([A-Za-z0-9_.-]+)$/);
  if (!match) throw new Error('Sesión no válida');
  const claims = await verifySessionToken(match[1], env.ESM_PASSKEY_HMAC_SECRET);
  if (!claims) throw new Error('Sesión vencida o no válida');
  return claims;
}

async function hashBase64Url(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return bytesToBase64Url(new Uint8Array(digest));
}

function isFreshPinSession(claims) {
  const now = Math.floor(Date.now() / 1000);
  return claims.method === 'pin' &&
    Number.isInteger(claims.iat) &&
    claims.iat <= now &&
    now - claims.iat <= 5 * 60;
}

async function createSessionToken(user, secret) {
  if (!secret) throw new Error('El secreto compartido no está configurado');
  const issuedAt = Math.floor(Date.now() / 1000);
  const payload = {
    sub: String(user.id),
    dni: String(user.dni),
    iat: issuedAt,
    exp: issuedAt + SESSION_TTL_SECONDS,
    method: 'passkey',
    sessionVersion: String(user.sessionVersion || '')
  };
  const encoded = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  return `${encoded}.${await hmacBase64Url(encoded, secret)}`;
}

async function verifySessionToken(token, secret) {
  if (!secret) throw new Error('El secreto compartido no está configurado');
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const valid = await crypto.subtle.verify(
    'HMAC',
    key,
    base64UrlToBytes(parts[1]),
    new TextEncoder().encode(parts[0])
  );
  if (!valid) return null;
  const claims = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[0])));
  if (!claims.sub || !claims.dni || !Number.isInteger(claims.iat) ||
      !['pin', 'passkey'].includes(claims.method) ||
      !Number.isInteger(claims.exp) ||
      claims.exp <= Math.floor(Date.now() / 1000)) return null;
  return claims;
}

async function hmacBase64Url(message, secret) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return bytesToBase64Url(new Uint8Array(signature));
}

function bytesToBase64Url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64 + '='.repeat((4 - base64.length % 4) % 4));
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

function parseJsonArray(value) {
  try {
    const result = JSON.parse(value || '[]');
    return Array.isArray(result) ? result : [];
  } catch {
    return [];
  }
}

function normalizeDni(value) {
  const dni = String(value || '').trim();
  if (!/^\d{7,8}$/.test(dni)) throw new Error('Ingresa un DNI válido');
  return dni;
}

function isAllowedOrigin(request, env) {
  const origin = request.headers.get('Origin');
  return origin === env.ALLOWED_ORIGIN;
}

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin');
  const headers = new Headers({
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '600',
    'Vary': 'Origin'
  });
  if (origin && origin === env.ALLOWED_ORIGIN) {
    headers.set('Access-Control-Allow-Origin', origin);
  }
  return headers;
}

function json(data, status, headers) {
  const responseHeaders = new Headers(headers);
  responseHeaders.set('Content-Type', 'application/json; charset=utf-8');
  responseHeaders.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify(data), { status, headers: responseHeaders });
}

function safeErrorMessage(error) {
  const message = String(error && error.message || '');
  if (message.startsWith('Demasiados intentos') ||
      message.startsWith('Ingresa') ||
      message.startsWith('El servicio') ||
      message.startsWith('Sesión')) return message;
  return 'No se pudo completar la autenticación. Intenta nuevamente.';
}
