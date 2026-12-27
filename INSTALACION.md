# ESM Salta PWA - Guía de Implementación

## 📋 Índice

1. [Descripción General](#descripción-general)
2. [Requisitos Previos](#requisitos-previos)
3. [Configuración de Google Apps Script](#configuración-de-google-apps-script)
4. [Configuración de Google Sheets](#configuración-de-google-sheets)
5. [Despliegue en GitHub Pages](#despliegue-en-github-pages)
6. [Instalación de la PWA](#instalación-de-la-pwa)
7. [Configuración Inicial](#configuración-inicial)
8. [Pruebas](#pruebas)
9. [Mantenimiento](#mantenimiento)

---

## Descripción General

**ESM Salta PWA** es una aplicación web progresiva (PWA) diseñada para la Escuela Superior de Música de Salta que permite gestionar:

- ✅ **Fichaje Docente**: Registrar ingreso y salida desde celular; la terminal se habilita desde una sesión de administrador
- ✅ **Autenticación**: Sistema seguro con DNI y PIN
- ✅ **Geolocalización**: Validación de ubicación (celular)
- ✅ **Almacenamiento**: Google Sheets como base de datos
- ✅ **Offline First**: Funciona sin conexión a internet
- ✅ **Instalable**: Se puede instalar como app nativa

---

## Requisitos Previos

### Hardware
- Dispositivo con navegador web moderno
- Para desarrollo: Computadora con acceso a Google y GitHub

### Software
- Navegador web: Chrome, Edge, Firefox o Safari reciente
- Cuenta de Google
- Cuenta de GitHub
- Git (para clonar/actualizar el repositorio)

### Acceso
- Administrador de Google Drive
- Acceso a GitHub Pages del sitio web institucional

---

## Configuración de Google Apps Script

### Paso 1: Crear un nuevo Apps Script

1. Ve a [script.google.com](https://script.google.com)
2. Haz clic en **"Nuevo proyecto"**
3. Renombra el proyecto a `ESM-Salta-Backend`

### Paso 2: Copiar el código

1. Abre el archivo [`pwa/backend/Code.gs`](../pwa/backend/Code.gs)
2. Copia todo el contenido
3. Pégalo en el editor de Google Apps Script
4. Guarda el proyecto (Ctrl+S)

### Paso 3: Reemplazar el ID de la hoja

1. En `Code.gs`, línea ~10, reemplaza:
   ```javascript
   const SPREADSHEET_ID = 'REEMPLAZAR_CON_ID_DE_SHEET';
   ```
   Con el ID de tu Google Sheet (mira la URL: `docs.google.com/spreadsheets/d/{ID}`)

### Paso 4: Inicializar la base de datos

1. En el editor, selecciona la función `initializeSpreadsheet`
2. Haz clic en **"Ejecutar"** (▶ Ejecutar)
3. Permite los permisos que solicita Google
4. La hoja será creada automáticamente

### Paso 5: Desplegar como Web App

1. Haz clic en **"Implementar"** → **"Implementación nueva"**
2. Tipo: **"Aplicación Web"**
3. Ejecutar como: **Tu usuario (preferiblemente)**
4. Acceso de quién ejecuta el script: **Cualquiera**
5. **Desplegar**

> ⚠️ **Importante**: Copia la URL de despliegue. Será algo como:
> ```
> https://script.google.com/macros/d/{SCRIPT_ID}/useless
> ```

### Paso 6: Agregar usuario de prueba

En Google Apps Script:
1. Selecciona la función `addTestUser`
2. Haz clic en **"Ejecutar"**

Se agregará un usuario de prueba:
- **DNI**: 12345678
- **Nombre**: Juan
- **Apellido**: Pérez
- **PIN**: 123456
- **Rol**: docente

---

## Configuración de Google Sheets

### Acceder a la hoja

1. Ve a [drive.google.com](https://drive.google.com)
2. Busca la carpeta compartida por Google Apps Script
3. Abre la hoja `ESM-Salta-Backend`

### Estructura de hojas

La hoja contiene las siguientes pestañas:

#### 1. **usuarios**
- ID, DNI, Nombre, Apellido, Email, Rol, Estado, PIN Hash, PIN Salt, Debe cambiar PIN, Versión de sesión
- Los usuarios nuevos se crean desde la PWA con una cuenta administradora

#### 2. **fichajes**
- Registro histórico de todos los fichajes
- ID Fichaje, Timestamp, DNI, Usuario, Tipo, Origen, Ubicación, etc.

#### 3. **terminales**
- Dispositivos autorizados para terminal
- ID Terminal, Nombre, Ubicación, Estado, IP Autorizada

#### 4. **intentos-fallidos**
- Control de intentos de login fallidos

#### 5. **auditoria**
- Registro de todas las acciones críticas

### Agregar usuarios

1. Inicia sesión con una cuenta cuyo rol sea `administrador`.
2. Abre **Gestión de Usuarios** desde el menú.
3. Completa DNI, nombre, apellido, rol y PIN inicial de seis dígitos.
4. Comparte el PIN inicial por un canal seguro. El sistema lo guarda como hash y exige cambiarlo en el primer acceso.
5. Después de cambiarlo, el usuario puede registrar una passkey desde el menú **Habilitar datos biométricos** → **Configurar este dispositivo**. En ese dispositivo podrá iniciar sesión con DNI y autenticación del teléfono, sin escribir el PIN.

Para cambiar el PIN más adelante, el usuario inicia sesión y elige **Cambiar PIN**. Se solicita el PIN actual y el nuevo PIN de seis dígitos.
Al guardarlo se invalidan las demás sesiones; en otros dispositivos hay que volver a iniciar sesión.

---

## Despliegue en GitHub Pages

### Paso 1: Ubicar el repositorio

El código PWA está en la carpeta `pwa/` del repositorio de GitHub Pages:
```
escuelademusicasalta.com/pwa/
```

### Paso 2: Configurar URL del backend

1. Abre `pwa/js/app.js`
2. En la clase `ESMApp`, asegúrate de que `esmApi.getBackendUrl()` retorne la URL correcta
3. Alternativamente, puedes establecerlo en localStorage:
   ```javascript
   localStorage.setItem('esm_backend_url', 'https://script.google.com/macros/d/{SCRIPT_ID}/useless');
   ```

### Paso 3: Actualizar manifest.json

Abre `pwa/manifest.json` y verifica:
- `start_url`: Debe ser `/pwa/index.html`
- `scope`: Debe ser `/pwa/`
- `icons` y `screenshots`: Rutas correctas a imágenes

### Paso 4: Crear iconos

Coloca imágenes en `pwa/img/`:
- `icon-192.png` (192x192px)
- `icon-192-maskable.png` (192x192px, formato maskable)
- `icon-512.png` (512x512px)
- `icon-512-maskable.png` (512x512px, formato maskable)
- `screenshot-540.png` (540x720px)
- `screenshot-1280.png` (1280x720px)

### Paso 5: Hacer push a GitHub

```bash
cd web-main
git add .
git commit -m "feat: Agregar PWA de gestión"
git push origin main
```

### Paso 6: Verificar en GitHub Pages

La aplicación estará disponible en:
```
https://escuelademusicasalta.com/pwa/
```

---

## Instalación de la PWA

### En dispositivos Android/Chrome

1. Abre https://escuelademusicasalta.com/pwa/
2. Haz clic en el menú (⋮)
3. Selecciona **"Instalar aplicación"** o **"Instalar ESM Salta"**
4. Confirma la instalación

### En dispositivos iOS/Safari

1. Abre https://escuelademusicasalta.com/pwa/ en Safari
2. Haz clic en **"Compartir"**
3. Selecciona **"Agregar a pantalla de inicio"**
4. Elige el nombre y confirma

### En Windows/macOS (Edge, Chrome)

1. Abre https://escuelademusicasalta.com/pwa/
2. Haz clic en el icono de instalación (esquina superior derecha)
3. O en el menú (⋮) → **"Instalar aplicación"**

---

## Configuración Inicial

### 1. Crear cuenta de administrador

Si todavía no existe una cuenta administradora, sigue la guía [Crear la primera cuenta administradora](./ALTA-ADMINISTRADOR-INICIAL.md). Usa el rol `administrador` (las cuentas antiguas con rol `admin` también se reconocen). No publiques credenciales de prueba en producción.

### 2. Agregar usuarios

Desde una sesión de administrador, abre **Gestión de Usuarios** en la PWA y completa el formulario de alta. El usuario cambia el PIN inicial obligatoriamente antes de acceder al resto de la aplicación.

### 3. Configurar terminales

1. Abre la hoja **"terminales"**
2. Agrega una fila con:
   - ID Terminal: Identificador único (ej: `TERMO-SALA-1`)
   - Nombre: Ubicación física
   - Ubicación: Descripción
   - Estado: `activa`
   - IP Autorizada: IP de la red institucional (opcional)

### 4. Crear grupos/comisiones (futuro)

Para versiones futuras, se agregará gestión de grupos de estudiantes.

---

## Pruebas

### Test de autenticación

```
DNI: 12345678
PIN: 123456
Rol: docente
```

**Pruebas a realizar:**
- ✅ Login exitoso
- ✅ Login con credenciales inválidas
- ✅ Bloqueo después de 5 intentos fallidos
- ✅ Logout
- ✅ Sesión expira después de 24 horas

### Test de fichaje personal (celular)

**Requisitos:**
- Dispositivo móvil con navegador GPS
- Conexión a internet

**Pruebas:**
- ✅ Solicitud de geolocalización
- ✅ Validación de distancia (dentro del radio)
- ✅ Validación de distancia (fuera del radio)
- ✅ Registro exitoso de ingreso
- ✅ Registro exitoso de salida
- ✅ Almacenamiento offline

### Test de fichaje terminal (escritorio)

**Requisitos:**
- Computadora con navegador
- Conexión a internet
- Sesión de administrador y terminal autorizada

**Pruebas:**
- ✅ Acceso desde terminal autorizada
- ✅ Rechazo desde terminal no autorizada
- ✅ Rechazo de sesiones que no sean de administrador
- ✅ Limpieza de datos después del fichaje
- ✅ Sonido de confirmación

### Test de PWA

**Requisitos:**
- Dispositivo con navegador soportado

**Pruebas:**
- ✅ Instalación de PWA
- ✅ Acceso al ícono en pantalla de inicio
- ✅ Funcionar sin conexión a internet
- ✅ Cache de estáticos
- ✅ Sincronización automática

---

## Mantenimiento

### Respaldos

**Google Sheets** realiza respaldos automáticos. Para descargar manualmente:

1. Abre la hoja en Google Sheets
2. Archivo → Descargar → Como Excel/CSV

### Actualizar código

Para actualizar la PWA:

```bash
cd web-main
git pull origin main
# Realizar cambios
git add .
git commit -m "fix: Descripción"
git push origin main
```

Los cambios se reflejarán automáticamente en GitHub Pages.

### Monitorear logs

1. Abre la hoja **"auditoria"**
2. Consulta acciones, usuario y timestamp
3. Verifica intentos fallidos en **"intentos-fallidos"**

### Actualizar Google Apps Script

Si necesitas cambiar el backend:

1. Abre [script.google.com](https://script.google.com)
2. Realiza los cambios en `Code.gs`
3. Guarda (Ctrl+S)
4. Haz clic en **"Implementar"** → **"Implementación nueva"**
5. Selecciona la versión anterior y haz clic en **"Reemplazar"**

---

## Troubleshooting

### "No se puede conectar al servidor"

- ✅ Verifica la URL del backend en `localStorage.setItem('esm_backend_url', ...)`
- ✅ Verifica que Google Apps Script esté publicado y accesible
- ✅ Verifica CORS (Google Apps Script debería permitir cualquier origen)

### "Ubicación no disponible"

- ✅ Verifica que el navegador tenga permiso de geolocalización
- ✅ En iOS, verifica que el WiFi esté habilitado (Safari requiere WiFi para GPS aproximado)
- ✅ En Android, verifica que "Ubicación" esté activado en Configuración

### "Usuario no encontrado"

- ✅ Verifica DNI en la hoja **"usuarios"**
- ✅ Verifica que el estado sea **"activo"**
- ✅ Verifica que el PIN sea correcto

### Service Worker no se registra

- ✅ Verifica que la URL sea HTTPS
- ✅ Verifica que `manifest.json` sea válido
- ✅ Limpia caché del navegador (Ctrl+Shift+Delete)

---

## Soporte

Para reportar problemas o sugerencias:

1. Contacta al administrador de TI de la institución
2. Abre un issue en el repositorio de GitHub (si tiene acceso)
3. Envía un email a: consultasmusica6003@gmail.com

---

## Versión

- **Versión**: 1.0.0
- **Última actualización**: Diciembre 2026
- **Autor**: ESM Salta - Sistema de Gestión
