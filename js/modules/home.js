/**
 * Módulo Home - ESM Salta PWA
 * Panel principal después de autenticarse
 */

class ESMHomeModule {
  render(container) {
    const user = esmAuth.getUser();

    container.innerHTML = `
      <div class="home-container">
        <div class="container">
          <div class="home-welcome">
            <h1>Bienvenido, ${user.nombre}</h1>
            <p class="text-secondary">
              Rol: <strong>${this.getRoleLabel(user.rol)}</strong>
            </p>
          </div>

          <div class="home-cards">
            ${this.getHomeCards(user.rol).map(card => `
              <div class="home-card card">
                <div class="card-body text-center">
                  <div class="card-icon">${card.icon}</div>
                  <h3>${card.title}</h3>
                  <p class="text-secondary">${card.description}</p>
                  <a href="#/${card.id}" class="btn btn-primary btn-sm">
                    ${card.action}
                  </a>
                </div>
              </div>
            `).join('')}
          </div>

          <section class="card passkey-card">
            <div class="card-body">
              <h3>Acceso con passkey</h3>
              <p class="text-secondary">
                Usa la autenticación del teléfono (huella, rostro o clave del dispositivo).
                La aplicación no recibe ni guarda tus datos biométricos.
              </p>
              <button id="btn-register-passkey" class="btn btn-primary">
                Configurar este dispositivo
              </button>
              <p id="passkey-status" class="text-secondary mt-md" role="status"></p>
            </div>
          </section>

          <div class="home-info">
            <div class="card">
              <div class="card-header">
                <h4>ℹ️ Información</h4>
              </div>
              <div class="card-body">
                <p>
                  <strong>Institución:</strong><br>
                  Escuela Superior de Música de Salta N.º 6003
                </p>
                <p class="mt-md">
                  <strong>Ubicación:</strong><br>
                  Av. Lucrecia Barquet esq. Benjamín Ávila, Barrio El Huaico
                </p>
                <p class="mt-md">
                  <strong>Versión de la App:</strong><br>
                  1.0.0
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  init() {
    this.setupStyles();
    const passkeyButton = document.getElementById('btn-register-passkey');
    if (passkeyButton) {
      passkeyButton.addEventListener('click', () => this.registerPasskey());
      this.updatePasskeyStatus();
    }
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
      button.disabled = false;
      await this.updatePasskeyStatus();
    } catch (error) {
      status.textContent = error.message;
      esmUtils.showToast(error.message, 'error');
      button.disabled = false;
    }
  }

  getRoleLabel(role) {
    const labels = {
      administrador: '👨‍💼 Administrador',
      docente: '👨‍🏫 Docente',
      personal_administrativo: '📋 Personal Administrativo',
      estudiante: '👨‍🎓 Estudiante'
    };

    return labels[role] || role;
  }

  getHomeCards(role) {
    const cards = [
      {
        id: 'fichaje-personal',
        icon: '📱',
        title: 'Fichaje Personal',
        description: 'Registra tu ingreso y salida desde tu celular',
        action: 'Ir a Fichaje'
      },
      {
        id: 'historial',
        icon: '📋',
        title: 'Historial',
        description: 'Consulta tu historial de fichajes',
        action: 'Ver Historial'
      }
    ];

    if (role === 'docente') {
      cards.push({
        id: 'fichaje-terminal',
        icon: '🖥️',
        title: 'Terminal',
        description: 'Acceso a computadora institucional',
        action: 'Ir a Terminal'
      });
    }

    if (role === 'administrador') {
      cards.push(
        {
          id: 'fichaje-terminal',
          icon: '🖥️',
          title: 'Terminal Admin',
          description: 'Gestionar terminales y permisos',
          action: 'Ir a Terminal'
        },
        {
          id: 'usuarios',
          icon: '👥',
          title: 'Usuarios',
          description: 'Gestionar usuarios y roles',
          action: 'Gestionar'
        },
        {
          id: 'reportes',
          icon: '📊',
          title: 'Reportes',
          description: 'Ver reportes y análisis',
          action: 'Ver Reportes'
        }
      );
    }

    return cards;
  }

  setupStyles() {
    if (document.getElementById('home-styles')) return;

    const style = document.createElement('style');
    style.id = 'home-styles';
    style.textContent = `
      .home-container {
        padding: var(--spacing-lg) 0;
        background: linear-gradient(135deg, #f8f9fa 0%, #ffffff 100%);
        min-height: 100vh;
      }

      .home-welcome {
        text-align: center;
        margin-bottom: var(--spacing-xl);
        padding: var(--spacing-xl);
        background: linear-gradient(135deg, #7f0017 0%, #c71c35 100%);
        border-radius: var(--border-radius-lg);
        color: white;
      }

      .home-welcome h1 {
        margin-bottom: var(--spacing-sm);
        color: white;
      }

      .home-cards {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
        gap: var(--spacing-lg);
        margin-bottom: var(--spacing-xl);
      }

      .home-card {
        cursor: pointer;
        transition: transform var(--transition-normal), box-shadow var(--transition-normal);
      }

      .home-card:hover {
        transform: translateY(-5px);
        box-shadow: var(--shadow-lg);
      }

      .card-icon {
        font-size: 3rem;
        margin-bottom: var(--spacing-md);
      }

      .home-card h3 {
        margin-bottom: var(--spacing-sm);
      }

      .home-info {
        margin-top: var(--spacing-xl);
      }

      .passkey-card {
        margin-bottom: var(--spacing-xl);
      }

      .home-info .card-body p {
        margin-bottom: 0;
        font-size: 0.95rem;
      }

      @media (max-width: 575px) {
        .home-cards {
          grid-template-columns: 1fr;
        }

        .home-welcome {
          padding: var(--spacing-lg);
        }
      }
    `;

    document.head.appendChild(style);
  }
}
