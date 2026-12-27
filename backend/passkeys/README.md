# Verificador de passkeys de ESM Salta

Este servicio verifica WebAuthn con `@simplewebauthn/server`. La PWA usa HTTPS; Apps Script y Google Sheets continúan siendo el registro institucional. El servicio guarda en D1 únicamente identificadores de credenciales, claves públicas, contadores y desafíos de corta duración. Nunca recibe ni almacena huellas, rostro, PIN ni claves privadas.

## Requisitos

- Una cuenta Cloudflare mantenida en el plan gratuito, con Workers y D1 dentro de sus límites gratuitos.
- La PWA publicada en `https://esm-6003.github.io/pwa/`. `RP_ID` debe ser `esm-6003.github.io` y `ALLOWED_ORIGIN` debe ser `https://esm-6003.github.io`, sin la ruta `/pwa/`.
- Node.js 22 o superior y npm para instalar y desplegar Wrangler.
- La implementación web de Apps Script accesible como aplicación web.

No habilites un plan de pago para esta primera etapa. Superar los límites gratuitos puede hacer que una operación falle; no se debe confiar en una actualización automática del plan.

## 1. Crear un secreto compartido

Genera un secreto aleatorio localmente en PowerShell:

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
[Convert]::ToBase64String($bytes)
$rng.Dispose()
```

Guarda el resultado en un gestor seguro. No lo incluyas en Git ni lo envíes por chat.

En Apps Script, abre **Configuración del proyecto → Propiedades del script** y agrega:

| Propiedad | Valor |
|---|---|
| `ESM_PASSKEY_HMAC_SECRET` | El secreto aleatorio recién generado |
| `ESM_PIN_HMAC_SECRET` | Otro secreto aleatorio diferente |

En el proyecto de Apps Script ejecuta `migratePlaintextPins` una vez para convertir los PIN existentes a HMAC con sal. Después, publica una nueva versión de la aplicación web. No compartas los secretos entre ambas propiedades.

## 2. Crear D1 y desplegar el Worker

Desde esta carpeta:

```powershell
npm install
npx wrangler login
npx wrangler d1 create esm-salta-passkeys
```

Copia el `database_id` de la salida de Wrangler en `wrangler.jsonc`, reemplazando `REEMPLAZAR_CON_ID_DE_D1`. Luego aplica el esquema:

```powershell
npx wrangler d1 migrations apply esm-salta-passkeys --remote
```

Configura el mismo valor de `ESM_PASSKEY_HMAC_SECRET` en el Worker sin ponerlo en archivos:

```powershell
npx wrangler secret put ESM_PASSKEY_HMAC_SECRET
```

Despliega:

```powershell
npx wrangler deploy
```

Al finalizar, copia la URL `https://...workers.dev` que informa Wrangler en `js/config.js`:

```js
window.ESM_CONFIG = {
  passkeyApiUrl: 'https://TU-WORKER.workers.dev'
};
```

Publica también los cambios de la PWA. Mientras la URL esté vacía, el acceso biométrico no estará habilitado y solo funcionará el PIN; no alcanza con instalar la PWA ni con tener huella configurada en el teléfono.

El origen permitido del navegador se configura en `wrangler.jsonc`. Si la PWA se cambia a otro dominio, actualiza `ALLOWED_ORIGIN` y `RP_ID` y vuelve a desplegar. Las passkeys registradas para un dominio anterior no funcionarán en el nuevo y deben registrarse nuevamente.

## 3. Flujo de uso

1. El usuario inicia sesión con el DNI y el PIN inicial que le compartió un administrador.
2. En el primer acceso, cambia obligatoriamente ese PIN.
3. En el menú, elige **Habilitar datos biométricos**, pulsa **Configurar este dispositivo** y confirma el diálogo del sistema. El teléfono puede pedir huella, Face ID o el código de desbloqueo configurado en el dispositivo.
4. En los siguientes accesos desde ese dispositivo, ingresa su DNI y elige la opción de passkey.
5. Para cada fichaje personal, la PWA solicita ubicación y luego una verificación WebAuthn nueva vinculada al tipo de marcación y a esa ubicación.
6. El PIN continúa disponible como alternativa.

Cambiar el PIN invalida las sesiones anteriores, pero no elimina las passkeys registradas en los dispositivos.

Si no aparece el botón de acceso o se informa que el servicio no está habilitado, verifica la configuración y publicación anteriores. La passkey debe registrarse primero desde una sesión con PIN; el sistema del dispositivo puede solicitar biometría o su código de desbloqueo.

Por seguridad, el alta de una passkey requiere una sesión PIN iniciada hace menos de cinco minutos. Para agregar otro dispositivo después, cierra sesión y vuelve a entrar con DNI y PIN.

El navegador requiere un contexto seguro (HTTPS; `localhost` solo para desarrollo). El Service Worker y la passkey deben probarse desde el dominio publicado, no desde una URL LAN HTTP.

## Endpoints del Worker

- `POST /passkeys/register/options` y `/register/verify`: alta desde una sesión PIN firmada.
- `POST /passkeys/auth/options` y `/auth/verify`: acceso con passkey.
- `POST /passkeys/status`: consulta de credenciales del usuario autenticado.
- `POST /passkeys/attendance/options` y `/attendance/verify`: fichaje con desafío de un solo uso.
- `GET /health`: comprobación básica.

Apps Script verifica con HMAC las solicitudes internas del Worker, consulta que la cuenta siga activa y registra el fichaje con el método `WebAuthn (Passkey)`. Los desafíos expiran a los cinco minutos y se limpian periódicamente.

## Pruebas

```powershell
npm test
```

Las pruebas locales cubren salud, política de origen y el requisito de iniciar sesión recientemente con PIN para registrar una passkey. El flujo criptográfico completo debe probarse con una cuenta de prueba, el dominio HTTPS real y un teléfono Android/iOS; no debe probarse con marcaciones institucionales reales hasta verificar los registros en la hoja.
