# Crear la primera cuenta administradora

Usa este procedimiento solo cuando todavía no exista una cuenta con permisos de administrador. Después, las cuentas nuevas se crean desde **Gestión de Usuarios** en la PWA.

## Requisitos

- Acceso de edición al proyecto correcto de Google Apps Script y a su hoja de cálculo.
- El `Code.gs` actualizado y la propiedad de script `ESM_PIN_HMAC_SECRET` configurada.
- Un PIN temporal de seis dígitos, que se compartirá con la persona administradora por un canal seguro.

No ejecutes `addTestUser()` para este fin: esa función crea una cuenta de prueba con rol docente.

## Procedimiento

1. En Apps Script, guarda el `Code.gs` actualizado y ejecuta `initializeSpreadsheet` una vez. Autoriza el acceso si Google lo solicita. La hoja `usuarios` debe tener las columnas A a K.
2. En la pestaña `usuarios`, agrega una fila con estos valores:

   | Columna | Valor |
   | --- | --- |
   | A — ID | UUID único |
   | B — DNI | DNI de ocho dígitos |
   | C — Nombre | Nombre de la persona |
   | D — Apellido | Apellido de la persona |
   | E — Email | Opcional |
   | F — Rol | `administrador` |
   | G — Estado | `activo` |
   | H — PIN Hash | PIN temporal de seis dígitos, inicialmente en texto |
   | I — PIN Salt | Dejar vacío |
   | J — Debe cambiar PIN | `TRUE` |
   | K — Versión de sesión | Dejar vacío |

   Antes de ingresar el DNI y el PIN, configura las celdas B y H como **Texto sin formato** para conservar posibles ceros iniciales. En PowerShell puedes generar un UUID para la columna A con:

   ```powershell
   [guid]::NewGuid().ToString()
   ```

3. Comunica el DNI y el PIN temporal a la persona por un canal seguro. No guardes ni compartas el PIN en el repositorio.
4. En Apps Script, ejecuta `migratePlaintextPins`. La función convierte los PIN sin salt a hash y completa la columna I. Comprueba que H ya no contenga el PIN original y que I tenga un valor.
5. Si la migración informa un PIN vacío o inválido en otra fila, detente y revisa esa fila antes de continuar. No dejes PIN en texto plano en la hoja.
6. Publica una nueva versión de la implementación web de Apps Script, conservando la URL existente. Publica también la PWA actualizada; para usar passkeys, despliega el Worker actualizado.
7. La persona inicia sesión con el DNI y PIN temporal. La PWA le exige cambiarlo antes de continuar. Después podrá configurar una passkey en su dispositivo.

## Consideraciones

- El PIN temporal no se puede recuperar de la hoja después de migrarlo: allí queda solo el hash.
- Las columnas J y K permiten exigir el cambio inicial y revocar sesiones cuando se actualiza el PIN.
- El rol `administrador` habilita la gestión de usuarios. Las cuentas antiguas con rol `admin` también se reconocen.
- La huella o el rostro no se almacenan en la PWA; la autenticación biométrica la realiza el dispositivo.
