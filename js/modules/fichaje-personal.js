/**
 * Módulo Fichaje Personal - ESM Salta PWA
 * Registrar ingreso y salida desde celular con geolocalización
 */

class ESMFichajePersonalModule {
  constructor() {
    this.isLoading = false;
    this.locationData = null;
  }

  render(container) {
    container.innerHTML = `
      <div class="fichaje-container">
        <div class="container">
          <div class="fichaje-header">
            <h1>📱 Fichaje Personal</h1>
            <p class="text-secondary">Registra tu ingreso y salida desde tu dispositivo</p>
          </div>

          <div id="location-status" class="card mb-lg" style="display: none;">
            <div class="card-body">
              <div id="location-content"></div>
            </div>
          </div>

          <div id="fichaje-form" class="fichaje-form card">
            <div class="card-body">
              <div class="fichaje-actions">
                <button id="btn-ingreso" class="btn btn-success btn-lg btn-block mb-md">
                  ✓ Registrar Ingreso
                </button>
                <button id="btn-salida" class="btn btn-danger btn-lg btn-block">
                  ✗ Registrar Salida
                </button>
              </div>

              <div class="fichaje-info mt-lg">
                <div class="alert alert-info">
                  <strong>ℹ️ Información:</strong>
                  <ul style="margin-left: 20px; margin-top: 8px;">
                    <li>Asegúrate de estar dentro del radio de la institución</li>
                    <li>La ubicación será validada automáticamente</li>
                    <li>Confirma la operación con passkey o PIN</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          <div id="fichaje-result" style="display: none;">
            <div class="card">
              <div class="card-header" id="result-header"></div>
              <div class="card-body">
                <div id="result-content"></div>
              </div>
              <div class="card-footer">
                <button id="btn-nuevo-fichaje" class="btn btn-primary btn-block">
                  Realizar otro fichaje
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  init() {
    this.setupStyles();

    // Event listeners
    document.getElementById('btn-ingreso').addEventListener('click', () => {
      this.startFichaje('ingreso');
    });

    document.getElementById('btn-salida').addEventListener('click', () => {
      this.startFichaje('salida');
    });

    document.getElementById('btn-nuevo-fichaje')?.addEventListener('click', () => {
      this.reset();
    });

    // Verificar estado de localización
    this.checkLocationPermission();
  }

  async checkLocationPermission() {
    const permission = await esmGeolocation.getPermissionStatus();
    const statusDiv = document.getElementById('location-status');
    const statusContent = document.getElementById('location-content');

    if (permission === 'denied') {
      statusDiv.className = 'card mb-lg alert alert-danger';
      statusContent.innerHTML = `
        <strong>⚠️ Geolocalización deshabilitada</strong>
        <p>Necesitas habilitar la geolocalización para usar fichaje personal.</p>
        <p><small>Ve a Configuración → Privacidad → Ubicación y habilita el acceso.</small></p>
      `;
      statusDiv.style.display = 'block';
    } else if (permission === 'prompt') {
      statusDiv.className = 'card mb-lg alert alert-warning';
      statusContent.innerHTML = `
        <strong>ℹ️ Permiso de ubicación</strong>
        <p>Se solicitará acceso a tu ubicación cuando registres un fichaje.</p>
      `;
      statusDiv.style.display = 'block';
    } else {
      statusDiv.style.display = 'none';
    }
  }

  async startFichaje(tipo) {
    if (this.isLoading) return;

    this.isLoading = true;
    app.showLoading(true);

    try {
      // Solicitar ubicación
      const locationResult = await esmGeolocation.requestLocation();

      if (!locationResult.success) {
        esmUtils.showToast(locationResult.error, 'error');
        this.isLoading = false;
        app.showLoading(false);
        return;
      }

      this.locationData = locationResult;

      // Mostrar confirmación de PIN
      await this.showPinConfirmation(tipo, locationResult);
    } catch (error) {
      console.error('[Fichaje Personal] Error:', error);
      esmUtils.showToast('Error al obtener ubicación', 'error');
    } finally {
      this.isLoading = false;
      app.showLoading(false);
    }
  }

  async showPinConfirmation(tipo, locationData) {
    const user = esmAuth.getUser();
    const confirmed = confirm(
      `📍 Ubicación: ${locationData.accuracy}m de precisión\n\n` +
      `¿Registrar ${tipo} para ${user.nombre}?`
    );

    if (!confirmed) {
      esmUtils.showToast('Operación cancelada', 'warning');
      return;
    }

    let hasPasskey = false;
    try {
      hasPasskey = await esmPasskeys.hasCredential();
    } catch (error) {
      const usePin = confirm(
        `No se pudo comprobar el acceso con passkey (${error.message}). ` +
        '¿Quieres continuar con tu PIN?'
      );
      if (usePin) await this.showPinPrompt(tipo, locationData);
      return;
    }

    if (hasPasskey) {
      const usePasskey = confirm(
        'Confirma el fichaje con la autenticación de tu teléfono. ' +
        'Pulsa Cancelar para usar tu PIN en su lugar.'
      );
      if (usePasskey) {
        await this.submitFichajeWithPasskey(tipo, locationData);
        return;
      }
    }

    await this.showPinPrompt(tipo, locationData);
  }

  async submitFichajeWithPasskey(tipo, locationData) {
    this.isLoading = true;
    app.showLoading(true);

    try {
      const result = await esmPasskeys.authenticateAttendance({
        tipo,
        lat: locationData.latitude,
        lng: locationData.longitude,
        accuracy: locationData.accuracy
      });

      if (result.success) {
        this.showSuccessResult(result, tipo);
      } else {
        this.showErrorResult(result);
      }
    } catch (error) {
      console.error('[Fichaje Personal] Error con passkey:', error);
      app.showLoading(false);
      const usePin = confirm(
        `No se pudo completar la autenticación con passkey (${error.message}). ` +
        '¿Quieres continuar con tu PIN?'
      );
      if (usePin) {
        await this.showPinPrompt(tipo, locationData);
      } else {
        this.showErrorResult({ error: 'Fichaje cancelado; no se registró ninguna marcación.' });
      }
    } finally {
      this.isLoading = false;
      app.showLoading(false);
    }
  }

  async showPinPrompt(tipo, locationData) {
    const user = esmAuth.getUser();
    const pinPrompt = prompt(`Ingresa tu PIN (6 dígitos) para confirmar el ${tipo}:`);

    if (pinPrompt === null) {
      esmUtils.showToast('Operación cancelada', 'warning');
      return;
    }

    const pinValidation = esmUtils.validatePIN(pinPrompt);
    if (!pinValidation.valid) {
      esmUtils.showToast(pinValidation.error, 'error');
      return;
    }

    await this.submitFichaje(tipo, user.dni, pinPrompt, locationData);
  }

  async submitFichaje(tipo, dni, pin, locationData) {
    app.showLoading(true);

    try {
      const result = await esmApi.registrarFichaje(
        dni,
        pin,
        tipo,
        'celular',
        locationData.latitude,
        locationData.longitude,
        locationData.accuracy
      );

      if (result.success) {
        // Guardar en IndexedDB también
        await esmStorage.savePendingFichaje({
          tipo: tipo,
          origen: 'celular',
          timestamp: locationData.timestamp,
          lat: locationData.latitude,
          lng: locationData.longitude,
          accuracy: locationData.accuracy
        });

        // Mostrar resultado exitoso
        this.showSuccessResult(result, tipo);
      } else {
        this.showErrorResult(result);
      }
    } catch (error) {
      console.error('[Fichaje Personal] Error en submit:', error);

      // Intentar guardar localmente
      await esmStorage.savePendingFichaje({
        tipo: tipo,
        origen: 'celular',
        timestamp: locationData.timestamp,
        lat: locationData.latitude,
        lng: locationData.longitude,
        accuracy: locationData.accuracy,
        offline: true
      });

      this.showOfflineResult(tipo);
    } finally {
      app.showLoading(false);
    }
  }

  showSuccessResult(result, tipo) {
    const form = document.getElementById('fichaje-form');
    const resultDiv = document.getElementById('fichaje-result');
    const resultHeader = document.getElementById('result-header');
    const resultContent = document.getElementById('result-content');

    form.style.display = 'none';
    resultDiv.style.display = 'block';

    resultHeader.className = 'bg-success';
    resultHeader.innerHTML = `✓ ${tipo.charAt(0).toUpperCase() + tipo.slice(1)} registrado`;

    resultContent.innerHTML = `
      <div class="text-center">
        <div style="font-size: 3rem; margin-bottom: 1rem;">✓</div>
        <p><strong>${result.usuario}</strong></p>
        <p class="text-secondary">${result.message}</p>
        <p class="mt-lg">
          <small>Hora: ${esmUtils.formatDate(result.timestamp, 'HH:mm:ss')}</small>
        </p>
      </div>
    `;

    esmUtils.showToast('¡Fichaje registrado exitosamente!', 'success');
  }

  showErrorResult(result) {
    const form = document.getElementById('fichaje-form');
    const resultDiv = document.getElementById('fichaje-result');
    const resultHeader = document.getElementById('result-header');
    const resultContent = document.getElementById('result-content');

    form.style.display = 'none';
    resultDiv.style.display = 'block';

    resultHeader.className = 'bg-danger';
    resultHeader.innerHTML = '✗ Error en el fichaje';

    resultContent.innerHTML = `
      <div class="alert alert-danger">
        <strong>Error:</strong><br>
        ${result.error || 'Error desconocido'}
      </div>
      ${result.details ? `
        <div class="mt-md">
          <small><strong>Detalles:</strong><br>
          ${JSON.stringify(result.details, null, 2)}</small>
        </div>
      ` : ''}
    `;

    esmUtils.showToast(result.error, 'error');
  }

  showOfflineResult(tipo) {
    const form = document.getElementById('fichaje-form');
    const resultDiv = document.getElementById('fichaje-result');
    const resultHeader = document.getElementById('result-header');
    const resultContent = document.getElementById('result-content');

    form.style.display = 'none';
    resultDiv.style.display = 'block';

    resultHeader.className = 'bg-warning';
    resultHeader.innerHTML = '⚠️ Fichaje guardado localmente';

    resultContent.innerHTML = `
      <div class="alert alert-warning">
        <strong>📡 Sin conexión a internet</strong><br>
        Tu ${tipo} ha sido guardado. Se sincronizará automáticamente cuando conectes.
      </div>
    `;

    esmUtils.showToast('Guardado localmente. Se sincronizará cuando haya conexión.', 'warning');
  }

  reset() {
    const form = document.getElementById('fichaje-form');
    const resultDiv = document.getElementById('fichaje-result');

    form.style.display = 'block';
    resultDiv.style.display = 'none';

    this.isLoading = false;
    this.locationData = null;
  }

  setupStyles() {
    if (document.getElementById('fichaje-personal-styles')) return;

    const style = document.createElement('style');
    style.id = 'fichaje-personal-styles';
    style.textContent = `
      .fichaje-container {
        padding: var(--spacing-lg) 0;
        min-height: 100vh;
        background: #f8f9fa;
      }

      .fichaje-header {
        text-align: center;
        margin-bottom: var(--spacing-xl);
        padding: var(--spacing-lg) 0;
      }

      .fichaje-header h1 {
        margin-bottom: var(--spacing-sm);
      }

      .fichaje-form {
        max-width: 500px;
        margin: 0 auto;
      }

      .fichaje-actions {
        display: flex;
        flex-direction: column;
        gap: var(--spacing-md);
      }

      .fichaje-info ul {
        list-style: none;
        padding: 0;
      }

      .fichaje-info li {
        padding: 4px 0;
      }

      .fichaje-info li::before {
        content: '• ';
        margin-right: 8px;
      }

      #fichaje-result {
        max-width: 500px;
        margin: 0 auto;
      }

      @media (max-width: 575px) {
        .fichaje-container {
          padding: var(--spacing-md) 0;
        }

        .fichaje-actions {
          flex-direction: column;
        }
      }
    `;

    document.head.appendChild(style);
  }
}
