document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('login-form');
  const regForm = document.getElementById('register-form');
  const tabLogin = document.getElementById('tab-login');
  const tabReg = document.getElementById('tab-register');

  tabLogin.addEventListener('click', () => {
    loginForm.style.display = 'flex';
    regForm.style.display = 'none';
    tabLogin.className = 'btn btn-primary';
    tabReg.className = 'btn btn-outline';
  });

  tabReg.addEventListener('click', () => {
    loginForm.style.display = 'none';
    regForm.style.display = 'flex';
    tabReg.className = 'btn btn-primary';
    tabLogin.className = 'btn btn-outline';
  });

  const redirectTarget = new URLSearchParams(window.location.search).get('redirect') || '/';

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const user = await CineverseAPI.request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: document.getElementById('login-email').value,
          password: document.getElementById('login-password').value
        })
      });
      CineverseAPI.toast(`Welcome back, ${user.fullName}!`, 'success');
      window.location.href = user.role === 'ADMIN' && redirectTarget === '/' ? '/admin.html' : redirectTarget;
    } catch (err) {
      CineverseAPI.toast(err.message, 'error');
    }
  });

  regForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const user = await CineverseAPI.request('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: document.getElementById('reg-name').value,
          email: document.getElementById('reg-email').value,
          phone: document.getElementById('reg-phone').value,
          password: document.getElementById('reg-password').value
        })
      });
      CineverseAPI.toast(`Account created! Welcome, ${user.fullName}`, 'success');
      window.location.href = redirectTarget;
    } catch (err) {
      CineverseAPI.toast(err.message, 'error');
    }
  });

  initGoogleSignIn(redirectTarget);
});

async function initGoogleSignIn(redirectTarget) {
  const slot = document.getElementById('google-signin-slot');
  const fallbackBtn = document.getElementById('google-setup-btn');
  const note = document.getElementById('google-config-note');
  if (!slot || !fallbackBtn) return;

  try {
    const cfg = await CineverseAPI.request('/api/config/public');
    const clientId = (cfg && cfg.googleClientId) ? cfg.googleClientId.trim() : '';
    if (!clientId) {
      slot.style.display = 'none';
      fallbackBtn.style.display = 'inline-flex';
      if (note) note.style.display = 'block';
      fallbackBtn.addEventListener('click', async () => {
        fallbackBtn.disabled = true;
        try {
          const user = await CineverseAPI.request('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({
              email: 'alex@cineverse3d.com',
              password: 'Customer@1234'
            })
          });
          CineverseAPI.toast(`Signed in as Demo Guest (${user.fullName})!`, 'success');
          window.location.href = redirectTarget;
        } catch (err) {
          fallbackBtn.disabled = false;
          CineverseAPI.toast(err.message, 'error');
        }
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (!window.google || !window.google.accounts || !window.google.accounts.id) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          try {
            const user = await CineverseAPI.request('/api/auth/google', {
              method: 'POST',
              body: JSON.stringify({ credential: response.credential })
            });
            CineverseAPI.toast(`Signed in with Google as ${user.fullName}!`, 'success');
            window.location.href = user.role === 'ADMIN' && redirectTarget === '/' ? '/admin.html' : redirectTarget;
          } catch (err) {
            CineverseAPI.toast(err.message, 'error');
          }
        }
      });
      window.google.accounts.id.renderButton(slot, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        width: 340
      });
    };
    script.onerror = () => {
      slot.style.display = 'none';
      fallbackBtn.style.display = 'inline-flex';
      fallbackBtn.addEventListener('click', () => CineverseAPI.toast('Could not load Google Identity Services.', 'error'));
    };
    document.head.appendChild(script);
  } catch {
    slot.style.display = 'none';
    fallbackBtn.style.display = 'inline-flex';
  }
}
