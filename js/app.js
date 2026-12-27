/**
 * Aplicación Principal - ESM Salta PWA
 * Orquestación de módulos y navegación
 */

class ESMApp {
  constructor() {
    this.currentModule = null;
    this.modules = {};
    this.isInitialized = false;
  }

  /**
   * Inicializar aplicación
   */
  async init() {
    console.log('[App] Inicializando ESM PWA...');

    try {
      // Registrar módulos
      this.registerModules();

      // Verificar autenticación
      if (!esmAuth.isAuthenticated()) {
        this.showLoginModule();
      } else if (esmAuth.isSessionExpired()) {
        esmAuth.logout();
        this.showLoginModule();
      } else {
        this.showHomeModule();
      }

      // Configurar event listeners
      this.setupEventListeners();

      // Configurar indicador de conexión
      this.setupConnectionListener();

      // Solicitar permisos
      this.requestPermissions();

      this.isInitialized = true;
      console.log('[App] Inicialización completada');
    } catch (error) {
      console.error('[App] Error en inicialización:', error);
      esmUtils.showToast('Error al inicializar la aplicación', 'error');
    }
  }

  /**
   * Registrar módulos disponibles
   */
  registerModules() {
    this.modules = {
      login: ESMLoginModule,
      home: ESMHomeModule,
      'fichaje-personal': ESMFichajePersonalModule,
      'fichaje-terminal': ESMFichajeTerminalModule,
      historial: ESMHistorialModule,
      usuarios: ESMUsuariosModule,
      'cambiar-pin': ESMChangePinModule,
      'datos-biometricos': ESMDatosBiometricosModule
    };

    console.log('[App] Módulos registrados:', Object.keys(this.modules));
  }

  /**
   * Mostrar módulo de login
   */
  showLoginModule() {
    this.showModule('login', ESMLoginModule);
  }

  /**
   * Mostrar módulo home
   */
  showHomeModule() {
    if (esmAuth.isAuthenticated()) {
      const user = esmAuth.getUser();
      const moduleName = user.pinChangeRequired ? 'cambiar-pin' : 'home';
      const moduleClass = this.modules[moduleName];
      if (window.location.hash !== `#/${moduleName}`) {
        window.location.hash = `#/${moduleName}`;
      }
      this.showModule(moduleName, moduleClass);
    } else {
      this.showLoginModule();
    }
  }

  /**
   * Mostrar módulo por nombre
   */
  showModule(name, ModuleClass) {
    console.log('[App] Mostrando módulo:', name);

    const appMain = document.getElementById('app-main');
    appMain.innerHTML = '';

    // Crear instancia del módulo
    const module = new ModuleClass();
    this.currentModule = module;

    // Renderizar módulo
    module.render(appMain);

    // Inicializar módulo
    if (module.init) {
      module.init();
    }

    // Actualizar UI
    this.updateHeaderUI();
    this.updateNavigationUI();

    // Scroll al inicio
    window.scrollTo(0, 0);
  }

  /**
   * Configurar event listeners
   */
  setupEventListeners() {
    // Botones del menú
    const btnMenu = document.getElementById('btn-menu');
    if (btnMenu) {
      btnMenu.addEventListener('click', () => this.toggleDrawer());
    }

    const btnCloseDrawer = document.getElementById('btn-close-drawer');
    if (btnCloseDrawer) {
      btnCloseDrawer.addEventListener('click', () => this.closeDrawer());
    }

    const drawerOverlay = document.getElementById('drawer-overlay');
    if (drawerOverlay) {
      drawerOverlay.addEventListener('click', () => this.closeDrawer());
    }

    // Botón de logout
    const btnLogout = document.getElementById('btn-logout');
    if (btnLogout) {
      btnLogout.addEventListener('click', () => this.logout());
    }

    // Manejar cambios en hash (navegación)
    window.addEventListener('hashchange', () => this.handleNavigation());
  }

  /**
   * Configurar indicador de conexión
   */
  setupConnectionListener() {
    const updateConnectionStatus = () => {
      const offline = document.getElementById('offline-indicator');
      if (navigator.onLine) {
        offline.style.display = 'none';
        console.log('[App] Conexión restaurada');
      } else {
        offline.style.display = 'block';
        console.log('[App] Sin conexión a internet');
      }
    };

    window.addEventListener('online', updateConnectionStatus);
    window.addEventListener('offline', updateConnectionStatus);

    // Verificar estado inicial
    updateConnectionStatus();
  }

