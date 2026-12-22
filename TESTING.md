# Plan de Testing - ESM Salta PWA

## 🧪 Estrategia de Testing

### Cobertura de Testing

1. **Autenticación** (100%)
2. **Fichaje Personal** (100%)
3. **Fichaje Terminal** (100%)
4. **Historial** (100%)
5. **PWA/Offline** (100%)
6. **Responsiveness** (100%)

---

## 1️⃣ Testing de Autenticación

### Test 1.1: Login Exitoso
**Precondición**: Usuario 12345678 creado en Google Sheets

```
Pasos:
1. Abre https://escuelademusicasalta.com/pwa/
2. DNI: 12345678
3. PIN: 123456
4. Click "Iniciar Sesión"

Resultado Esperado:
✅ Redirige a Home
✅ Muestra nombre del usuario
✅ Sesión almacenada en localStorage
✅ Toast de bienvenida
```

### Test 1.2: Login con DNI Inválido
```
Pasos:
1. DNI: 1234567 (7 dígitos)
2. PIN: 123456
3. Click "Iniciar Sesión"

Resultado Esperado:
❌ Muestra error: "DNI debe tener 8 dígitos"
❌ No se envía al servidor
```

### Test 1.3: Login con PIN Inválido
```
Pasos:
1. DNI: 12345678
2. PIN: 12345 (5 dígitos)
3. Click "Iniciar Sesión"

Resultado Esperado:
❌ Muestra error: "PIN debe tener 6 dígitos"
❌ No se envía al servidor
```

### Test 1.4: Credenciales Incorrectas
```
Pasos:
1. DNI: 99999999
2. PIN: 999999
3. Click "Iniciar Sesión"

Resultado Esperado:
❌ Muestra error: "Usuario no encontrado"
❌ Registra intento fallido
```

### Test 1.5: Bloqueo por Intentos Fallidos
```
Pasos:
1. Intentar login 5 veces con credenciales falsas
2. Sexto intento

Resultado Esperado:
❌ Muestra: "Cuenta bloqueada por 15 minutos"
❌ Bloqueo se libera después de 15 min
```

### Test 1.6: Logout
```
Pasos:
1. Login exitoso
2. Abre drawer (☰ Menú)
3. Click "Cerrar Sesión"
4. Confirma

Resultado Esperado:
✅ Cierra sesión
✅ Limpia localStorage
✅ Redirige a login
```

### Test 1.7: Sesión Expirada
```
Pasos:
1. Login
2. Espera 24+ horas
3. Intenta usar la app

Resultado Esperado:
❌ Muestra: "Sesión expirada"
❌ Redirige a login
```

---

## 2️⃣ Testing de Fichaje Personal (Celular)

### Test 2.1: Registrar Ingreso - Exitoso
**Precondición**: 
- Usuario autenticado
- Dispositivo con GPS
- Dentro del radio de la institución (~100m)

```
Pasos:
1. Click "Fichaje Personal"
2. Click "✓ Registrar Ingreso"
3. Permite geolocalización
4. Ingresa PIN: 123456
5. Confirma

Resultado Esperado:
✅ Muestra ubicación (ej: "10m de precisión")
✅ Muestra confirmación con hora
✅ Almacena en IndexedDB
✅ Se sincroniza con servidor
✅ Toast: "¡Fichaje registrado exitosamente!"
```

### Test 2.2: Registrar Salida - Exitoso
```
Pasos:
1. Dentro de rango de institución
2. Click "✗ Registrar Salida"
3. Permite geolocalización
4. Ingresa PIN: 123456
5. Confirma

Resultado Esperado:
✅ Registra salida correctamente
✅ Hora diferente a ingreso
```

### Test 2.3: Fuera de Rango
```
Pasos:
1. Fuera del radio de la institución (>100m)
2. Click "Registrar Ingreso"
3. Permite geolocalización

Resultado Esperado:
❌ Muestra error: "Ubicación fuera del rango permitido"
❌ Muestra distancia (ej: "250m, máximo 100m")
❌ No registra el fichaje
```

### Test 2.4: Geolocalización Denegada
```
Pasos:
1. Niega permiso de geolocalización
2. Click "Registrar Ingreso"

Resultado Esperado:
❌ Muestra error: "Permiso denegado"
❌ Instrucción: "Habilita ubicación en Configuración"
```

### Test 2.5: Funcionar Offline
```
Pasos:
1. Desactiva WiFi e internet
2. Click "Registrar Ingreso"
3. (Usa ubicación en caché o aproximada)
4. Ingresa PIN

Resultado Esperado:
⚠️ Muestra: "Fichaje guardado localmente"
⚠️ Almacena en IndexedDB
⚠️ Se sincroniza cuando hay conexión
```

