# 🚀 Guía de Inicio Rápido - ESM Salta PWA

> ⏱️ Tiempo estimado: **5-10 minutos** para revisar, 1-2 horas para configuración completa

---

## 🎯 ¿Qué es esto?

Una **aplicación web moderna** (PWA) para el fichaje de docentes, estudiantes y gestión académica de la Escuela Superior de Música de Salta.

**Se instala como app en tu teléfono/tablet** (sin necesidad de Google Play o App Store) y funciona incluso sin internet.

---

## ✅ Lo que ya está hecho

- ✅ Interfaz completa y funcional
- ✅ Autenticación segura (DNI + PIN)
- ✅ Fichaje con GPS (móvil) y teclado (escritorio)
- ✅ Almacenamiento offline automático
- ✅ Historial con exportación a Excel
- ✅ Código limpio y documentado

---

## 🔧 ¿Qué falta configurar? (Solo 3 pasos)

### Paso 1️⃣: Google Sheet (5 min)

1. Ve a [Google Drive](https://drive.google.com)
2. Click **"Nuevo"** → **"Hoja de cálculo"** → Nómbrala "ESM Salta Fichajes"
3. Abre la hoja que acabas de crear y mira su URL, que tendrá este formato: `https://docs.google.com/spreadsheets/d/ID_DE_TU_HOJA/edit`
4. Copia únicamente `ID_DE_TU_HOJA`: lo que aparece después de `/d/` y antes de `/edit`. No copies `/edit` ni los parámetros que puedan venir después (`?gid=...`, etc.).
5. Guarda la hoja y vuelve en 5 minutos

---

### Paso 2️⃣: Google Apps Script (10 min)

1. Ve a [script.google.com](https://script.google.com)
2. Click **"Nuevo Proyecto"**
3. Elimina el código que hay por defecto
4. Abre el archivo **`pwa/backend/Code.gs`** de este proyecto
5. Copia TODO el código
6. Pega en el editor de Google Apps Script
7. En `Code.gs`, reemplaza el valor de `SPREADSHEET_ID`:
   ```javascript
   const SPREADSHEET_ID = 'ID_DE_TU_HOJA';
   ```
   Pega dentro de las comillas únicamente el ID propio que copiaste en el Paso 1️⃣.

8. Click **"Guardar"**
9. Click **"Ejecutar"** (arriba a la derecha)
   - Se abrirá un pop-up pidiendo permisos
   - Click **"Autorizar"**
   - Espera a que termine
10. Click **"Desplegar"** (flecha desplegable al lado del play)
    - Selecciona **"Nueva implementación"**
    - Tipo: **"Aplicación web"**
    - Ejecutar como: **Tu correo**
    - Acceso: **"Cualquiera"**
    - Click **"Desplegar"**
11. **Copia la URL** que aparece (comienza con `https://script.google.com/macros/d/`)
    - Ejemplos válidos: `https://script.google.com/macros/s/{DEPLOYMENT_ID}/exec`

---

### Paso 3️⃣: Configurar URLs en la app (2 min)

1. Abre el archivo **`pwa/js/api.js`** con un editor de texto
2. Busca esta línea (alrededor de la línea 16-17):
   ```javascript
   return localStorage.getItem('esm_backend_url') || 
          'https://script.google.com/macros/d/{SCRIPT_ID}/useless';
   ```
3. Reemplaza esa línea con tu URL del Paso 2️⃣
   - Por ejemplo:
   ```javascript
   return localStorage.getItem('esm_backend_url') || 
          'https://script.google.com/macros/s/AKfycbyle-C6Sevj5V1sZfKuYVo2R6iqFEI0GP2TwbLNxafNB2kIj23yNca6dCCyjGTuNmWe/exec';
   ```
4. **Guarda** el archivo

---

## 🧪 Prueba de Funcionamiento (3 min)

1. Abre esta URL en tu navegador:
   ```
   https://escuelademusicasalta.com/pwa/
   ```
   (O si es local: `http://localhost:8000/pwa/`)

2. Verás la pantalla de login
3. Ingresa:
   - **DNI**: `12345678`
   - **PIN**: `123456`
4. Click **"Iniciar Sesión"**

✅ **Si entra**: Todo está funcionando
❌ **Si muestra error**: Revisa que URLs estén bien pegadas

---

## 📱 Instalar en tu Teléfono

Publica `pwa/` bajo HTTPS y abre la URL institucional en el teléfono. En Android usa Chrome → menú → **Instalar aplicación**; en iPhone usa Safari → **Compartir** → **Agregar a pantalla de inicio**. Para configurar passkeys, sigue la [guía del verificador WebAuthn](backend/passkeys/README.md); hasta completar ese despliegue, continúa usando el PIN.

### En Android (Chrome):
1. Abre la app en Chrome
2. Espera que se cargue
3. Click menú (⋮)
4. **"Instalar app"** o **"Agregar a pantalla de inicio"**
5. ¡Listo! Aparecerá en tu pantalla de inicio

### En iPhone (Safari):
1. Abre la app en Safari
2. Click compartir (flecha)
3. **"Agregar a pantalla de inicio"**
4. ¡Listo!

---

## 🎓 ¿Cómo usan docentes y estudiantes?

### Docentes - Fichaje:
1. Abren la app
2. DNI + PIN
3. Click "Fichaje Personal"
4. Click "Registrar Ingreso"
5. Permite ubicación
6. Listo!

### Administrador - Ver históricos:
1. Login como admin
2. Click "Historial"
3. Verá todos los fichajes
4. Puede descargar como Excel

---

## 🔐 Crear Usuarios

1. Inicia sesión con una cuenta administradora.
2. Abre **Gestión de Usuarios** desde el menú.
3. Completa los datos y asigna un PIN inicial numérico de seis dígitos.
4. Comparte ese PIN de forma segura. Al entrar por primera vez, el usuario debe cambiarlo.
5. Ya dentro, puede configurar una passkey desde el menú **Habilitar datos biométricos** → **Configurar este dispositivo**. En ese dispositivo, para próximos accesos bastará con el DNI y la autenticación del teléfono; el PIN sigue como alternativa.

---

## 🐛 Si algo no funciona...

### "Pantalla en blanco"
- Recarga la página (F5)
- Limpia caché (Ctrl+Shift+Supr)

### "Error de autenticación"
- Verifica que la URL del Google Apps Script esté bien en `app.js`
- Verifica que el usuario exista en Google Sheets

### "No se guarda el fichaje"
- Verifica que tengas conexión a internet
- Revisa que Google Sheets tenga permisos
- Consulta la consola (F12 → Console)

### Más ayuda
- Revisa `TESTING.md` para paso a paso
- Revisa `INSTALACION.md` para detalles técnicos

---

## 📚 Documentación Disponible

| Archivo | Para quién | Qué contiene |
|---------|-----------|-------------|
| **README.md** | 👥 Usuarios | Qué es la app, características |
| **INSTALACION.md** | 🔧 Administrador | Instalación completa y troubleshooting |
| **TESTING.md** | ✅ QA/Testers | 35 casos de prueba |
| **ENTREGA.md** | 📋 Proyecto | Resumen técnico, roadmap, seguridad |

---

## 🎉 ¡Listo!

Ya tienes una **app moderna y profesional** para tu institución.

**Próximos pasos**:
- Crear usuarios
- Configurar coordenadas GPS de la institución
- Entrenar a docentes en su uso
- Monitorear fichajes

---

## 💡 Tips Importantes

✅ **Haz respaldos** de Google Sheets cada semana  
✅ **Prueba en móvil** antes de usar en producción  
✅ **Documenta cambios** en las hojas de Google  
✅ **Revisa logs** regularmente en la pestaña "auditoria"  

---

**¿Preguntas?** Consulta la documentación o contacta al equipo de desarrollo.

**Versión**: 1.0.0 | **Estado**: Listo para producción | **Última actualización**: 2026