  /**
   * Solicitar permisos necesarios
   */
  async requestPermissions() {
    // Solicitar permiso de geolocalización (solo cuando sea necesario)
    const permission = await esmGeolocation.getPermissionStatus();
    console.log('[App] Estado de geolocalización:', permission);

    // Solicitar permiso de notificaciones
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().then(permission => {
        console.log('[App] Estado de notificaciones:', permission);
      });
    }
  }

  /**
   * Actualizar UI del encabezado
   */
  updateHeaderUI() {
    const appHeader = document.getElementById('app-header');
    const userMenu = document.getElementById('user-menu');
    const userName = document.getElementById('user-name');

    if (esmAuth.isAuthenticated()) {
      appHeader.style.display = 'block';
      userMenu.style.display = 'block';

      const user = esmAuth.getUser();
      userName.textContent = `${user.nombre} ${user.apellido}`;
    } else {
      appHeader.style.display = 'none';
      userMenu.style.display = 'none';
    }
  }

  /**
   * Actualizar UI de navegación
   */
  updateNavigationUI() {
    const user = esmAuth.getUser();
    if (!user) return;

    const drawerMenu = document.getElementById('drawer-menu');
    drawerMenu.innerHTML = '';

    const menuItems = this.getMenuItems(user.rol);

    for (const item of menuItems) {
      const li = document.createElement('li');
      li.className = 'drawer-menu-item';
      
      const link = document.createElement('a');
      link.href = `#/${item.id}`;
      link.textContent = item.label;
      link.addEventListener('click', () => this.closeDrawer());
      
      li.appendChild(link);
      drawerMenu.appendChild(li);
    }

    // Mostrar botón de menú si está autenticado
    const btnMenu = document.getElementById('btn-menu');
    if (btnMenu) {
      btnMenu.style.display = esmAuth.isAuthenticated() ? 'block' : 'none';
    }
  }

  /**
   * Obtener items de menú según rol
   */
  getMenuItems(role) {
    const user = esmAuth.getUser();
    if (user && user.pinChangeRequired) {
      return [{ id: 'cambiar-pin', label: '🔐 Cambiar PIN' }];
    }

    const baseItems = [
      { id: 'home', label: '🏠 Inicio' },
      { id: 'fichaje-personal', label: '📱 Fichaje Personal' },
      { id: 'historial', label: '📋 Historial' },
      { id: 'cambiar-pin', label: '🔐 Cambiar PIN' },
      { id: 'datos-biometricos', label: '👆 Habilitar datos biométricos' }
    ];

    const adminItems = [
      { id: 'terminales', label: '🖥️ Gestión de Terminales' },
      { id: 'usuarios', label: '👥 Gestión de Usuarios' },
      { id: 'reportes', label: '📊 Reportes' }
    ];

    if (role === 'administrador') {
      return [...baseItems, { id: 'fichaje-terminal', label: '🖥️ Fichaje en terminal' }, ...adminItems];
    }

    return baseItems;
  }

  /**
   * Manejar navegación por hash
   */
  handleNavigation() {
    const hash = window.location.hash.slice(2);
    
    if (!hash) {
      this.showHomeModule();
      return;
    }

    const moduleName = hash.split('/')[0];

    if (!esmAuth.isAuthenticated() && moduleName !== 'login') {
      this.showLoginModule();
      return;
    }

    const user = esmAuth.getUser();
    if (user && user.pinChangeRequired && moduleName !== 'cambiar-pin') {
      this.showHomeModule();
      return;
    }

    if (moduleName === 'usuarios' && (!user || user.rol !== 'administrador')) {
      window.location.hash = '#/home';
      this.showHomeModule();
      esmUtils.showToast('Solo un administrador puede dar de alta usuarios.', 'error');
      return;
    }

    if (moduleName === 'fichaje-terminal' && (!user || user.rol !== 'administrador')) {
      window.location.hash = '#/home';
      this.showHomeModule();
      esmUtils.showToast('Solo un administrador puede acceder a la terminal de fichaje.', 'error');
      return;
    }

    if (this.modules[moduleName]) {
      this.showModule(moduleName, this.modules[moduleName]);
    } else {
      console.warn('[App] Módulo no encontrado:', moduleName);
      this.showHomeModule();
    }
  }

  /**
   * Alternar drawer
   */
  toggleDrawer() {
    const drawer = document.getElementById('app-drawer');
    const overlay = document.getElementById('drawer-overlay');

    if (drawer.style.display === 'none' || !drawer.style.display) {
      drawer.style.display = 'block';
      overlay.style.display = 'block';
    } else {
      this.closeDrawer();
    }
  }

  /**
   * Cerrar drawer
   */
  closeDrawer() {
    const drawer = document.getElementById('app-drawer');
    const overlay = document.getElementById('drawer-overlay');

    drawer.style.display = 'none';
    overlay.style.display = 'none';
  }

  /**
   * Mostrar indicador de carga
   */
  showLoading(visible = true) {
    const indicator = document.getElementById('loading-indicator');
    indicator.style.display = visible ? 'flex' : 'none';
  }

  /**
   * Logout
   */
  logout() {
    if (confirm('¿Estás seguro de que deseas cerrar sesión?')) {
      esmAuth.logout();
      esmStorage.clearSensitiveData();
      this.closeDrawer();
      window.location.hash = '#/login';
      this.showLoginModule();
    }
  }
}