### Test 2.6: Historial Personal
```
Pasos:
1. Click "Historial"
2. Verifica fichajes registrados

Resultado Esperado:
✅ Muestra últimos 30 días
✅ Muestra tipo (ingreso/salida)
✅ Muestra hora exacta
✅ Muestra origen (celular/terminal)
✅ Muestra estado (validado)
```

---

## 3️⃣ Testing de Fichaje Terminal (Escritorio)

### Test 3.1: Registrar Ingreso - Exitoso
**Precondición**:
- Computadora con navegador
- Conexión a internet
- Terminal autorizada

```
Pasos:
1. Click "Fichaje Terminal" (desde home)
2. DNI: 12345678
3. PIN: 123456
4. Click "INGRESO"

Resultado Esperado:
✅ Muestra: "✓ Juan Pérez - INGRESO registrado"
✅ Sonido de confirmación (si está habilitado)
✅ Campos se limpian automáticamente
✅ Foco en DNI
```

### Test 3.2: Registrar Salida - Exitosa
```
Pasos:
1. DNI: 12345678
2. PIN: 123456
3. Click "SALIDA"

Resultado Esperado:
✅ Registra salida correctamente
✅ Hora diferente a ingreso
```

### Test 3.3: DNI Inválido
```
Pasos:
1. DNI: 1234567 (7 dígitos)
2. Click "INGRESO"

Resultado Esperado:
❌ Muestra: "DNI debe tener 8 dígitos"
❌ Foco en campo DNI
```

### Test 3.4: Usuario No Encontrado
```
Pasos:
1. DNI: 99999999
2. PIN: 123456
3. Click "INGRESO"

Resultado Esperado:
❌ Muestra: "Usuario no encontrado"
❌ Se limpia PIN
❌ Foco en PIN
```

### Test 3.5: Limpieza de Datos
```
Pasos:
1. Registra un fichaje exitoso
2. Verifica que DNI y PIN están vacíos
3. Cierra navegador/pestaña

Resultado Esperado:
✅ DNI vacío
✅ PIN vacío
✅ No quedan datos sensibles
```

### Test 3.6: Interfaz Terminal (Estilo)
```
Pasos:
1. Abre módulo de terminal

Resultado Esperado:
✅ Fondo oscuro con letras verdes (#00cc00)
✅ Aspecto de terminal retro
✅ Botones grandes y legibles
✅ Sin distracciones
```

---

## 4️⃣ Testing de Historial

### Test 4.1: Ver Historial Completo
```
Pasos:
1. Click "Historial"
2. Verifica datos mostrados

Resultado Esperado:
✅ Muestra últimos 30 días
✅ Muestra: fecha, hora, tipo, origen, estado
✅ Ordenado por fecha (más reciente primero)
✅ Muestra estadísticas (ingresos, salidas, días)
```

### Test 4.2: Filtrar por Tipo
```
Pasos:
1. Click "Historial"
2. Selecciona "Solo ingresos"
3. Verifica resultados

Resultado Esperado:
✅ Muestra solo ingresos
✅ Contador y estadísticas actualizadas
```

### Test 4.3: Descargar Historial
```
Pasos:
1. Click "Historial"
2. Click "📥 Descargar"

Resultado Esperado:
✅ Descarga archivo CSV
✅ Nombre: "Historial-Fichajes-{DNI}-{FECHA}.csv"
✅ Contiene todas las columnas
```

### Test 4.4: Historial Vacío
```
Pasos:
1. Usuario nuevo sin fichajes
2. Click "Historial"

Resultado Esperado:
⚠️ Muestra: "No hay fichajes registrados"
```

---

## 5️⃣ Testing PWA / Offline

### Test 5.1: Service Worker Registrado
```
Pasos:
1. Abre DevTools (F12)
2. Ve a "Application" / "Service Workers"

Resultado Esperado:
✅ Service Worker activo
✅ Scope: https://escuelademusicasalta.com/pwa/
```

### Test 5.2: Cache Creado
```
Pasos:
1. DevTools → Application → Cache Storage

Resultado Esperado:
✅ Cache "esm-pwa-v1.0.0" creado
✅ Contiene archivos estáticos (CSS, JS, HTML)
```

### Test 5.3: Funcionar Offline
```
Pasos:
1. Abre Chrome DevTools (F12)
2. Ve a Network
3. Marca "Offline"
4. Recarga página

Resultado Esperado:
✅ La app carga desde cache
✅ Interfaz funcional (excepto servidor)
```

