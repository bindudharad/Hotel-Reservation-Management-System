/* global HotelAPI */
(function () {
  let currentMode = 'customer'; // 'customer' | 'owner' | 'register'
  let demoAccounts = null;

  const MODE_COPY = {
    customer: {
      heading: 'Guest Sign In',
      subtitle: 'Access your reservations, invoices, profile, and room service requests.',
      button: 'Sign In as Customer',
      emailPlaceholder: 'you@example.com'
    },
    owner: {
      heading: 'Owner Sign In',
      subtitle: 'Manage hotel rooms, guest directory, check-in/out lifecycle, billing, and reports.',
      button: 'Sign In as Owner',
      emailPlaceholder: 'owner@grandstay.demo'
    },
    register: {
      heading: 'Create Guest Account',
      subtitle: 'Register to book rooms online, manage reservations, and download stay invoices.',
      button: 'Create Guest Account'
    }
  };

  function getRedirectTarget(role) {
    const params = new URLSearchParams(window.location.search);
    const redirect = params.get('redirect');
    if (role === 'OWNER') return 'owner.html';
    if (redirect === 'book') return 'customer.html#book';
    return 'customer.html';
  }

  function showAlert(message, type = 'error') {
    const el = document.getElementById('authAlert');
    if (!el) return;
    el.textContent = message;
    el.className = `auth-alert ${type}`;
  }

  function clearAlert() {
    const el = document.getElementById('authAlert');
    if (el) el.className = 'auth-alert hidden';
  }

  function applyAutofillForMode(mode) {
    const loginEmailEl = document.getElementById('loginEmail');
    const loginPasswordEl = document.getElementById('loginPassword');
    const regNameEl = document.getElementById('regName');
    const regPhoneEl = document.getElementById('regPhone');
    const regEmailEl = document.getElementById('regEmail');
    const regPasswordEl = document.getElementById('regPassword');

    if (mode === 'register') {
      if (loginEmailEl) loginEmailEl.value = '';
      if (loginPasswordEl) loginPasswordEl.value = '';
      if (regNameEl) regNameEl.value = '';
      if (regPhoneEl) regPhoneEl.value = '';
      if (regEmailEl) regEmailEl.value = '';
      if (regPasswordEl) regPasswordEl.value = '';
      return;
    }

    const roleAccount = demoAccounts && (mode === 'owner' ? demoAccounts.owner : demoAccounts.customer);
    if (roleAccount) {
      if (loginEmailEl) loginEmailEl.value = roleAccount.email || '';
      if (loginPasswordEl) loginPasswordEl.value = roleAccount.password || '';
    } else {
      if (loginEmailEl) loginEmailEl.value = '';
      if (loginPasswordEl) loginPasswordEl.value = '';
    }
  }

  async function loadDemoAutofill() {
    try {
      const data = await HotelAPI.getDemoAutofill();
      if (data && data.enabled && data.accounts) {
        demoAccounts = data.accounts;
        applyAutofillForMode(currentMode);
      } else {
        demoAccounts = null;
        applyAutofillForMode(currentMode);
      }
    } catch {
      demoAccounts = null;
    }
  }

  function setMode(mode) {
    if (!MODE_COPY[mode]) return;
    currentMode = mode;
    clearAlert();

    document.querySelectorAll('.auth-tab').forEach((tab) => {
      const active = tab.dataset.mode === mode;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });

    const copy = MODE_COPY[mode];
    document.getElementById('authHeading').textContent = copy.heading;
    document.getElementById('authSubtitle').textContent = copy.subtitle;

    const loginForm = document.getElementById('loginForm');
    const regForm = document.getElementById('registerForm');
    const loginBtn = document.getElementById('loginSubmitBtn');

    if (mode === 'register') {
      loginForm.classList.add('hidden');
      regForm.classList.remove('hidden');
    } else {
      regForm.classList.add('hidden');
      loginForm.classList.remove('hidden');
      loginBtn.textContent = copy.button;
      loginBtn.classList.toggle('owner-btn', mode === 'owner');
      document.getElementById('loginEmail').placeholder = copy.emailPlaceholder;
    }

    applyAutofillForMode(mode);
  }

  async function redirectIfAlreadySignedIn() {
    try {
      const res = await HotelAPI.me();
      if (res && res.user && res.user.role) {
        window.location.replace(getRedirectTarget(res.user.role));
      }
    } catch {
      // Not signed in; remain on login screen
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const params = new URLSearchParams(window.location.search);
    const initialRole = (params.get('role') || '').toLowerCase();
    const initialTab = (params.get('tab') || '').toLowerCase();
    if (initialRole === 'owner') setMode('owner');
    else if (initialTab === 'register') setMode('register');
    else setMode('customer');

    redirectIfAlreadySignedIn();
    loadDemoAutofill();

    document.querySelectorAll('.auth-tab').forEach((tab) => {
      tab.addEventListener('click', () => setMode(tab.dataset.mode));
    });

    document.getElementById('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAlert();
      const btn = document.getElementById('loginSubmitBtn');
      const email = document.getElementById('loginEmail').value.trim();
      const password = document.getElementById('loginPassword').value;
      const role = currentMode === 'owner' ? 'OWNER' : 'CUSTOMER';

      btn.disabled = true;
      btn.textContent = 'Signing in...';
      try {
        const session = await HotelAPI.login({ email, password, role });
        showAlert(`Signed in as ${session.user.name}. Redirecting...`, 'success');
        window.location.href = getRedirectTarget(session.user.role);
      } catch (err) {
        showAlert(err.message || 'Sign in failed.');
      } finally {
        btn.disabled = false;
        btn.textContent = MODE_COPY[currentMode]?.button || 'Sign In';
      }
    });

    document.getElementById('registerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAlert();
      const btn = document.getElementById('registerSubmitBtn');
      const payload = {
        name: document.getElementById('regName').value.trim(),
        phone: document.getElementById('regPhone').value.trim(),
        email: document.getElementById('regEmail').value.trim(),
        password: document.getElementById('regPassword').value
      };

      btn.disabled = true;
      btn.textContent = 'Creating account...';
      try {
        const session = await HotelAPI.register(payload);
        showAlert('Account created successfully. Redirecting to your portal...', 'success');
        window.location.href = getRedirectTarget(session.user.role);
      } catch (err) {
        showAlert(err.message || 'Registration failed.');
      } finally {
        btn.disabled = false;
        btn.textContent = MODE_COPY.register.button;
      }
    });
  });
})();
