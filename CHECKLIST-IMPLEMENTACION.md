# ✅ Checklist de Implementación - ESM Salta PWA

## 📋 Fases de Implementación

---

## FASE 1️⃣: PREPARACIÓN (1-2 horas)

### Pre-Requisitos
- [ ] Acceso a Google Drive (crear Google Sheet)
- [ ] Acceso a Google Apps Script
- [ ] Acceso a GitHub Pages/repositorio
- [ ] Navegador moderno (Chrome, Firefox, Safari o Edge)

### Lectura de Documentación
- [ ] Leer `pwa/INICIO-RAPIDO.md` (5 min)
- [ ] Leer `pwa/README.md` (10 min)
- [ ] Revisar `pwa/INSTALACION.md` (15 min)
- [ ] Revisar estructura de archivos

---

## FASE 2️⃣: CONFIGURACIÓN BACKEND (1-2 horas)

### Google Sheet Setup
- [ ] Crear nueva hoja de cálculo en Google Drive
- [ ] Nombrar: "ESM Salta Fichajes"
- [ ] Copiar ID de la URL (Paso 1️⃣ en INICIO-RAPIDO.md)
- [ ] Guardar en un lugar seguro

### Google Apps Script Deployment
- [ ] Ir a [script.google.com](https://script.google.com)
- [ ] Crear nuevo proyecto
- [ ] Copiar código completo de `pwa/backend/Code.gs`
- [ ] Pegar en el editor
- [ ] **Línea 2**: Reemplazar `SPREADSHEET_ID` con tu ID
- [ ] Guardar proyecto
- [ ] Ejecutar → Autorizar permisos
- [ ] Desplegar → Nueva implementación
- [ ] Copiar URL de despliegue (guardar)

---

## FASE 3️⃣: CONFIGURACIÓN FRONTEND (30 min)

### Actualizar URLs
- [ ] Abrir `pwa/js/app.js`
- [ ] Buscar `GOOGLE_APPS_SCRIPT_URL` (línea ~15)
- [ ] Reemplazar con URL de Google Apps Script
- [ ] Guardar archivo

### Verificar Coordenadas (Opcional)
- [ ] Si necesitas cambiar coordenadas GPS de institución:
  - Abrir `pwa/backend/Code.gs`
  - Buscar `INSTITUCION_COORDS`
  - Actualizar lat/lng para Salta: `-24.7866, -65.4034`
  - Actualizar `RADIO_FICHAJE` si es necesario

---

## FASE 4️⃣: CREACIÓN DE USUARIOS (30 min)

### Acceder a Google Sheet
- [ ] Abrir tu Google Sheet
- [ ] Ir a pestaña "usuarios"
- [ ] Si está vacía, agregar encabezados:
  - DNI | PIN | Nombre | Apellido | Rol | Estado

### Crear Usuario de Prueba
- [ ] Agregar fila:
  - `12345678` | `123456` | `Juan` | `Pérez` | `docente` | `activo`

### Crear Usuarios Reales
- [ ] Para cada docente/admin que usará la app:
  - `{DNI}` | `{PIN 6 dígitos}` | `{Nombre}` | `{Apellido}` | `{docente|admin}` | `activo`

**Nota**: PIN debe ser de 6 dígitos. Ejemplo: 111111

---

## FASE 5️⃣: TESTING INICIAL (1 hora)

### Verificar Conexión Backend
- [ ] Abrir DevTools (F12)
- [ ] Ir a Console
- [ ] Ejecutar:
  ```javascript
  fetch('https://script.google.com/macros/d/YOUR_DEPLOYMENT_ID/usercoderun', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({action: 'testConnection'})
  }).then(r => r.json()).then(d => console.log(d))
  ```
- [ ] Si muestra status "ok", ✅ conexión correcta

### Test de Login
- [ ] Abrir `https://escuelademusicasalta.com/pwa/` (o `localhost:8000/pwa/`)
- [ ] Ingresar: DNI `12345678`, PIN `123456`
- [ ] Click "Iniciar Sesión"
- [ ] ✅ Si entra al Dashboard, todo funciona

### Test de Fichaje Personal
- [ ] En Dashboard, click "Fichaje Personal"
- [ ] Click "✓ Registrar Ingreso"
- [ ] Permitir geolocalización (si aparece diálogo)
- [ ] Ingresar PIN: `123456`
- [ ] Confirmar
- [ ] ✅ Debe mostrar confirmación

### Test de Fichaje Terminal
- [ ] En Dashboard, click "Fichaje Terminal"
- [ ] DNI: `12345678`
- [ ] PIN: `123456`
- [ ] Click "INGRESO"
- [ ] ✅ Debe mostrar confirmación verde

### Test de Historial
- [ ] En Dashboard, click "Historial"
- [ ] ✅ Debe mostrar el fichaje registrado
- [ ] Verificar: DNI, tipo, hora

---

## FASE 6️⃣: TESTING COMPLETO (2-3 horas)

### Ejecutar Plan de Testing
- [ ] Abrir `pwa/TESTING.md`
- [ ] Seguir todos los 35 casos de prueba
- [ ] Marcar con ✅ los que pasan
- [ ] Documentar cualquier error ❌

### Testing de Autenticación
- [ ] Test 1.1: Login exitoso ✅
- [ ] Test 1.2: DNI inválido ✅
- [ ] Test 1.3: PIN inválido ✅
- [ ] Test 1.4: Credenciales incorrectas ✅
- [ ] Test 1.5: Bloqueo por intentos ✅
- [ ] Test 1.6: Logout ✅
- [ ] Test 1.7: Sesión expirada (opcional) ✅

### Testing de Fichaje Personal
- [ ] Test 2.1: Registrar ingreso ✅
- [ ] Test 2.2: Registrar salida ✅
- [ ] Test 2.3: Fuera de rango ✅
- [ ] Test 2.4: Geolocalización denegada ✅
- [ ] Test 2.5: Funcionar offline ✅
- [ ] Test 2.6: Historial personal ✅

### Testing de Fichaje Terminal
- [ ] Test 3.1: Registrar ingreso ✅
- [ ] Test 3.2: Registrar salida ✅
- [ ] Test 3.3: DNI inválido ✅
- [ ] Test 3.4: Usuario no encontrado ✅
- [ ] Test 3.5: Limpieza de datos ✅
- [ ] Test 3.6: Interfaz terminal ✅

### Testing de Historial
- [ ] Test 4.1: Ver historial completo ✅
- [ ] Test 4.2: Filtrar por tipo ✅
- [ ] Test 4.3: Descargar historial ✅
- [ ] Test 4.4: Historial vacío ✅

### Testing de PWA
- [ ] Test 5.1: Service Worker registrado ✅
- [ ] Test 5.2: Cache creado ✅
- [ ] Test 5.3: Funcionar offline ✅
- [ ] Test 5.4: Instalar PWA ✅
- [ ] Test 5.5: Sincronización ✅

### Testing de Responsiveness
- [ ] Test 6.1: Móvil (375px) ✅
- [ ] Test 6.2: Tablet (768px) ✅
- [ ] Test 6.3: Desktop (1920px) ✅
- [ ] Test 6.4: Orientación landscape ✅

### Testing de Seguridad
- [ ] Test 7.1: PIN no en texto plano ✅
- [ ] Test 7.2: Datos sensibles no en localStorage ✅
- [ ] Test 7.3: CORS correctamente configurado ✅

---

## FASE 7️⃣: DESPLIEGUE (30 min)

### Desplegar en GitHub Pages
- [ ] Copiar carpeta `pwa/` al repositorio
- [ ] Verificar estructura:
  ```
  www-escuelademusicasalta/
  └── pwa/
      ├── index.html
      ├── js/
      ├── css/
      ├── backend/
      ├── manifest.json
      └── service-worker.js
  ```
- [ ] Hacer push/commit
- [ ] Verificar en GitHub Pages: `https://escuelademusicasalta.com/pwa/`

### Verificar Despliegue
- [ ] Abrir URL en navegador
- [ ] ✅ Debe funcionar sin errores
- [ ] Verificar Service Worker:
  - DevTools (F12) → Application → Service Workers
  - Debe mostrar como "active"

---

## FASE 8️⃣: ENTRENAMIENTO Y DOCUMENTACIÓN (1-2 horas)

### Documentar Setup
- [ ] Guardar URL de Google Apps Script
- [ ] Guardar URL de Google Sheet
- [ ] Guardar lista de usuarios y PINs (en lugar seguro)
- [ ] Documentar cualquier cambio realizado

### Crear Material de Entrenamiento
- [ ] Preparar screenshots de login
- [ ] Preparar screenshots de fichaje
- [ ] Crear guía rápida para docentes (1 página A4)
- [ ] Crear guía para administrador (imprimir INSTALACION.md)

### Entrenar Usuarios
- [ ] Capacitar docentes:
  - Cómo descargar/instalar la app
  - Cómo hacer login
  - Cómo hacer fichaje
  - Qué hacer si olvida PIN

### Crear Usuario Admin
- [ ] Agregar usuario administrador en Google Sheets
- [ ] Rol: `admin`
- [ ] Entregar credenciales de forma segura

---

## FASE 9️⃣: MANTENIMIENTO PRE-PRODUCCIÓN (1 hora)

### Seguridad
- [ ] [ ] Cambiar usuario de prueba (12345678) del sistema
- [ ] [ ] Configurar PIN admin fuerte
- [ ] [ ] Revisar permisos en Google Apps Script
- [ ] [ ] Configurar respaldos automáticos de Google Sheets

### Monitoreo
- [ ] [ ] Configurar notificaciones de errores
- [ ] [ ] Revisar logs de auditoría regularmente
- [ ] [ ] Monitorear intentos fallidos

### Documentación Final
- [ ] [ ] Actualizar datos de contacto para soporte
- [ ] [ ] Crear guía de troubleshooting
- [ ] [ ] Guardar todos los documentos en un lugar centralizado

---

## FASE 🔟: LANZAMIENTO PRODUCCIÓN (1 hora)

### Pre-Lanzamiento
- [ ] ✅ Testing completo sin errores críticos
- [ ] ✅ Todos los usuarios creados
- [ ] ✅ Documentación lista
- [ ] ✅ Personal capacitado
- [ ] ✅ Backups configurados

### Lanzamiento
- [ ] Comunicar a docentes que app está lista
- [ ] Compartir URL e instrucciones
- [ ] Responder primeras dudas
- [ ] Monitorear primeras horas

### Post-Lanzamiento
- [ ] Revisar logs diariamente primera semana
- [ ] Ajustar cualquier problema surgido
- [ ] Recopilar feedback de usuarios
- [ ] Documentar lecciones aprendidas

---

## 📊 MATRIZ DE DECISIONES

### Si el testing falla en...

| Área | Error | Solución |
|------|-------|----------|
| **Backend** | "No se conecta" | Verificar GOOGLE_APPS_SCRIPT_URL en app.js |
| **Backend** | "Usuario no encontrado" | Verificar que usuario exista en Google Sheets |
| **GPS** | "No funciona" | Verificar HTTPS, permisos del navegador |
| **Offline** | "Service Worker error" | Limpiar caché (Ctrl+Shift+Supr) |
| **Responsive** | "Se ve mal en móvil" | Revisar DevTools device toolbar |

---

## ⏱️ TIMELINE RECOMENDADO

| Fase | Tiempo | Día 1 | Día 2 | Día 3 |
|------|--------|-------|-------|-------|
| 1️⃣ Preparación | 1-2 h | ✓ | | |
| 2️⃣ Config Backend | 1-2 h | ✓ | | |
| 3️⃣ Config Frontend | 30 min | ✓ | | |
| 4️⃣ Usuarios | 30 min | ✓ | | |
| 5️⃣ Testing Inicial | 1 h | ✓ | | |
| 6️⃣ Testing Completo | 2-3 h | | ✓✓ | |
| 7️⃣ Despliegue | 30 min | | | ✓ |
| 8️⃣ Entrenamiento | 1-2 h | | | ✓ |
| 9️⃣ Pre-Producción | 1 h | | | ✓ |
| 🔟 Lanzamiento | 1 h | | | ✓ |

**Total**: 10-14 horas | **Recomendado**: 3 días con dedicación

---

## 🎯 CRITERIO DE ÉXITO

La implementación se considera **EXITOSA** cuando:

- ✅ 100% de los 35 tests pasan
- ✅ Todos los usuarios pueden hacer login
- ✅ Fichaje registra correctamente
- ✅ Historial muestra datos correctos
- ✅ Funciona offline y sincroniza
- ✅ Se instala como app en móvil
- ✅ No hay errores en DevTools console
- ✅ Los usuarios están capacitados
- ✅ Hay backups del Google Sheet

---

## 🆘 SOPORTE Y ESCALAMIENTO

### Si hay problemas:
1. Consultar `pwa/TESTING.md` para paso a paso
2. Revisar DevTools Console (F12)
3. Revisar logs en Google Sheets ("auditoria")
4. Leer sección "Troubleshooting" en `INSTALACION.md`

### Si necesitas escalar:
- Google Sheets tiene límite de ~2 millones de filas
- Google Apps Script: 30 ejecuciones simultáneas
- Para >500 usuarios diarios: considerar Firestore v2.0

---

**Checklist Versión**: 1.0.0  
**Última actualización**: Diciembre 2026  
**Referencia**: ESM Salta PWA

