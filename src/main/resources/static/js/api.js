// Apply saved futuristic trend theme immediately
(function initTheme() {
  const saved = localStorage.getItem('cineverse_theme') || 'doomsday';
  if (saved !== 'doomsday') {
    document.documentElement.setAttribute('data-theme', saved);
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
  const btn = document.getElementById('install-app-btn');
  if (btn) btn.style.display = 'inline-flex';
});
window.triggerPwaInstall = async function() {
  if (!deferredInstallPrompt) {
    CineverseAPI.toast('To install: use your browser menu → "Install App" or "Add to Home Screen".', 'info');
    return;
  }
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  const btn = document.getElementById('install-app-btn');
  if (btn) btn.style.display = 'none';
};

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
    if (!slot) return;
    if (this.currentUser) {
      const adminLink = this.currentUser.role === 'ADMIN'
        ? `<a href="/admin.html" class="btn btn-outline btn-sm">Admin</a>` : '';
      slot.innerHTML = `
        ${adminLink}
        <a href="/profile.html" class="btn btn-outline btn-sm">${this.escapeHtml(this.currentUser.fullName)}</a>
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
    setTimeout(() => el.remove(), 4200);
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
  }
};
