/**
 * Módulo Historial - ESM Salta PWA
 * Consultar historial personal de fichajes
 */

class ESMHistorialModule {
  constructor() {
    this.historial = [];
    this.isLoading = false;
    this.filter = 'todos'; // 'todos', 'ingreso', 'salida'
  }

  render(container) {
    container.innerHTML = `
      <div class="historial-container">
        <div class="container">
          <div class="historial-header">
            <h1>📋 Historial de Fichajes</h1>
            <p class="text-secondary">Consulta tus fichajes de los últimos 30 días</p>
          </div>

          <div class="historial-controls card mb-lg">
            <div class="card-body">
              <div class="controls-row">
                <div class="form-group">
                  <label for="filter-tipo">Filtrar por tipo:</label>
                  <select id="filter-tipo">
                    <option value="todos">Todos</option>
                    <option value="ingreso">Solo ingresos</option>
                    <option value="salida">Solo salidas</option>
                  </select>
                </div>
              </div>

              <div class="controls-actions">
                <button id="btn-refresh" class="btn btn-secondary btn-sm">
                  🔄 Actualizar
                </button>
                <button id="btn-descargar" class="btn btn-primary btn-sm">
                  📥 Descargar
                </button>
              </div>
            </div>
          </div>

          <div id="historial-loading" class="text-center" style="display: none;">
            <div class="spinner" style="margin: 2rem auto;"></div>
            <p class="text-secondary">Cargando historial...</p>
          </div>

          <div id="historial-empty" class="card" style="display: none;">
            <div class="card-body text-center">
              <p class="text-secondary">No hay fichajes registrados</p>
            </div>
          </div>

          <div id="historial-list" class="historial-list">
            <!-- Se llena dinámicamente -->
          </div>

          <div id="historial-stats" class="card" style="display: none;">
            <div class="card-header">
              <h4>📊 Estadísticas</h4>
            </div>
            <div class="card-body">
              <div class="stats-row">
                <div class="stat-item">
                  <div class="stat-value" id="stat-ingresos">-</div>
                  <div class="stat-label">Ingresos</div>
                </div>
                <div class="stat-item">
                  <div class="stat-value" id="stat-salidas">-</div>
                  <div class="stat-label">Salidas</div>
                </div>
                <div class="stat-item">
                  <div class="stat-value" id="stat-dias">-</div>
                  <div class="stat-label">Días</div>
                </div>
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
    document.getElementById('btn-refresh').addEventListener('click', () => this.loadHistorial());
    document.getElementById('btn-descargar').addEventListener('click', () => this.downloadHistorial());
    document.getElementById('filter-tipo').addEventListener('change', (e) => {
      this.filter = e.target.value;
      this.renderHistorial();
    });

    // Cargar historial al iniciar
    this.loadHistorial();
  }

  async loadHistorial() {
    if (this.isLoading) return;

    this.isLoading = true;
    document.getElementById('historial-loading').style.display = 'block';
    document.getElementById('historial-list').innerHTML = '';

    try {
      const user = esmAuth.getUser();

      // Intentar obtener del servidor
      const result = await esmApi.getFichajeHistorial(esmAuth.getSessionToken(), 30);

      if (result.code === 'SESSION_EXPIRED') {
        esmAuth.logout();
        await esmStorage.clearSensitiveData();
        window.location.hash = '#/login';
        app.showLoginModule();
        esmUtils.showToast(result.error, 'warning');
        return;
      }

      if (result.success) {
        this.historial = result.data || [];

        // Cachear
        await esmStorage.cacheFichajeHistorial(user.dni, this.historial);
      } else {
        // Intentar obtener del caché
        const cached = await esmStorage.getCachedFichajeHistorial(user.dni);
        this.historial = cached ? cached.data : [];

        if (cached) {
          esmUtils.showToast('Mostrando datos en caché', 'info');
        }
      }

      this.renderHistorial();
    } catch (error) {
      console.error('[Historial] Error:', error);

      // Intentar caché
      const user = esmAuth.getUser();
      const cached = await esmStorage.getCachedFichajeHistorial(user.dni);
      this.historial = cached ? cached.data : [];

      if (this.historial.length > 0) {
        esmUtils.showToast('Mostrando datos en caché', 'warning');
        this.renderHistorial();
      } else {
        esmUtils.showToast('Error al cargar historial', 'error');
        document.getElementById('historial-empty').style.display = 'block';
      }
    } finally {
      this.isLoading = false;
      const loading = document.getElementById('historial-loading');
      if (loading) loading.style.display = 'none';
    }
  }

  renderHistorial() {
    const listDiv = document.getElementById('historial-list');
    const emptyDiv = document.getElementById('historial-empty');
    const statsDiv = document.getElementById('historial-stats');

    // Filtrar
    let filtered = this.historial;
    if (this.filter !== 'todos') {
      filtered = this.historial.filter(item => item.tipo === this.filter);
    }

    if (filtered.length === 0) {
      listDiv.innerHTML = '';
      emptyDiv.style.display = 'block';
      statsDiv.style.display = 'none';
      return;
    }

    emptyDiv.style.display = 'none';

    // Renderizar lista
    listDiv.innerHTML = filtered.map((item, index) => {
      const fecha = esmUtils.formatDate(item.timestamp, 'DD/MM/YYYY');
      const hora = esmUtils.formatDate(item.timestamp, 'HH:mm:ss');
      const color = item.tipo === 'ingreso' ? '#28a745' : '#dc3545';
      const icono = item.tipo === 'ingreso' ? '✓' : '✗';

      return `
        <div class="historial-item card mb-md">
          <div class="card-body">
            <div class="item-header">
              <div class="item-tipo" style="background-color: ${color}; border-radius: 50%; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 1.2rem;">
                ${icono}
              </div>
              <div class="item-info">
                <div class="item-tipo-label">${item.tipo.toUpperCase()}</div>
                <div class="item-fecha">${fecha} - ${hora}</div>
              </div>
              <div class="item-estado">
                ${this.getEstadoBadge(item.estado)}
              </div>
            </div>

            <div class="item-details mt-md" style="padding-top: var(--spacing-md); border-top: 1px solid var(--border-color);">
              <div class="detail-row">
                <span class="detail-label">Origen:</span>
                <span class="detail-value">${item.origen === 'celular' ? '📱 Celular' : '🖥️ Terminal'}</span>
              </div>
              ${item.terminal ? `
                <div class="detail-row">
                  <span class="detail-label">Terminal:</span>
                  <span class="detail-value">${item.terminal}</span>
                </div>
              ` : ''}
              ${item.observaciones ? `
                <div class="detail-row">
                  <span class="detail-label">Observaciones:</span>
                  <span class="detail-value">${item.observaciones}</span>
                </div>
              ` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Mostrar estadísticas
    this.updateStats(filtered);
    statsDiv.style.display = 'block';
  }

  updateStats(data) {
    const ingresos = data.filter(item => item.tipo === 'ingreso').length;
    const salidas = data.filter(item => item.tipo === 'salida').length;
    
    // Contar días únicos
    const dias = new Set(data.map(item => 
      esmUtils.formatDate(item.timestamp, 'DD/MM/YYYY')
    )).size;

    document.getElementById('stat-ingresos').textContent = ingresos;
    document.getElementById('stat-salidas').textContent = salidas;
    document.getElementById('stat-dias').textContent = dias;
  }

  getEstadoBadge(estado) {
    const badges = {
      validado: '<span style="background: #d4edda; color: #155724; padding: 4px 8px; border-radius: 4px; font-size: 0.85rem;">✓ Validado</span>',
      pendiente: '<span style="background: #fff3cd; color: #856404; padding: 4px 8px; border-radius: 4px; font-size: 0.85rem;">⏳ Pendiente</span>',
      rechazado: '<span style="background: #f8d7da; color: #721c24; padding: 4px 8px; border-radius: 4px; font-size: 0.85rem;">✗ Rechazado</span>'
    };

    return badges[estado] || badges.pendiente;
  }

  async downloadHistorial() {
    const user = esmAuth.getUser();

    // Preparar datos para CSV
    const csvData = this.historial.map(item => ({
      'Fecha': esmUtils.formatDate(item.timestamp, 'DD/MM/YYYY'),
      'Hora': esmUtils.formatDate(item.timestamp, 'HH:mm:ss'),
      'Tipo': item.tipo.toUpperCase(),
      'Origen': item.origen === 'celular' ? 'Celular' : 'Terminal',
      'Terminal': item.terminal || '-',
      'Estado': item.estado,
      'Observaciones': item.observaciones || '-'
    }));

    // Generar nombre de archivo
    const fecha = new Date().toISOString().split('T')[0];
    const filename = `Historial-Fichajes-${user.dni}-${fecha}.csv`;

    // Descargar
    esmUtils.downloadCSV(csvData, filename);
    esmUtils.showToast('Archivo descargado', 'success');
  }

  setupStyles() {
    if (document.getElementById('historial-styles')) return;

    const style = document.createElement('style');
    style.id = 'historial-styles';
    style.textContent = `
      .historial-container {
        padding: var(--spacing-lg) 0;
        background: #f8f9fa;
        min-height: 100vh;
      }

      .historial-header {
        text-align: center;
        margin-bottom: var(--spacing-xl);
      }

      .historial-header h1 {
        margin-bottom: var(--spacing-sm);
      }

      .historial-controls .controls-row {
        margin-bottom: var(--spacing-md);
      }

      .historial-controls .form-group {
        margin-bottom: 0;
      }

      .controls-actions {
        display: flex;
        gap: var(--spacing-md);
        justify-content: center;
      }

      .historial-list {
        margin-bottom: var(--spacing-xl);
      }

      .historial-item .item-header {
        display: flex;
        align-items: center;
        gap: var(--spacing-md);
      }

      .item-info {
        flex: 1;
      }

      .item-tipo-label {
        font-weight: 600;
        color: var(--text-primary);
      }

      .item-fecha {
        font-size: 0.9rem;
        color: var(--text-secondary);
      }

      .item-estado {
        text-align: right;
      }

      .item-details .detail-row {
        display: flex;
        justify-content: space-between;
        padding: 4px 0;
      }

      .detail-label {
        font-weight: 600;
        color: var(--text-secondary);
      }

      .detail-value {
        color: var(--text-primary);
      }

      .stats-row {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: var(--spacing-lg);
        text-align: center;
      }

      .stat-item {
        padding: var(--spacing-md);
        background: var(--light-color);
        border-radius: var(--border-radius);
      }

      .stat-value {
        font-size: 2rem;
        font-weight: 700;
        color: var(--primary-color);
        margin-bottom: var(--spacing-sm);
      }

      .stat-label {
        font-size: 0.9rem;
        color: var(--text-secondary);
      }

      @media (max-width: 575px) {
        .controls-actions {
          flex-direction: column;
        }

        .controls-actions .btn {
          width: 100%;
        }

        .stats-row {
          grid-template-columns: 1fr;
        }

        .item-header {
          flex-wrap: wrap;
        }

        .item-estado {
          text-align: left;
          flex-basis: 100%;
          margin-top: var(--spacing-sm);
        }
      }
    `;

    document.head.appendChild(style);
  }
}