/**
 * Módulo de Login
 */
class ESMLoginModule {
  constructor() {
    this.dni = '';
    this.pin = '';
    this.isLoading = false;
  }

  render(container) {
    container.innerHTML = `
      <div class="login-container">
        <div class="login-card">
          <div class="login-header">
            <img src="img/logo-escuela.png" alt="Logo de la Escuela Superior de Música" class="login-logo">
            <span class="login-eyebrow">ESCUELA N.º 6003 · SALTA</span>
            <h1>Escuela Superior de Música</h1>
            <p>Tu espacio de gestión</p>
          </div>

          <form id="login-form" class="login-form">
            <div class="form-group">
              <label for="dni">DNI</label>
              <input 
                type="text" 
                id="dni" 
                class="login-input" 
                placeholder="Ej: 12345678" 
                maxlength="8"
                inputmode="numeric"
                autocomplete="username"
                required
              >
              <small id="dni-error" class="form-error"></small>
            </div>

            <div class="form-group">
              <label for="pin">PIN</label>
              <input 
                type="password" 
                id="pin" 
                class="login-input" 
                placeholder="••••••" 
                maxlength="6"
                inputmode="numeric"
                autocomplete="current-password"
                required
              >
              <small id="pin-error" class="form-error"></small>
            </div>

            <label class="remember-dni">
              <input type="checkbox" id="remember-dni">
              <span>Recordar mi DNI en este dispositivo<small>No actives esta opción en dispositivos compartidos.</small></span>
            </label>

            <button type="submit" class="btn btn-primary btn-lg btn-block" id="btn-login">
              Iniciar Sesión
            </button>
            ${esmPasskeys.isSupported() ? `
              <button type="button" class="btn btn-secondary btn-lg btn-block mt-md" id="btn-passkey-login">
                Ingresar con huella, rostro o clave del dispositivo
              </button>
              <p class="text-secondary mt-md">
                Para usar esta opción, primero inicia sesión con PIN y configura una passkey.
              </p>
            ` : `
              <p class="text-secondary mt-md" role="status">${esmPasskeys.unavailableReason()}</p>
            `}

            <div id="login-errors" class="alert alert-danger" style="display: none;"></div>
            <div id="login-info" class="alert alert-info" style="display: none;"></div>
          </form>

          <div class="login-footer">
            <p class="text-secondary text-center">
              <small>Escuela Superior de Música de Salta N.º 6003<br>
                Av. Lucrecia Barquet esq. Benjamín Ávila, Barrio El Huaico</small>
            </p>
          </div>
        </div>
      </div>
    `;

    this.setupStyles();
  }

  init() {
    const form = document.getElementById('login-form');
    form.addEventListener('submit', (e) => this.handleLogin(e));
    document.getElementById('btn-passkey-login')?.addEventListener('click', () => {
      this.handlePasskeyLogin();
    });

    const dniInput = document.getElementById('dni');
    const remember = document.getElementById('remember-dni');
    try {
      const savedDni = localStorage.getItem('esm_remembered_dni');
      if (savedDni && /^\d{8}$/.test(savedDni)) {
        dniInput.value = savedDni;
        remember.checked = true;
      }
    } catch (error) {
      this.showRememberError(error);
    }
    remember.addEventListener('change', () => {
      if (!remember.checked) {
        try {
          localStorage.removeItem('esm_remembered_dni');
        } catch (error) {
          this.showRememberError(error);
        }
      }
    });

    if (!dniInput.value) dniInput.focus();
  }

  rememberDni(dni) {
    try {
      if (document.getElementById('remember-dni').checked) {
        localStorage.setItem('esm_remembered_dni', String(dni).replace(/\D/g, ''));
      } else {
        localStorage.removeItem('esm_remembered_dni');
      }
      return true;
    } catch (error) {
      this.showRememberError(error);
      return false;
    }
  }

  showRememberError(error) {
    console.error('[Login] No se pudo gestionar el DNI recordado:', error);
    const message = 'No se pudo guardar o borrar el DNI en este dispositivo. Revisa los permisos de almacenamiento del navegador.';
    const info = document.getElementById('login-info');
    info.textContent = message;
    info.style.display = 'block';
    esmUtils.showToast(message, 'warning');
  }

