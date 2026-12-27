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
            <span class="home-eyebrow">ESCUELA SUPERIOR DE MÚSICA · SALTA</span>
            <h1>Bienvenido, ${user.nombre}</h1>
            <p class="text-secondary">
              Tu espacio de gestión · <strong>${this.getRoleLabel(user.rol)}</strong>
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

        </div>
      </div>
    `;
  }

  init() {
    this.setupStyles();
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
        title: 'Fichaje en terminal',
        description: 'Marca con DNI y PIN en una computadora compartida autorizada',
        action: 'Ir a Terminal'
      });
    }

    if (role === 'administrador') {
      cards.push(
        {
          id: 'fichaje-terminal',
          icon: '🖥️',
          title: 'Fichaje en terminal',
          description: 'Marca con DNI y PIN en una computadora compartida autorizada',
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
