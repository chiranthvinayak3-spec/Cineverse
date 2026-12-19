// Apply saved theme immediately (default: Midnight Obsidian & IMAX Gold matching new logo)
(function initTheme() {
  const saved = localStorage.getItem('cineverse_theme_v2') || 'obsidian';
  if (saved !== 'obsidian') {
    document.documentElement.setAttribute('data-theme', saved);
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
  // Ensure manifest & apple-touch-icon exist on every page for mobile PWA install
  if (!document.querySelector('link[rel="manifest"]')) {
    const ml = document.createElement('link');
    ml.rel = 'manifest';
    ml.href = '/manifest.json';
    document.head.appendChild(ml);
  }
  if (!document.querySelector('link[rel="apple-touch-icon"]')) {
    const ai = document.createElement('link');
    ai.rel = 'apple-touch-icon';
    ai.href = '/images/icon-192.png';
    document.head.appendChild(ai);
  }
})();

// Register Service Worker & handle PWA Install prompt
let deferredInstallPrompt = null;
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const navBtn = document.getElementById('install-app-btn');
  if (navBtn) navBtn.style.display = 'inline-flex';
  const drawerBtn = document.getElementById('drawer-install-btn');
  if (drawerBtn) drawerBtn.textContent = '⬇ Install Web App Now';
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  const navBtn = document.getElementById('install-app-btn');
  if (navBtn) navBtn.style.display = 'none';
  CineverseAPI.toast('CINEVERSE installed to your device!', 'success');
});

window.triggerPwaInstall = async function () {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    if (outcome === 'accepted') {
      const navBtn = document.getElementById('install-app-btn');
      if (navBtn) navBtn.style.display = 'none';
    }
    return;
  }

  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

  if (isStandalone) {
    CineverseAPI.toast('CINEVERSE is already installed as an app on this device.', 'success');
    return;
  }

  showPwaInstructionsModal(isIOS);
};

function showPwaInstructionsModal(isIOS) {
  let modal = document.getElementById('pwa-install-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'pwa-install-modal';
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal-box" style="max-width:440px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.9rem;">
          <h3 style="font-size:1.1rem;">Install CINEVERSE App</h3>
          <button type="button" id="close-pwa-modal" class="btn btn-sm btn-outline">Close</button>
        </div>
        <div id="pwa-modal-body" style="color:var(--text-secondary);font-size:0.94rem;line-height:1.6;"></div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('open');
    });
    modal.querySelector('#close-pwa-modal').addEventListener('click', () => modal.classList.remove('open'));
  }

  const body = modal.querySelector('#pwa-modal-body');
  if (isIOS) {
    body.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:0.75rem;">
        <div style="color:var(--text-primary);font-weight:700;">On iPhone / iPad (Safari):</div>
        <div>1. Tap the <strong>Share</strong> icon (square with ↑ arrow) at the bottom bar.</div>
        <div>2. Scroll down and tap <strong>"Add to Home Screen"</strong>.</div>
        <div>3. Tap <strong>"Add"</strong> in the top-right corner.</div>
        <div style="font-size:0.82rem;color:var(--accent-cyan);">CINEVERSE will launch full-screen like a native app.</div>
      </div>
    `;
  } else {
    body.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:0.75rem;">
        <div style="color:var(--text-primary);font-weight:700;">On Android / Chrome / Edge:</div>
        <div>1. Tap your browser menu (<strong>⋮</strong> top-right).</div>
        <div>2. Select <strong>"Install app"</strong> or <strong>"Add to Home screen"</strong>.</div>
        <div>3. Confirm by tapping <strong>"Install"</strong>.</div>
        <div style="font-size:0.82rem;color:var(--accent-cyan);">Works offline for quick browsing and launches in full screen.</div>
      </div>
    `;
  }
  modal.classList.add('open');
}

