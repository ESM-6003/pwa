class ESMChangePinModule {
  constructor() {
    this.isLoading = false;
  }

  render(container) {
    const mustChange = esmAuth.getUser().pinChangeRequired;
    container.innerHTML = `
      <div class="container section">
        <div class="card">
          <div class="card-header">
            <h1>${mustChange ? 'Configura tu PIN personal' : 'Cambiar PIN'}</h1>
          </div>
          <div class="card-body">
            <p class="text-secondary">
              ${mustChange
                ? 'Este es tu primer acceso. Cambia el PIN inicial para continuar.'
                : 'El PIN debe tener seis dígitos numéricos.'}
            </p>
            <form id="change-pin-form" class="mt-lg">
              ${mustChange ? '' : `
                <div class="form-group">
                  <label for="current-pin">PIN actual</label>
                  <input id="current-pin" type="password" maxlength="6" inputmode="numeric"
                         autocomplete="current-password" required>
                </div>
              `}
              <div class="form-group">
                <label for="new-pin">Nuevo PIN</label>
                <input id="new-pin" type="password" maxlength="6" inputmode="numeric"
                       autocomplete="new-password" required>
              </div>
              <div class="form-group">
                <label for="confirm-new-pin">Confirmar nuevo PIN</label>
                <input id="confirm-new-pin" type="password" maxlength="6" inputmode="numeric"
                       autocomplete="new-password" required>
              </div>
              <p id="change-pin-message" class="mt-md" role="status" aria-live="polite"></p>
              <button id="change-pin-submit" type="submit" class="btn btn-primary btn-lg">
                Guardar PIN
              </button>
            </form>
          </div>
        </div>
      </div>
    `;
  }

  init() {
    document.getElementById('change-pin-form').addEventListener('submit', event => {
      this.changePin(event);
    });
  }

  async changePin(event) {
    event.preventDefault();
    if (this.isLoading) return;

    const message = document.getElementById('change-pin-message');
    const submit = document.getElementById('change-pin-submit');
    const currentPinField = document.getElementById('current-pin');
    const currentPin = currentPinField ? currentPinField.value : '';
    const newPin = document.getElementById('new-pin').value;
    const confirmPin = document.getElementById('confirm-new-pin').value;
    const pinValidation = esmUtils.validatePIN(newPin);

    if (!pinValidation.valid) {
      message.textContent = pinValidation.error;
      message.className = 'text-danger mt-md';
      return;
    }
    if (newPin !== confirmPin) {
      message.textContent = 'Los PIN nuevos no coinciden.';
      message.className = 'text-danger mt-md';
      return;
    }

    this.isLoading = true;
    submit.disabled = true;
    message.textContent = 'Guardando PIN...';
    message.className = 'text-secondary mt-md';
    try {
      const result = await esmAuth.changePin(currentPin, newPin);
      if (!result.success) {
        message.textContent = result.error;
        message.className = 'text-danger mt-md';
        return;
      }

      esmUtils.showToast(result.message, 'success');
      window.location.hash = '#/home';
      app.showHomeModule();
    } catch (error) {
      console.error('[PIN] Error al actualizar el PIN:', error);
      message.textContent = 'No se pudo actualizar el PIN. Verifica la conexión e inténtalo nuevamente.';
      message.className = 'text-danger mt-md';
    } finally {
      this.isLoading = false;
      submit.disabled = false;
    }
  }
}
