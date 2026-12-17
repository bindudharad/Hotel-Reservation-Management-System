/* global HotelAPI */
(function () {
  async function verifyOwnerSession() {
    try {
      const res = await HotelAPI.me();
      const user = res && res.user;
      if (!user) {
        window.location.replace('login.html?role=owner');
        return false;
      }
      if (user.role !== 'OWNER') {
        window.location.replace('customer.html');
        return false;
      }

      const nameEl = document.getElementById('ownerUserName');
      const emailEl = document.getElementById('ownerUserEmail');
      const avatarEl = document.getElementById('ownerAvatar');
      if (nameEl) nameEl.textContent = user.name || 'GrandStay Owner';
      if (emailEl) emailEl.textContent = user.email || '';
      if (avatarEl) {
        avatarEl.textContent = (user.name || 'OW')
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => p[0]?.toUpperCase() || '')
          .join('');
      }

      document.body.classList.remove('auth-pending');
      return true;
    } catch {
      window.location.replace('login.html?role=owner');
      return false;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const logoutBtn = document.getElementById('ownerLogoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        await HotelAPI.logout();
        window.location.replace('login.html?role=owner');
      });
    }
  });

  window.verifyOwnerSession = verifyOwnerSession;
})();
