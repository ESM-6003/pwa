# ESM Salta - Aplicación Web Progresiva (PWA)

## 🎵 Escuela Superior de Música de Salta N.º 6003

Aplicación web progresiva para gestión administrativa y académica de la institución.

### ✨ Características Principales

- **📱 Responsive**: Funciona perfectamente en celulares, tablets y computadoras
- **📡 Offline First**: Accesible incluso sin conexión a internet
- **⚡ Rápida**: Carga instantánea gracias al Service Worker
- **🔐 Acceso**: PIN alternativo y passkeys WebAuthn, al configurar el verificador
- **📍 Geolocalización**: Validación de ubicación para fichaje
- **💾 Almacenamiento Local**: Sincronización automática
- **🎨 Diseño Moderno**: Interfaz limpia e intuitiva
- **🗂️ Modular**: Fácil de extender con nuevas funcionalidades

### 🚀 Módulos Disponibles

#### ✅ Versión 1.0.0 (Actual)

1. **Autenticación**
   - Login con DNI y PIN
   - Opción de recordar el DNI en el dispositivo después de ingresar; se puede desactivar en la pantalla de acceso. No guarda el PIN y no se recomienda en dispositivos compartidos.
   - PIN inicial con cambio obligatorio y cambio posterior desde la cuenta
   - El cambio de PIN invalida las sesiones anteriores
   - Login y confirmación de fichajes con passkey, cuando el verificador esté desplegado
   - Alta de usuarios disponible solo para administradores
   - La PWA no recibe ni almacena huellas ni rostro
   - Control de sesión
   - Bloqueo por intentos fallidos

2. **Fichaje Docente - Modo Personal**
   - Registrar ingreso y salida desde celular
   - Validación por geolocalización
   - Historial personal

3. **Fichaje en terminal**
   - Interfaz para computadora institucional accesible solo con sesión de administrador
   - Validación de terminal autorizada
   - Limpieza automática de datos

4. **Historial de Fichajes**
   - Consultar fichajes de los últimos 30 días
   - Filtros por tipo
   - Descarga en CSV

#### 🔄 Próximas versiones

- Panel administrativo completo
- Asistencia de estudiantes
- Consulta de horarios y materias
- Carga de calificaciones
- Comunicaciones institucionales

---

## 📁 Repositorio propio

Esta carpeta es la raíz del repositorio de la PWA: `index.html` queda en el primer nivel. Las otras guías todavía la llaman `pwa/` y usan `https://escuelademusicasalta.com/pwa/`; esa dirección solo vale si el repositorio se publica ahí.

Si cambia el dominio, actualiza `ALLOWED_ORIGIN` y `RP_ID` en `backend/passkeys/wrangler.jsonc`. Para recrear las dependencias del Worker, ejecuta `npm install` en `backend/passkeys/`.

## 🛠️ Instalación Rápida

### Para usuarios finales

1. Abre en tu navegador: https://escuelademusicasalta.com/pwa/
2. Inicia sesión con tu DNI y PIN
3. En el menú del navegador, selecciona "Instalar aplicación"
4. ¡Listo! Ya puedes usar la app desde tu pantalla de inicio

La PWA se instala desde el navegador en HTTPS; no se descarga como APK ni requiere tiendas. Para habilitar passkeys primero hay que desplegar el verificador y configurar sus secretos. Consulta [la guía de passkeys](./backend/passkeys/README.md); hasta entonces, usa el PIN.

**Navegadores soportados:**
- ✅ Chrome/Edge (Android)
- ✅ Safari (iOS 13+)
- ✅ Firefox (all platforms)
- ✅ Chrome/Edge (Windows/Mac/Linux)

### Para desarrolladores

Ver [`INSTALACION.md`](./INSTALACION.md) para configuración completa.

---

## 📋 Requisitos del Sistema

### Hardware
- Dispositivo con conexión a internet (opcional después de instalar)
- GPS en dispositivo para modo personal

### Software
- Navegador web moderno (Chrome, Safari, Edge, Firefox)
- Android 7+ o iOS 13+ (recomendado)

---

## 🔒 Seguridad

- ✅ Protocolo HTTPS en GitHub Pages
- ✅ PIN validado en servidor (Google Apps Script)
- ✅ No se almacenan credenciales en el dispositivo
- ✅ Sesiones con expiración de 24 horas
- ✅ Geolocalización verificada en servidor
- ✅ Logs de auditoría completos
- ✅ Bloqueo automático por intentos fallidos

---

## 📊 Estructura de Datos

### Google Sheets - Base de Datos

La aplicación utiliza Google Sheets como almacenamiento:

```
Hoja: usuarios
├── ID UUID
├── DNI (8 dígitos)
├── Nombre
├── Apellido
├── Email
├── Rol (administrador, docente, etc.)
├── Estado (activo/inactivo)
├── PIN Hash
├── PIN Salt
├── Debe cambiar PIN
└── Versión de sesión

Hoja: fichajes
├── ID Fichaje UUID
├── Timestamp ISO8601
├── DNI Usuario
├── Tipo (ingreso/salida)
├── Origen (celular/terminal)
├── Ubicación (lat/lng/accuracy)
├── Terminal ID
├── Estado (validado/pendiente/rechazado)
└── Observaciones

Hoja: terminales
├── ID Terminal
├── Nombre
├── Ubicación
├── Estado (activa/inactiva)
├── Último Uso
└── IP Autorizada

Hoja: auditoria
├── ID Acción UUID
├── Timestamp
├── Tipo Acción
├── Usuario ID
├── Detalles JSON
└── Fecha
```

---

## 🎯 Casos de Uso

### Docente - Fichaje Personal