// Universal Slide-Out Sidebar Drawer with PWA Install button
function injectSidebarDrawer() {
  if (document.getElementById('app-drawer')) return;
  const nav = document.querySelector('.navbar');
  if (!nav) return;

  // Add hamburger button before brand if missing
  if (!document.getElementById('sidebar-toggle-btn')) {
    const brand = nav.querySelector('.brand');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'sidebar-toggle-btn';
    btn.className = 'hamburger-btn';
    btn.setAttribute('aria-label', 'Open Menu');
    btn.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`;
    if (brand) {
      const wrap = document.createElement('div');
      wrap.className = 'nav-left';
      brand.parentNode.insertBefore(wrap, brand);
      wrap.appendChild(btn);
      wrap.appendChild(brand);
    } else {
      nav.prepend(btn);
    }
  }

  const overlay = document.createElement('div');
  overlay.id = 'sidebar-overlay';
  overlay.className = 'sidebar-overlay';

  const savedTheme = localStorage.getItem('cineverse_theme_v2') || 'obsidian';
  const drawer = document.createElement('aside');
  drawer.id = 'app-drawer';
  drawer.className = 'app-drawer';
  drawer.setAttribute('aria-label', 'App Navigation Sidebar');
  drawer.innerHTML = `
    <div class="drawer-header">
      <a href="/" class="brand" style="font-size:1.05rem;">
        <img src="/images/cineverse-logo.png" alt="Cineverse Logo" class="brand-logo" style="width:32px;height:32px;" />
        <span>CINEVERSE</span>
      </a>
      <button type="button" id="sidebar-close-btn" class="hamburger-btn" style="width:34px;height:34px;" aria-label="Close Menu">✕</button>
    </div>

    <nav class="drawer-nav">
      <a href="/" class="drawer-link">🎬 Home &amp; Discovery</a>
      <a href="/#now-showing" class="drawer-link">🔥 Now Showing</a>
      <a href="/#trending" class="drawer-link">⭐ Trending Now</a>
      <a href="/#upcoming" class="drawer-link">🗓 Upcoming Releases</a>
      <a href="/#theatres" class="drawer-link">🗺 Theatres &amp; Live Map</a>
      <a href="/profile.html" class="drawer-link">🎟 My Bookings &amp; Wallet</a>
      <a href="/api-docs.html" class="drawer-link">⚙ REST API Explorer</a>
      <a href="/login.html" class="drawer-link" id="drawer-account-link">👤 Sign In / Register</a>
    </nav>

    <div class="drawer-section">
      <span class="drawer-label">Currency Display</span>
      <select id="drawer-currency-selector" class="select">
        <option value="INR">₹ INR (Indian Rupee)</option>
        <option value="USD">$ USD (US Dollar)</option>
        <option value="GBP">£ GBP (British Pound)</option>
        <option value="AED">AED (UAE Dirham)</option>
        <option value="JPY">¥ JPY (Japanese Yen)</option>
      </select>
    </div>

    <div class="drawer-section">
      <span class="drawer-label">Visual Theme</span>
      <select id="drawer-theme-selector" class="select">
        <option value="obsidian">Obsidian Gold (IMAX Copper)</option>
        <option value="doomsday">Doomsday (Emerald / Black)</option>
        <option value="inferno">Inferno (Crimson / Gold)</option>
        <option value="cyber">Cyber (Blue / Violet)</option>
      </select>
    </div>

    <div class="drawer-section" id="drawer-city-section" style="display:none;">
      <span class="drawer-label">Location</span>
      <select id="drawer-city-selector" class="select">
        <option value="ALL">All Locations (Global)</option>
      </select>
      <button type="button" id="drawer-near-me-btn" class="btn btn-outline btn-sm" style="width:100%;">📍 Detect Nearest City</button>
    </div>

    <div class="drawer-install-card">
      <div style="font-weight:800;font-size:0.95rem;color:var(--text-primary);">📱 Get the Mobile App</div>
      <div style="font-size:0.8rem;color:var(--text-secondary);">Install CINEVERSE directly on your phone for instant booking &amp; full-screen 3D cinema.</div>
      <button type="button" id="drawer-install-btn" class="btn btn-primary btn-sm" style="width:100%;">⬇ Download / Install App</button>
    </div>
  `;

  document.body.appendChild(overlay);
  document.body.appendChild(drawer);

  const openDrawer = () => {
    drawer.classList.add('open');
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  };
  const closeDrawer = () => {
    drawer.classList.remove('open');
    overlay.classList.remove('open');
    document.body.style.overflow = '';
  };

  document.getElementById('sidebar-toggle-btn')?.addEventListener('click', openDrawer);
  document.getElementById('sidebar-close-btn')?.addEventListener('click', closeDrawer);
  overlay.addEventListener('click', closeDrawer);
  drawer.querySelectorAll('.drawer-link').forEach((link) => {
    link.addEventListener('click', () => closeDrawer());
  });
  document.getElementById('drawer-install-btn')?.addEventListener('click', () => {
    closeDrawer();
    window.triggerPwaInstall();
  });

  const dTheme = document.getElementById('drawer-theme-selector');
  if (dTheme) {
    dTheme.value = savedTheme;
    dTheme.addEventListener('change', () => {
      const val = dTheme.value;
      localStorage.setItem('cineverse_theme_v2', val);
      if (val === 'obsidian') document.documentElement.removeAttribute('data-theme');
      else document.documentElement.setAttribute('data-theme', val);
      const navTheme = document.getElementById('theme-selector');
      if (navTheme) navTheme.value = val;
    });
  }

  const dCurr = document.getElementById('drawer-currency-selector');
  if (dCurr) {
    dCurr.value = localStorage.getItem('cineverse_currency') || 'INR';
    dCurr.addEventListener('change', () => {
      localStorage.setItem('cineverse_currency', dCurr.value);
      window.dispatchEvent(new CustomEvent('cineverse:currency', { detail: dCurr.value }));
      CineverseAPI.toast(`Display currency switched to ${dCurr.value}`, 'info');
    });
  }

  // Sync navbar scroll state
  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 24);
  }, { passive: true });
}

document.addEventListener('DOMContentLoaded', injectSidebarDrawer);

const CineverseAPI = {
  currentUser: null,

  async request(url, options = {}) {
    const config = {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options
    };
    const res = await fetch(url, config);
    if (res.status === 204) return null;
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = { message: text }; }
    if (!res.ok) {
      const msg = (data && data.message) ? data.message : `Request failed (${res.status})`;
      throw new Error(msg);
    }
    return data;
  },

  async loadCurrentUser() {
    try {
      this.currentUser = await this.request('/api/auth/me');
    } catch {
      this.currentUser = null;
    }
    this.renderNavUser();
    return this.currentUser;
  },

  renderNavUser() {
    const slot = document.getElementById('nav-auth-slot');
    const drawerAcc = document.getElementById('drawer-account-link');
    if (drawerAcc) {
      if (this.currentUser) {
        drawerAcc.href = this.currentUser.role === 'ADMIN' ? '/admin.html' : '/profile.html';
        drawerAcc.textContent = this.currentUser.role === 'ADMIN'
          ? `🛡 Admin (${this.currentUser.fullName})`
          : `👤 ${this.currentUser.fullName}`;
      } else {
        drawerAcc.href = '/login.html';
        drawerAcc.textContent = '👤 Sign In / Register';
      }
    }
    if (!slot) return;
    if (this.currentUser) {
      const adminLink = this.currentUser.role === 'ADMIN'
        ? `<a href="/admin.html" class="btn btn-outline btn-sm desktop-only">Admin</a>` : '';
      slot.innerHTML = `
        ${adminLink}
        <a href="/profile.html" class="btn btn-outline btn-sm desktop-only">${this.escapeHtml(this.currentUser.fullName)}</a>
        <button id="nav-logout-btn" class="btn btn-sm btn-danger">Logout</button>
      `;
      document.getElementById('nav-logout-btn').addEventListener('click', async () => {
        await this.request('/api/auth/logout', { method: 'POST' });
        this.currentUser = null;
        window.location.href = '/';
      });
    } else {
      slot.innerHTML = `<a href="/login.html" class="btn btn-primary btn-sm">Sign In</a>`;
    }
  },

  toast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'all 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3900);
  },

  escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  },

  comfortBadgeClass(label) {
    switch (label) {
      case 'Spacious': return 'badge-spacious';
      case 'Moderate': return 'badge-moderate';
      case 'Busy': return 'badge-busy';
      default: return 'badge-full';
    }
  },

  fallbackPoster() {
    return '/images/poster-fallback.svg';
  },

  currencyRates: {
    INR: { symbol: '₹', rate: 1 },
    USD: { symbol: '$', rate: 0.012 },
    GBP: { symbol: '£', rate: 0.0094 },
    AED: { symbol: 'AED ', rate: 0.044 },
    JPY: { symbol: '¥', rate: 1.82 }
  },

  formatPrice(inrAmount) {
    const code = localStorage.getItem('cineverse_currency') || 'INR';
    const meta = this.currencyRates[code] || this.currencyRates.INR;
    const val = Number(inrAmount || 0) * meta.rate;
    return code === 'JPY' ? `${meta.symbol}${Math.round(val)}` : `${meta.symbol}${val.toFixed(2)}`;
  }
};
