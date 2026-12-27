/**
 * Módulo Fichaje Terminal - ESM Salta PWA
 * Registrar ingreso y salida desde terminal institucional
 */

class ESMFichajeTerminalModule {
  constructor() {
    this.isLoading = false;
    this.terminalId = this.getTerminalId();
  }

  render(container) {
    container.innerHTML = `
      <div class="terminal-container">
        <div class="terminal-wrapper">
          <div class="terminal-header">
            <h1>🖥️ Terminal de Fichaje</h1>
            <p id="terminal-id" class="text-secondary"></p>
          </div>

          <div id="terminal-form" class="terminal-form">
            <div class="form-group">
              <label for="terminal-dni">DNI</label>
              <input 
                type="text" 
                id="terminal-dni" 
                class="terminal-input" 
                placeholder="DNI (8 dígitos)"
                maxlength="8"
                inputmode="numeric"
                autocomplete="off"
              >
            </div>

            <div class="form-group">
              <label for="terminal-pin">PIN</label>
              <input 
                type="password" 
                id="terminal-pin" 
                class="terminal-input" 
                placeholder="PIN (6 dígitos)"
                maxlength="6"
                inputmode="numeric"
                autocomplete="off"
              >
            </div>

            <div class="terminal-buttons">
              <button id="btn-terminal-ingreso" class="btn btn-success btn-lg">
                ✓ INGRESO
              </button>
              <button id="btn-terminal-salida" class="btn btn-danger btn-lg">
                ✗ SALIDA
              </button>
            </div>

            <div id="terminal-message" class="mt-lg" style="display: none;"></div>
          </div>

          <div id="terminal-info" class="terminal-info">
            <p class="text-secondary text-center">
              <small>
                Para fichar, esta computadora debe estar autorizada.<br>
                El DNI y el PIN se limpian después de una marcación exitosa.
              </small>
            </p>
          </div>
        </div>
      </div>
    `;
  }

  init() {
    this.setupStyles();

    // Mostrar ID de terminal
    const terminalIdEl = document.getElementById('terminal-id');
    terminalIdEl.textContent = `Terminal ID: ${this.terminalId}`;

    // Event listeners
    document.getElementById('btn-terminal-ingreso').addEventListener('click', () => {
      this.handleTerminalFichaje('ingreso');
    });

    document.getElementById('btn-terminal-salida').addEventListener('click', () => {
      this.handleTerminalFichaje('salida');
    });

    // Enfocar DNI automáticamente
    document.getElementById('terminal-dni').focus();

    // Limpiar datos después de desmontar (logout, cambio de módulo)
    this.setupAutoCleanup();
  }

  async handleTerminalFichaje(tipo) {
    if (this.isLoading) return;

    const dniInput = document.getElementById('terminal-dni');
    const pinInput = document.getElementById('terminal-pin');

    // Validar inputs
    const dniValidation = esmUtils.validateDNI(dniInput.value);
    if (!dniValidation.valid) {
      this.showMessage(dniValidation.error, 'error');
      dniInput.focus();
      return;
    }

    const pinValidation = esmUtils.validatePIN(pinInput.value);
    if (!pinValidation.valid) {
      this.showMessage(pinValidation.error, 'error');
      pinInput.focus();
      return;
    }

    this.isLoading = true;
    this.disableInputs(true);

    try {
      app.showLoading(true);

      const result = await esmApi.registrarFichaje(
        dniInput.value,
        pinInput.value,
        tipo,
        'terminal',
        null,
        null,
        null,
        this.terminalId,
        esmAuth.getSessionToken()
      );

      if (result.success) {
        this.showSuccessMessage(result, tipo);
        this.clearInputs();
      } else {
        this.showMessage(result.error, 'error');
        
        // Limpiar PIN después de error
        pinInput.value = '';
        pinInput.focus();
      }
    } catch (error) {
      console.error('[Terminal] Error:', error);
      this.showMessage('Error de conexión', 'error');
    } finally {
      this.isLoading = false;
      this.disableInputs(false);
      app.showLoading(false);
    }
  }

  showMessage(message, type = 'info') {
    const messageDiv = document.getElementById('terminal-message');
    messageDiv.className = `alert alert-${type}`;
    messageDiv.textContent = message;
    messageDiv.style.display = 'block';

    // Auto-limpiar después de 5 segundos
    setTimeout(() => {
      messageDiv.style.display = 'none';
    }, 5000);
  }

  showSuccessMessage(result, tipo) {
    const message = `✓ ${result.usuario} - ${tipo.toUpperCase()} registrado`;
    this.showMessage(message, 'success');

    // Mostrar audio de confirmación si está disponible
    this.playSuccessSound();
  }

