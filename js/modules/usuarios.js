class ESMUsuariosModule {
  render(container) {
    container.innerHTML = `
      <div class="container section">
        <h1>Alta de usuario</h1>
        <p class="text-secondary">El usuario deberá reemplazar el PIN inicial en su primer acceso.</p>

        <form id="create-user-form" class="card mt-lg">
          <div class="card-body">
            <div class="form-group">
              <label for="new-user-dni">DNI</label>
              <input id="new-user-dni" type="text" maxlength="8" inputmode="numeric"
                     autocomplete="off" required>
            </div>
            <div class="form-group">
              <label for="new-user-nombre">Nombre</label>
              <input id="new-user-nombre" type="text" maxlength="100" required>
            </div>
            <div class="form-group">
              <label for="new-user-apellido">Apellido</label>
              <input id="new-user-apellido" type="text" maxlength="100" required>
            </div>
            <div class="form-group">
              <label for="new-user-email">Correo electrónico (opcional)</label>
              <input id="new-user-email" type="email" maxlength="254" autocomplete="email">
            </div>
            <div class="form-group">
              <label for="new-user-role">Rol</label>
              <select id="new-user-role" required>
                <option value="docente">Docente</option>
                <option value="personal_administrativo">Personal administrativo</option>
                <option value="estudiante">Estudiante</option>
                <option value="administrador">Administrador</option>
              </select>
            </div>
            <div class="form-group">
              <label for="new-user-pin">PIN inicial (6 dígitos)</label>
              <input id="new-user-pin" type="password" maxlength="6" inputmode="numeric"
                     autocomplete="new-password" required>
            </div>
            <div class="form-group">
              <label for="new-user-pin-confirm">Confirmar PIN inicial</label>
              <input id="new-user-pin-confirm" type="password" maxlength="6" inputmode="numeric"
                     autocomplete="new-password" required>
            </div>
            <p id="create-user-message" class="mt-md" role="status" aria-live="polite"></p>
            <button id="create-user-submit" type="submit" class="btn btn-primary btn-lg">
              Crear usuario
            </button>
          </div>
        </form>
      </div>
    `;
  }

  init() {
    document.getElementById('create-user-form').addEventListener('submit', event => {
      this.createUser(event);
    });
  }

  async createUser(event) {
    event.preventDefault();
    const message = document.getElementById('create-user-message');
    const submit = document.getElementById('create-user-submit');
    const dni = document.getElementById('new-user-dni').value.trim();
    const pin = document.getElementById('new-user-pin').value;
    const pinConfirm = document.getElementById('new-user-pin-confirm').value;
    const dniValidation = esmUtils.validateDNI(dni);
    const pinValidation = esmUtils.validatePIN(pin);

    if (!dniValidation.valid) {
      message.textContent = dniValidation.error;
      message.className = 'text-danger mt-md';
      return;
    }
    if (!pinValidation.valid) {
      message.textContent = pinValidation.error;
      message.className = 'text-danger mt-md';
      return;
    }
    if (pin !== pinConfirm) {
      message.textContent = 'Los PIN iniciales no coinciden.';
      message.className = 'text-danger mt-md';
      return;
    }

    submit.disabled = true;
    message.textContent = 'Creando usuario...';
    message.className = 'text-secondary mt-md';
    try {
      const result = await esmApi.createUser(esmAuth.getSessionToken(), {
        dni,
        nombre: document.getElementById('new-user-nombre').value.trim(),
        apellido: document.getElementById('new-user-apellido').value.trim(),
        email: document.getElementById('new-user-email').value.trim(),
        rol: document.getElementById('new-user-role').value,
        initialPin: pin
      });
      message.textContent = result.success
        ? 'Usuario creado. Comparte el PIN inicial de forma segura; deberá cambiarlo al ingresar.'
        : result.error;
      message.className = `${result.success ? 'text-success' : 'text-danger'} mt-md`;
      if (result.success) event.target.reset();
    } catch (error) {
      console.error('[Usuarios] Error al crear usuario:', error);
      message.textContent = 'No se pudo crear el usuario. Verifica la conexión e inténtalo nuevamente.';
      message.className = 'text-danger mt-md';
    } finally {
      submit.disabled = false;
    }
  }
}