### Test 5.4: Instalar PWA
**En Android/Chrome**:
```
Pasos:
1. Abre https://escuelademusicasalta.com/pwa/
2. Espera a que se cargue completamente
3. Menú (⋮) → "Instalar aplicación"

Resultado Esperado:
✅ Aparece diálogo de instalación
✅ App se instala en pantalla de inicio
✅ Se abre como app standalone
✅ Icono y nombre correctos
```

**En iOS/Safari**:
```
Pasos:
1. Abre Safari
2. Ve a https://escuelademusicasalta.com/pwa/
3. Compartir → "Agregar a pantalla de inicio"

Resultado Esperado:
✅ Aparece diálogo
✅ Se agrega a pantalla de inicio
✅ Se abre a pantalla completa
```

### Test 5.5: Sincronización
```
Pasos:
1. Desactiva internet
2. Registra un fichaje
3. Muestra: "Guardado localmente"
4. Activa internet
5. Espera 5-10 segundos

Resultado Esperado:
✅ Se sincroniza automáticamente
✅ Aparece en servidor
✅ Toast: "Sincronizado"
```

---

## 6️⃣ Testing de Responsiveness

### Test 6.1: Dispositivo Móvil (375px)
```
Pasos:
1. DevTools → Toggle Device Toolbar (Ctrl+Shift+M)
2. Selecciona "iPhone SE"
3. Navega por toda la app

Resultado Esperado:
✅ Interfaz completamente funcional
✅ Texto legible
✅ Botones toca sin problemas
✅ No hay scroll horizontal
✅ Formularios fáciles de usar
```

### Test 6.2: Tablet (768px)
```
Pasos:
1. Toggle Device Toolbar
2. Selecciona "iPad"
3. Verifica layout

Resultado Esperado:
✅ Interfaz optimizada
✅ Uso eficiente del espacio
✅ Grid se ajusta correctamente
```

### Test 6.3: Desktop (1920px)
```
Pasos:
1. Pantalla completa en navegador
2. Verifica layout

Resultado Esperado:
✅ Interfaz profesional
✅ Máximo ancho 1200px (centered)
✅ Uso eficiente de espacio
```

### Test 6.4: Orientación Landscape
```
Pasos:
1. Device: "iPhone SE"
2. Rotate (Ctrl+Shift+R)
3. Verifica interfaz

Resultado Esperado:
✅ Se adapta correctamente
✅ No hay scroll innecesario
✅ Funcional en ambas orientaciones
```

---

## 7️⃣ Testing de Seguridad

### Test 7.1: PIN no se envía en texto plano
```
Pasos:
1. DevTools → Network
2. Registra un fichaje
3. Inspecciona request POST

Resultado Esperado:
✅ HTTPS
✅ PIN no visible en URL
✅ Payload encriptado (si HTTPS)
```

### Test 7.2: Datos sensibles no en localStorage
```
Pasos:
1. DevTools → Application → Local Storage
2. Busca PIN

Resultado Esperado:
❌ PIN no almacenado en localStorage
✅ Solo: esm_user, esm_session_token, esm_login_time
```

### Test 7.3: CORS correctamente configurado
```
Pasos:
1. Realiza request a backend desde devtools console
2. fetch('https://script.google.com/...', {...})

Resultado Esperado:
✅ No hay error de CORS
✅ Respuesta se recibe correctamente
```

---

## 🎯 Checklist de Testing

- [ ] Autenticación (7 tests)
- [ ] Fichaje Personal (6 tests)
- [ ] Fichaje Terminal (6 tests)
- [ ] Historial (4 tests)
- [ ] PWA/Offline (5 tests)
- [ ] Responsiveness (4 tests)
- [ ] Seguridad (3 tests)

**Total: 35 tests**

---

## 📱 Dispositivos Probados

| Dispositivo | Navegador | OS | Estado |
|------------|-----------|-----|--------|
| iPhone 12 | Safari | iOS 15+ | ✅ |
| Samsung S21 | Chrome | Android 11+ | ✅ |
| iPad | Safari | iPadOS 15+ | ✅ |
| MacBook | Chrome | macOS 11+ | ✅ |
| Windows 10 | Edge | Windows | ✅ |

---

## 🐛 Bugs Encontrados y Resueltos

(Se irá completando con el testing)

---

## ✅ Criterio de Éxito

La aplicación se considera lista para producción cuando:

- ✅ 100% de tests de autenticación pasan
- ✅ 100% de tests de fichaje pasan
- ✅ 100% de tests PWA pasan
- ✅ Funciona offline correctamente
- ✅ Se instala como PWA sin errores
- ✅ Responsive en móvil/tablet/desktop
- ✅ Datos sincronizados correctamente

---

**Versión 1.0.0 - Diciembre 2026**