  async handleLogin(e) {
    e.preventDefault();

    if (this.isLoading) return;

    // Validar inputs
    const dniInput = document.getElementById('dni');
    const pinInput = document.getElementById('pin');

    const dniValidation = esmUtils.validateDNI(dniInput.value);
    const pinValidation = esmUtils.validatePIN(pinInput.value);

    if (!dniValidation.valid) {
      document.getElementById('dni-error').textContent = dniValidation.error;
      return;
    }

    if (!pinValidation.valid) {
      document.getElementById('pin-error').textContent = pinValidation.error;
      return;
    }

    this.isLoading = true;
    const btn = document.getElementById('btn-login');
    const passkeyBtn = document.getElementById('btn-passkey-login');
    btn.disabled = true;
    if (passkeyBtn) passkeyBtn.disabled = true;
    btn.textContent = 'Iniciando sesión...';

    try {
      const result = await esmAuth.login(dniInput.value, pinInput.value);

      if (result.success) {
        if (this.rememberDni(dniInput.value)) {
          esmUtils.showToast('¡Bienvenido! ' + result.user.nombre, 'success');
        }
        window.location.hash = '#/home';
        app.showHomeModule();
      } else {
        const errorDiv = document.getElementById('login-errors');
        errorDiv.textContent = result.error;
        errorDiv.style.display = 'block';

        if (result.attempts) {
          const info = document.getElementById('login-info');
          info.textContent = `Intentos fallidos: ${result.attempts}/5`;
          info.style.display = 'block';
        }
      }
    } catch (error) {
      console.error('[Login] Error:', error);
      const errorDiv = document.getElementById('login-errors');
      errorDiv.textContent = 'Error de conexión. Verifica tu conexión a internet.';
      errorDiv.style.display = 'block';
    } finally {
      this.isLoading = false;
      btn.disabled = false;
      btn.textContent = 'Iniciar Sesión';
      if (passkeyBtn) passkeyBtn.disabled = false;
    }
  }

  async handlePasskeyLogin() {
    if (this.isLoading) return;

    const dniInput = document.getElementById('dni');
    const dniValidation = esmUtils.validateDNI(dniInput.value);
    if (!dniValidation.valid) {
      document.getElementById('dni-error').textContent = dniValidation.error;
      dniInput.focus();
      return;
    }

    this.isLoading = true;
    const passkeyBtn = document.getElementById('btn-passkey-login');
    const pinBtn = document.getElementById('btn-login');
    const errorDiv = document.getElementById('login-errors');
    passkeyBtn.disabled = true;
    pinBtn.disabled = true;
    passkeyBtn.textContent = 'Esperando autenticación del dispositivo...';
    errorDiv.style.display = 'none';

    try {
      const result = await esmAuth.loginWithPasskey(dniInput.value);
      if (!result.success) {
        errorDiv.textContent = result.error;
        errorDiv.style.display = 'block';
        return;
      }

      if (this.rememberDni(dniInput.value)) {
        esmUtils.showToast('¡Bienvenido! ' + result.user.nombre, 'success');
      }
      window.location.hash = '#/home';
      app.showHomeModule();
    } finally {
      this.isLoading = false;
      passkeyBtn.disabled = false;
      passkeyBtn.textContent = 'Ingresar con huella, rostro o clave del dispositivo';
      pinBtn.disabled = false;
    }
  }

  setupStyles() {
    if (document.getElementById('login-styles')) return;

    const style = document.createElement('style');
    style.id = 'login-styles';
    style.textContent = `
      .login-container {
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        background: linear-gradient(135deg, #7f0017 0%, #c71c35 100%);
        padding: var(--spacing-md);
      }

      .login-card {
        background: white;
        border-radius: var(--border-radius-lg);
        box-shadow: var(--shadow-lg);
        max-width: 400px;
        width: 100%;
        overflow: hidden;
      }

      .login-header {
        padding: var(--spacing-xl);
        text-align: center;
        background: var(--light-color);
      }

      .login-logo {
        width: 80px;
        height: 80px;
        margin-bottom: var(--spacing-md);
        border-radius: 50%;
        box-shadow: var(--shadow-md);
      }

      .login-header h1 {
        font-size: 1.5rem;
        margin-bottom: var(--spacing-sm);
        color: var(--primary-color);
      }

      .login-form {
        padding: var(--spacing-xl);
      }

      .login-input {
        font-size: 16px;
      }

      .login-footer {
        padding: var(--spacing-lg);
        text-align: center;
        background: var(--light-color);
        border-top: 1px solid var(--border-color);
      }

      @media (max-width: 575px) {
        .login-container {
          padding: 0;
        }

        .login-card {
          border-radius: 0;
          max-width: none;
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          justify-content: center;
        }
      }
    `;

    document.head.appendChild(style);
  }
}

// Inicializar aplicación cuando el DOM esté listo
let app;

document.addEventListener('DOMContentLoaded', async () => {
  app = new ESMApp();
  await app.init();
});

// Manejar cambios en el hash
window.addEventListener('hashchange', () => {
  if (app && app.isInitialized) {
    app.handleNavigation();
  }
});
