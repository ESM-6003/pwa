class ESMDatosBiometricosModule {
  render(container) {
    container.innerHTML = `
      <div class="container section">
        <section class="card biometric-settings">
          <div class="card-header">
            <h1>Habilitar datos biométricos</h1>
          </div>
          <div class="card-body">
            <p class="text-secondary">
              Configura este dispositivo para ingresar y fichar con huella, rostro o la clave
              de desbloqueo del dispositivo. La aplicación no recibe ni guarda tus datos biométricos.
            </p>
            <button id="btn-register-passkey" class="btn btn-primary" disabled>
              Configurar este dispositivo
            </button>
            <p id="passkey-status" class="text-secondary mt-md" role="status" aria-live="polite">
              Comprobando disponibilidad...
            </p>
          </div>
        </section>
      </div>
    `;
  }

  init() {
    document.getElementById('btn-register-passkey').addEventListener('click', () => this.registerPasskey());
    this.updatePasskeyStatus();
  }

  async updatePasskeyStatus() {
    const status = document.getElementById('passkey-status');
    const button = document.getElementById('btn-register-passkey');
    if (!status || !button) return;

    if (!esmPasskeys.isSupported()) {
      status.textContent = esmPasskeys.unavailableReason();
      button.disabled = true;
      return;
    }

    if (!esmAuth.getPasskeySessionToken()) {
      status.textContent =
        'El servidor aún no habilitó passkeys para esta cuenta. El acceso con PIN sigue disponible; consulta a administración para activar passkeys.';
      button.disabled = true;
      return;
    }

    if (esmAuth.getPasskeyAuthMethod() !== 'pin') {
      status.textContent =
        'Para agregar una passkey, cierra sesión y vuelve a iniciar con DNI y PIN.';
      button.disabled = true;
      return;
    }

    try {
      const registered = await esmPasskeys.hasCredential();
      status.textContent = registered
        ? 'Tu cuenta ya tiene una passkey registrada. Puedes agregar otro dispositivo.'
        : 'Configura una passkey para iniciar sesión y fichar con este dispositivo.';
      button.textContent = registered ? 'Agregar otro dispositivo' : 'Configurar este dispositivo';
      button.disabled = false;
    } catch (error) {
      status.textContent = error.message;
      button.disabled = true;
    }
  }

  async registerPasskey() {
    const button = document.getElementById('btn-register-passkey');
    const status = document.getElementById('passkey-status');
    if (!button || !status) return;

    button.disabled = true;
    status.textContent = 'Sigue las indicaciones del teléfono para configurar la passkey.';
    try {
      const result = await esmPasskeys.register();
      esmUtils.showToast(result.message, 'success');
      await this.updatePasskeyStatus();
    } catch (error) {
      status.textContent = error.message;
      esmUtils.showToast(error.message, 'error');
      button.disabled = false;
    }
  }
}
