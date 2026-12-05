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
});
