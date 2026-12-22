# Cómo actualizar el despliegue de Google Apps Script

## Antes de empezar

- Guarda `Code.gs` después de hacer cambios.
- Usa una implementación de tipo **Aplicación web**.
- Asegúrate de que el acceso esté configurado como **Cualquier persona**.
- Cambios locales no se aplican al servidor hasta crear una nueva versión.

## Si no tienes un despliegue

1. Abre el proyecto en https://script.google.com.
2. Haz clic en **Desplegar** y luego en **Nueva implementación**.
3. En **Tipo**, selecciona **Aplicación web**.
4. En **Ejecutar como**, selecciona tu cuenta.
5. En **Quién tiene acceso**, selecciona **Cualquier persona**.
6. Haz clic en **Desplegar** y autoriza los permisos solicitados.
7. Copia la URL `/exec` que se muestra al finalizar.
8. Configura esa URL en `pwa/js/api.js`, dentro de `getBackendUrl()`.

## Si ya tienes un despliegue

1. Abre el proyecto en https://script.google.com.
2. Haz clic en **Desplegar** en la esquina superior derecha.
3. Selecciona **Administrar implementaciones**.
4. Busca la fila cuyo tipo sea **Aplicación web**.
5. Haz clic en el icono de lápiz o **Editar**.
6. Cambia **Versión** a **Nueva versión**.
7. Haz clic en **Desplegar**.
8. Confirma el mensaje y conserva la URL `/exec` existente.

## Comprobación

1. Guarda `Code.gs` con **Ctrl+S**.
2. Actualiza una implementación existente siguiendo los pasos anteriores.
3. Espera a que Google muestre **Implementación actualizada**.
4. Abre la PWA y fuerza la recarga con **Ctrl+Shift+R**.
5. Comprueba nuevamente el inicio de sesión.

La pantalla **Gestionar implementaciones** muestra la versión activa y permite actualizarla sin crear otra URL.