  playSuccessSound() {
    // Usar Web Audio API para generar sonido simple
    try {
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.frequency.value = 800;
      oscillator.type = 'sine';

      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);

      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.5);
    } catch (e) {
      console.warn('[Terminal] Audio no disponible');
    }
  }

  clearInputs() {
    document.getElementById('terminal-dni').value = '';
    document.getElementById('terminal-pin').value = '';
    document.getElementById('terminal-dni').focus();
  }

  disableInputs(disabled) {
    document.getElementById('terminal-dni').disabled = disabled;
    document.getElementById('terminal-pin').disabled = disabled;
    document.getElementById('btn-terminal-ingreso').disabled = disabled;
    document.getElementById('btn-terminal-salida').disabled = disabled;
  }

  getTerminalId() {
    // Intentar obtener del localStorage o generar ID único
    let terminalId = localStorage.getItem('esm_terminal_id');

    if (!terminalId) {
      terminalId = `TERM-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      localStorage.setItem('esm_terminal_id', terminalId);
    }

    return terminalId;
  }

  setupAutoCleanup() {
    // Limpiar datos cada vez que se desactiva el módulo
    window.addEventListener('beforeunload', () => {
      this.clearInputs();
      this.disableInputs(false);
    });

    // Limpiar si se sale del módulo
    const originalUnmount = this.unmount;
    this.unmount = function() {
      this.clearInputs();
      this.disableInputs(false);
      if (originalUnmount) originalUnmount.call(this);
    };
  }

  setupStyles() {
    if (document.getElementById('terminal-styles')) return;

    const style = document.createElement('style');
    style.id = 'terminal-styles';
    style.textContent = `
      .terminal-container {
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        background: linear-gradient(135deg, #2d2d2d 0%, #1a1a1a 100%);
        padding: var(--spacing-lg);
      }

      .terminal-wrapper {
        background: #1a1a1a;
        border: 3px solid #00cc00;
        border-radius: var(--border-radius-lg);
        padding: var(--spacing-xl);
        max-width: 500px;
        width: 100%;
        box-shadow: 0 0 20px rgba(0, 204, 0, 0.3), inset 0 0 20px rgba(0, 0, 0, 0.5);
        font-family: 'Courier New', monospace;
      }

      .terminal-header {
        text-align: center;
        margin-bottom: var(--spacing-xl);
        padding-bottom: var(--spacing-lg);
        border-bottom: 2px solid #00cc00;
      }

      .terminal-header h1 {
        color: #00cc00;
        margin-bottom: var(--spacing-sm);
        font-size: 1.5rem;
      }

      .terminal-header p {
        color: #888;
      }

      .terminal-form {
        margin-bottom: var(--spacing-xl);
      }

      .terminal-form .form-group {
        margin-bottom: var(--spacing-lg);
      }

      .terminal-form label {
        color: #00cc00;
        font-weight: 600;
        margin-bottom: var(--spacing-sm);
      }

      .terminal-input {
        background: #0a0a0a;
        border: 2px solid #00cc00;
        color: #00cc00;
        padding: 12px;
        font-size: 1.1rem;
        font-family: 'Courier New', monospace;
        text-transform: uppercase;
        letter-spacing: 2px;
      }

      .terminal-input::placeholder {
        color: #004400;
      }

      .terminal-input:focus {
        outline: none;
        border-color: #00ff00;
        box-shadow: 0 0 10px rgba(0, 255, 0, 0.5), inset 0 0 10px rgba(0, 255, 0, 0.1);
      }

      .terminal-buttons {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: var(--spacing-md);
        margin-bottom: var(--spacing-lg);
      }

      .terminal-buttons .btn {
        min-height: auto;
        padding: 12px;
        font-size: 0.9rem;
        font-weight: 700;
      }

      .terminal-buttons .btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .terminal-info {
        text-align: center;
        margin-top: var(--spacing-lg);
        padding-top: var(--spacing-lg);
        border-top: 1px solid #333;
      }

      .terminal-info p {
        color: #888;
        font-size: 0.85rem;
      }

      #terminal-message {
        padding: var(--spacing-md);
        border-radius: var(--border-radius);
        font-weight: 600;
      }

      #terminal-message.alert {
        border-left: none;
        border-left: 3px solid;
      }

      @media (max-width: 575px) {
        .terminal-container {
          padding: var(--spacing-md);
        }

        .terminal-wrapper {
          border-width: 2px;
          padding: var(--spacing-lg);
        }

        .terminal-buttons {
          grid-template-columns: 1fr;
        }
      }
    `;

    document.head.appendChild(style);
  }
}
