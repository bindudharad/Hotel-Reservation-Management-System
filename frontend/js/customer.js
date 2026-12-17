/* global HotelAPI */
(function () {
  const SECTION_META = {
    dashboard: ['Personal Dashboard', 'Your upcoming stays, invoices, and guest requests'],
    explore: ['Explore Rooms', 'Browse hotel accommodations and check live date availability'],
    book: ['Book a Room', 'Select stay dates, review estimated cost, and confirm your booking'],
    reservations: ['My Reservations', 'Track your confirmed, active, and past stays'],
    invoices: ['My Invoices', 'Download or print itemized stay billing statements'],
    'service-requests': ['Service Requests', 'Request housekeeping, room service, or concierge support'],
    profile: ['My Profile', 'View and update your personal guest contact details']
  };

  const state = {
    user: null,
    roomTypes: [],
    rooms: [],
    reservations: [],
    invoices: []
  };

  const fmtCurrency = (val) =>
    `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function badgeHtml(status) {
    return `<span class="badge badge-${escapeHtml(status)}">${escapeHtml(status)}</span>`;
  }

  function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3600);
  }

  function setLoading(active) {
    const bar = document.getElementById('loadingBar');
    if (bar) bar.classList.toggle('hidden', !active);
  }

  function formatDateISO(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function addDays(date, days) {
    const copy = new Date(date.getTime());
    copy.setDate(copy.getDate() + days);
    return copy;
  }

  function switchSection(section) {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      const isActive = btn.dataset.section === section;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-current', isActive ? 'page' : 'false');
    });
    document.querySelectorAll('.page-section').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `section-${section}`);
    });
    const [title, sub] = SECTION_META[section] || SECTION_META.dashboard;
    document.getElementById('pageTitle').textContent = title;
    document.getElementById('pageSubtitle').textContent = sub;
    document.getElementById('sidebar').classList.remove('open');
    if (window.history && window.history.replaceState && window.location.hash !== `#${section}`) {
      window.history.replaceState(null, '', `#${section}`);
    }
  }

  async function verifyCustomerSession() {
    try {
      const res = await HotelAPI.me();
      const user = res && res.user;
      if (!user) {
        window.location.replace('login.html');
        return false;
      }
      if (user.role === 'OWNER') {
        window.location.replace('owner.html');
        return false;
      }
      state.user = user;

      document.getElementById('custUserName').textContent = user.name || 'Guest';
      document.getElementById('custUserEmail').textContent = user.email || '';
      document.getElementById('custAvatar').textContent = (user.name || 'GU')
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || '')
        .join('');
      document.getElementById('custWelcomeHeading').textContent = `Welcome back, ${user.name || 'Guest'}`;
      document.getElementById('custWelcomeDate').textContent = new Date().toLocaleDateString('en-IN', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
      });

      document.body.classList.remove('auth-pending');
      return true;
    } catch {
      window.location.replace('login.html');
      return false;
    }
  }

  async function loadDashboard() {
    const data = await HotelAPI.customer.getDashboard();
    document.getElementById('kpiMyTotal').textContent = String(data.total_reservations ?? 0);
    document.getElementById('kpiMyActive').textContent = String(data.active_stays ?? 0);
    document.getElementById('kpiMyCompleted').textContent = String(data.completed_stays ?? 0);
    document.getElementById('kpiMySpent').textContent = fmtCurrency(data.total_spent ?? 0);

    const tbody = document.getElementById('custRecentBody');
    const list = data.recent_reservations || [];
    tbody.innerHTML = list.length
      ? list
          .map(
            (r) => `<tr>
              <td>#${r.res_id}</td>
              <td>Room ${r.room_no} (${escapeHtml(r.type_name)})</td>
              <td>${r.check_in} → ${r.check_out}</td>
              <td>${r.total_nights}</td>
              <td>${fmtCurrency(r.total_bill)}</td>
              <td>${badgeHtml(r.status)}</td>
            </tr>`
          )
          .join('')
      : '<tr><td colspan="6">No reservations yet. Click "Book a Room" to plan your stay.</td></tr>';
  }

  async function loadRoomTypesAndRooms(params = {}) {
    state.roomTypes = await HotelAPI.getRoomTypes();
    const opts = state.roomTypes
      .map((t) => `<option value="${t.type_id}">${escapeHtml(t.type_name)} (${fmtCurrency(t.price_per_night)}/night)</option>`)
      .join('');
    document.getElementById('exploreTypeFilter').innerHTML = '<option value="">All Room Types</option>' + opts;
    document.getElementById('bookRoomType').innerHTML = '<option value="">All Room Types</option>' + opts;

    state.rooms = await HotelAPI.getRooms(params);
    renderExploreGrid(state.rooms);
    populateBookRoomSelect(state.rooms);
  }

  function renderExploreGrid(rooms) {
    const grid = document.getElementById('exploreRoomsGrid');
    if (!grid) return;
    grid.innerHTML = rooms.length
      ? rooms
          .map(
            (rm) => `<div class="explore-card">
              <div class="explore-card-top">
                <strong>Room ${rm.room_no} · ${escapeHtml(rm.type_name)}</strong>
                ${badgeHtml(rm.status)}
              </div>
              <div style="font-size:13px;color:var(--muted);">Floor ${rm.floor}</div>
              <div class="explore-price">${fmtCurrency(rm.price_per_night)} / night</div>
              <button
                type="button"
                class="btn btn-primary btn-sm book-this-room-btn"
                data-room="${rm.room_no}"
                ${rm.status === 'Maintenance' ? 'disabled' : ''}
              >
                ${rm.status === 'Maintenance' ? 'Under Maintenance' : 'Book This Room'}
              </button>
            </div>`
          )
          .join('')
      : '<p style="color:var(--muted);">No rooms available for the selected criteria.</p>';

    grid.querySelectorAll('.book-this-room-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cin = document.getElementById('exploreCheckIn').value;
        const cout = document.getElementById('exploreCheckOut').value;
        if (cin) document.getElementById('bookCheckIn').value = cin;
        if (cout) document.getElementById('bookCheckOut').value = cout;
        document.getElementById('bookRoomSelect').value = btn.dataset.room;
        updateBookEstimate();
        switchSection('book');
      });
    });
  }

  function populateBookRoomSelect(rooms) {
    const sel = document.getElementById('bookRoomSelect');
    const eligible = rooms.filter((r) => r.status !== 'Maintenance');
    sel.innerHTML = eligible.length
      ? eligible
          .map(
            (r) =>
              `<option value="${r.room_no}" data-price="${r.price_per_night}">Room ${r.room_no} — ${escapeHtml(
                r.type_name
              )} (${fmtCurrency(r.price_per_night)}/night)</option>`
          )
          .join('')
      : '<option value="">No rooms available for selected dates</option>';
    updateBookEstimate();
  }

  function updateBookEstimate() {
    const checkIn = document.getElementById('bookCheckIn').value;
    const checkOut = document.getElementById('bookCheckOut').value;
    const sel = document.getElementById('bookRoomSelect');
    const opt = sel.options[sel.selectedIndex];
    const box = document.getElementById('bookEstimateBox');

    if (!checkIn || !checkOut || !opt || !opt.dataset.price || checkOut <= checkIn) {
      box.classList.add('hidden');
      return;
    }
    const nights = Math.round((new Date(checkOut) - new Date(checkIn)) / 86400000);
    const total = nights * Number(opt.dataset.price);
    box.textContent = `Estimated Stay: ${nights} night(s) × ${fmtCurrency(opt.dataset.price)} = ${fmtCurrency(total)}`;
    box.classList.remove('hidden');
  }

  async function loadMyReservations() {
    state.reservations = await HotelAPI.customer.getReservations();
    const tbody = document.getElementById('custReservationsBody');
    tbody.innerHTML = state.reservations.length
      ? state.reservations
          .map(
            (r) => `<tr>
              <td>#${r.res_id}</td>
              <td>Room ${r.room_no} (${escapeHtml(r.type_name)})</td>
              <td>${r.check_in}</td>
              <td>${r.check_out}</td>
              <td>${r.total_nights}</td>
              <td>${fmtCurrency(r.total_bill)}</td>
              <td>${badgeHtml(r.status)}</td>
              <td>
                ${
                  r.status === 'Confirmed'
                    ? `<button type="button" class="btn btn-sm btn-danger cust-cancel-btn" data-id="${r.res_id}">Cancel</button>`
                    : '—'
                }
              </td>
            </tr>`
          )
          .join('')
      : '<tr><td colspan="8">You have no reservations yet.</td></tr>';

    tbody.querySelectorAll('.cust-cancel-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!window.confirm(`Cancel Reservation #${btn.dataset.id}?`)) return;
        try {
          await HotelAPI.customer.cancelReservation(btn.dataset.id);
          showToast(`Reservation #${btn.dataset.id} cancelled`);
          await refreshPortal();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    // Populate eligible reservations for service requests
    const srSelect = document.getElementById('custSrResId');
    const activeRes = state.reservations.filter((r) => r.status === 'Confirmed' || r.status === 'CheckedIn');
    srSelect.innerHTML = activeRes.length
      ? activeRes
          .map(
            (r) =>
              `<option value="${r.res_id}">Res #${r.res_id} — Room ${r.room_no} (${r.check_in} to ${r.check_out})</option>`
          )
          .join('')
      : '<option value="">No active or confirmed reservations available</option>';
  }

  async function loadMyInvoices() {
    state.invoices = await HotelAPI.customer.getInvoices();
    const tbody = document.getElementById('custInvoicesBody');
    tbody.innerHTML = state.invoices.length
      ? state.invoices
          .map(
            (inv) => `<tr>
              <td>#${inv.res_id}</td>
              <td>Room ${inv.room_no} (${escapeHtml(inv.type_name)})</td>
              <td>${inv.check_in} → ${inv.check_out}</td>
              <td>${inv.total_nights}</td>
              <td>${fmtCurrency(inv.price_per_night)}</td>
              <td><strong>${
                inv.reservation_status === 'Cancelled'
                  ? `<span style="color:var(--muted);text-decoration:line-through;">${fmtCurrency(inv.total_bill)}</span> (Void)`
                  : fmtCurrency(inv.total_bill)
              }</strong></td>
              <td>${badgeHtml(inv.reservation_status)}</td>
              <td><button type="button" class="btn btn-sm btn-outline view-my-inv-btn" data-id="${inv.res_id}">View</button></td>
            </tr>`
          )
          .join('')
      : '<tr><td colspan="8">No invoices found.</td></tr>';

    tbody.querySelectorAll('.view-my-inv-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const b = state.invoices.find((i) => i.res_id === Number(btn.dataset.id));
        if (!b) return;
        document.getElementById('modalTitle').textContent = `Invoice — Reservation #${b.res_id}`;
        document.getElementById('modalBody').innerHTML = `
          <div style="display:grid;gap:10px;font-size:14px;">
            <div><strong>Guest:</strong> ${escapeHtml(b.customer_name)} (${escapeHtml(b.phone)})</div>
            <div><strong>Email:</strong> ${escapeHtml(b.email)}</div>
            <div><strong>Room:</strong> #${b.room_no} — ${escapeHtml(b.type_name)}</div>
            <div><strong>Stay:</strong> ${b.check_in} to ${b.check_out} (${b.total_nights} night(s))</div>
            <div><strong>Rate per Night:</strong> ${fmtCurrency(b.price_per_night)}</div>
            <div style="font-size:18px;padding-top:8px;border-top:1px solid var(--line);">
              <strong>Total Bill:</strong> ${fmtCurrency(b.total_bill)}
            </div>
            <div><strong>Status:</strong> ${badgeHtml(b.reservation_status)}</div>
            <div class="no-print" style="margin-top:8px;">
              <button type="button" class="btn btn-primary" onclick="window.print()">Print Invoice</button>
            </div>
          </div>`;
        document.getElementById('modalOverlay').classList.remove('hidden');
      });
    });
  }

  async function loadMyProfile() {
    const prof = await HotelAPI.customer.getProfile();
    document.getElementById('profEmail').value = prof.email || '';
    document.getElementById('profName').value = prof.name || '';
    document.getElementById('profPhone').value = prof.phone || '';
  }

  async function loadMyServiceRequests() {
    const tbody = document.getElementById('custSrTableBody');
    try {
      const list = await HotelAPI.customer.getServiceRequests();
      tbody.innerHTML = list.length
        ? list
            .map(
              (sr) => `<tr>
                <td><strong>${escapeHtml(sr.request_id)}</strong></td>
                <td>Res #${sr.reservation_id} / Room ${sr.room_no}</td>
                <td>${escapeHtml(sr.category)}</td>
                <td>${escapeHtml(sr.description)}</td>
                <td>${escapeHtml(sr.priority)}</td>
                <td>${escapeHtml(sr.status)}</td>
              </tr>`
            )
            .join('')
        : '<tr><td colspan="6">No service requests submitted yet.</td></tr>';
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6">Service requests unavailable: ${escapeHtml(err.message)}</td></tr>`;
    }
  }

  async function refreshPortal() {
    const banner = document.getElementById('alertBanner');
    setLoading(true);
    try {
      await loadRoomTypesAndRooms();
      await Promise.all([
        loadDashboard(),
        loadMyReservations(),
        loadMyInvoices(),
        loadMyProfile(),
        loadMyServiceRequests()
      ]);
      banner.classList.add('hidden');
    } catch (err) {
      banner.textContent = `Portal Notice: ${err.message}`;
      banner.classList.remove('hidden');
    } finally {
      setLoading(false);
    }
  }

  function initDates() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = formatDateISO(today);
    const tomStr = formatDateISO(addDays(today, 1));
    const outStr = formatDateISO(addDays(today, 3));

    ['exploreCheckIn', 'bookCheckIn'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.min = todayStr;
        el.value = tomStr;
      }
    });
    ['exploreCheckOut', 'bookCheckOut'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.min = formatDateISO(addDays(today, 2));
        el.value = outStr;
      }
    });
  }

  function bindEvents() {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchSection(btn.dataset.section));
    });
    document.getElementById('mobileMenuBtn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.toggle('open');
    });
    document.getElementById('sidebarCollapseBtn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.toggle('collapsed');
    });
    document.getElementById('modalCloseBtn').addEventListener('click', () => {
      document.getElementById('modalOverlay').classList.add('hidden');
    });
    document.getElementById('custRefreshBtn').addEventListener('click', refreshPortal);
    document.getElementById('custQuickBookBtn').addEventListener('click', () => switchSection('book'));

    document.getElementById('custLogoutBtn').addEventListener('click', async () => {
      await HotelAPI.logout();
      window.location.replace('login.html');
    });

    // Explore Rooms
    document.getElementById('exploreSearchBtn').addEventListener('click', async () => {
      const check_in = document.getElementById('exploreCheckIn').value;
      const check_out = document.getElementById('exploreCheckOut').value;
      const type_id = document.getElementById('exploreTypeFilter').value;
      const todayStr = formatDateISO(new Date());
      if (check_in && check_in < todayStr) {
        showToast('Check-in date cannot be in the past.', 'error');
        return;
      }
      try {
        const params = {};
        if (check_in && check_out) {
          params.check_in = check_in;
          params.check_out = check_out;
        }
        if (type_id) params.type_id = type_id;
        const rooms = await HotelAPI.getRooms(params);
        renderExploreGrid(rooms);
        showToast(`Showing ${rooms.length} available room(s)`);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('exploreResetBtn').addEventListener('click', async () => {
      document.getElementById('exploreTypeFilter').value = '';
      initDates();
      const rooms = await HotelAPI.getRooms();
      renderExploreGrid(rooms);
    });

    // Book Room
    document.getElementById('bookRoomType').addEventListener('change', () => {
      const typeId = Number(document.getElementById('bookRoomType').value);
      const filtered = typeId ? state.rooms.filter((r) => r.type_id === typeId) : state.rooms;
      populateBookRoomSelect(filtered);
    });

    document.getElementById('bookFindFreeBtn').addEventListener('click', async () => {
      const check_in = document.getElementById('bookCheckIn').value;
      const check_out = document.getElementById('bookCheckOut').value;
      const type_id = document.getElementById('bookRoomType').value;
      const todayStr = formatDateISO(new Date());
      if (!check_in || !check_out || check_in < todayStr || check_out <= check_in) {
        showToast('Choose valid future check-in and check-out dates.', 'error');
        return;
      }
      try {
        const params = { check_in, check_out };
        if (type_id) params.type_id = type_id;
        const free = await HotelAPI.getRooms(params);
        populateBookRoomSelect(free);
        showToast(`${free.length} room(s) free for selected dates`);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    ['bookCheckIn', 'bookCheckOut', 'bookRoomSelect'].forEach((id) => {
      document.getElementById(id).addEventListener('change', updateBookEstimate);
    });

    document.getElementById('custBookForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const check_in = document.getElementById('bookCheckIn').value;
      const check_out = document.getElementById('bookCheckOut').value;
      const room_no = Number(document.getElementById('bookRoomSelect').value);
      const todayStr = formatDateISO(new Date());
      if (check_in < todayStr) {
        showToast('Check-in date cannot be in the past.', 'error');
        return;
      }
      try {
        const created = await HotelAPI.customer.createReservation({ room_no, check_in, check_out });
        showToast(`Booking #${created.res_id} confirmed! Total: ${fmtCurrency(created.total_bill)}`);
        await refreshPortal();
        switchSection('reservations');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Profile Update
    document.getElementById('custProfileForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const updated = await HotelAPI.customer.updateProfile({
          name: document.getElementById('profName').value.trim(),
          phone: document.getElementById('profPhone').value.trim()
        });
        document.getElementById('custUserName').textContent = updated.name;
        document.getElementById('custWelcomeHeading').textContent = `Welcome back, ${updated.name}`;
        showToast('Profile updated successfully');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Service Request Submit
    document.getElementById('custSrForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const reservation_id = Number(document.getElementById('custSrResId').value);
      if (!reservation_id) {
        showToast('An active or confirmed reservation is required.', 'error');
        return;
      }
      try {
        const created = await HotelAPI.customer.createServiceRequest({
          reservation_id,
          category: document.getElementById('custSrCategory').value,
          priority: document.getElementById('custSrPriority').value,
          description: document.getElementById('custSrDescription').value.trim()
        });
        showToast(`Service request ${created.request_id} sent`);
        document.getElementById('custSrDescription').value = '';
        await loadMyServiceRequests();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const ok = await verifyCustomerSession();
    if (!ok) return;

    initDates();
    bindEvents();
    const initialHash = window.location.hash.replace('#', '');
    if (initialHash && SECTION_META[initialHash]) {
      switchSection(initialHash);
    }
    window.addEventListener('hashchange', () => {
      const target = window.location.hash.replace('#', '');
      if (target && SECTION_META[target]) {
        switchSection(target);
      }
    });
    refreshPortal();
  });
})();