1. Llega a la institución
2. Abre la app en su celular
3. Toca "Registrar Ingreso"
4. Permite geolocalización
5. Ingresa PIN
6. ✓ Fichaje registrado

### Administrador - Fichaje en terminal

1. Inicia sesión como administrador en una terminal institucional autorizada
2. Abre "Fichaje en terminal"
3. La persona que ficha ingresa su DNI y PIN y toca "INGRESO"
4. El fichaje queda registrado y los datos se limpian automáticamente

### Administrador - Consultar Reportes

1. Accede a la PWA
2. Entra a "Panel de Administración"
3. Selecciona filtros (fecha, usuario, tipo)
4. Descarga en CSV
5. Envía a dirección

---

## 🌐 Arquitectura

```
┌─────────────────────────────────────┐
│   CLIENTE (PWA)                      │
│  ┌─────────────────────────────────┐ │
│  │ HTML/CSS/JS (Vanilla)           │ │
│  │ - Service Worker                │ │
│  │ - LocalStorage/IndexedDB         │ │
│  │ - Módulos independientes        │ │
│  └─────────────────────────────────┘ │
└──────────────┬──────────────────────┘
               │ HTTPS
               ↓
┌──────────────────────────────────────┐
│   BACKEND (Google Apps Script)       │
│  ┌──────────────────────────────────┐│
│  │ Autenticación                     ││
│  │ Validación de Fichajas            ││
│  │ Verificación de Geolocalización   ││
│  │ Auditoría                         ││
│  └──────────────────────────────────┘│
└──────────────┬──────────────────────┘
               │ Interaction
               ↓
┌──────────────────────────────────────┐
│   ALMACENAMIENTO (Google Sheets)     │
│  ┌──────────────────────────────────┐│
│  │ Usuarios                          ││
│  │ Fichajes (histórico)              ││
│  │ Terminales Autorizadas            ││
│  │ Auditoría/Logs                    ││
│  └──────────────────────────────────┘│
└──────────────────────────────────────┘
```

---

## 🔧 API Endpoints

### Authentication
```
POST /auth/validate
├── dni: string (8 dígitos)
├── pin: string (6 dígitos)
└── terminalId: string (opcional)

Response:
├── success: boolean
├── user: { id, dni, nombre, apellido, email, rol }
└── sessionToken: string
```

### Fichaje
```
POST /fichaje/registrar
├── dni: string
├── pin: string
├── tipo: "ingreso" | "salida"
├── origen: "celular" | "terminal"
├── lat: number (opcional)
├── lng: number (opcional)
├── accuracy: number (opcional)
└── terminalId: string (opcional)

Response:
├── success: boolean
├── fichajeId: string UUID
├── timestamp: ISO8601
└── message: string
```

### Historial
```
POST ?path=historial
Cuerpo: { sessionToken, days }   (days: 1 a 90)

Response:
├── success: boolean
├── code: 'SESSION_EXPIRED' si el token falta, es inválido o venció
└── data: [ { id, timestamp, tipo, origen, estado, ... } ]
```

El DNI se toma del token firmado por el servidor: cada usuario solo ve su propio historial.

### Usuarios

`POST ?path=users/create` crea usuarios únicamente con una sesión válida de administrador. El PIN inicial se convierte en hash con salt y el primer acceso obliga a reemplazarlo.

`POST ?path=users/change-pin` permite establecer el primer PIN o cambiarlo. En el primer acceso no solicita el PIN anterior; para cambios posteriores sí lo requiere.

---

## 📱 Instalación PWA

### Android (Chrome/Edge)
1. Abre https://escuelademusicasalta.com/pwa/
2. Menú (⋮) → "Instalar aplicación"
3. Confirma

### iOS (Safari)
1. Abre https://escuelademusicasalta.com/pwa/
2. Compartir → "Agregar a pantalla de inicio"
3. Confirma

### Windows/Mac (Edge/Chrome)
1. Abre https://escuelademusicasalta.com/pwa/
2. Icono de instalación (esquina superior derecha)
3. Confirma

---

## 🧪 Testing

### Credenciales de Prueba
```
DNI: 12345678
PIN: 123456
Rol: Docente
```

### URLs de Desarrollo
```
Producción: https://escuelademusicasalta.com/pwa/
Local: http://localhost:8000/pwa/ (si usas servidor local)
```

---

## 📝 Cambios y Versiones

### v1.0.0 (Actual)
- ✅ Autenticación básica
- ✅ Alta de usuarios y cambio de PIN
- ✅ Fichaje personal y terminal
- ✅ Historial de fichajes
- ✅ PWA con Service Worker
- ✅ Almacenamiento offline

### v1.1.0 (Próximo)
- 🔄 Panel de administración
- 🔄 Reporte avanzado

### v2.0.0 (Futuro)
- 🔄 Asistencia de estudiantes
- 🔄 Calificaciones
- 🔄 Horarios y materias
- 🔄 Comunicaciones
- 🔄 WebAuthn (biometría)

---

## 📞 Contacto

**Escuela Superior de Música de Salta N.º 6003**
- 📧 Email: consultasmusica6003@gmail.com
- 📱 WhatsApp: +54 9 387 5611579
- 📞 Teléfono: +54 387 4952232
- 🌐 Sitio Web: https://escuelademusicasalta.com/

---

## 📄 Licencia

Este proyecto es propiedad de la Escuela Superior de Música de Salta.
Uso exclusivo para fines administrativos y académicos de la institución.

---

## 🙏 Agradecimientos

Desarrollado con dedicación para mejorar la gestión administrativa de la institución.

**Versión 1.0.0 - Diciembre 2026**
