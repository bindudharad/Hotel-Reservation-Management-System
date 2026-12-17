/* global HotelAPI */
(function () {
  const state = {
    roomTypes: [],
    rooms: [],
    customers: [],
    billing: []
  };

  const SECTION_META = {
    dashboard: ['Dashboard', 'Real-time hotel occupancy, bookings, and revenue overview'],
    rooms: ['Room Management', 'Manage inventory, operational status, and date-range availability'],
    customers: ['Customer Management', 'Register, search, edit, and inspect guest booking history'],
    reservations: ['Reservations', 'Create conflict-free bookings and manage reservation lifecycle'],
    billing: ['Billing Ledger', 'Automated stay calculations powered by vw_customer_bill'],
    'service-requests': ['Guest Service Requests', 'Manage room service, housekeeping, and concierge tickets in MongoDB'],
    'db-ops': ['Database Operations', 'Interactive MySQL 8.0 & MongoDB DBMS operations demonstration']
  };

  const fmtCurrency = (val) =>
    `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3600);
  }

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

  function switchSection(section) {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      const isActive = btn.dataset.section === section;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-current', isActive ? 'page' : 'false');
    });
    document.querySelectorAll('.page-section').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `section-${section}`);
    });
    const [title, sub] = SECTION_META[section] || ['Dashboard', ''];
    document.getElementById('pageTitle').textContent = title;
    document.getElementById('pageSubtitle').textContent = sub;
    document.getElementById('sidebar').classList.remove('open');
    if (window.history && window.history.replaceState && window.location.hash !== `#${section}`) {
      window.history.replaceState(null, '', `#${section}`);
    }
  }

  function initWelcomeBanner() {
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
    const greetEl = document.getElementById('welcomeGreeting');
    const dateEl = document.getElementById('welcomeDate');
    if (greetEl) greetEl.textContent = `${greeting}, GrandStay Team`;
    if (dateEl) {
      dateEl.textContent = new Date().toLocaleDateString('en-IN', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
      });
    }
  }

  function animateCounter(el, target, isCurrency = false) {
    if (!el) return;
    const end = Number(target || 0);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || end === 0) {
      el.textContent = isCurrency ? fmtCurrency(end) : String(end);
      return;
    }
    const duration = 500;
    const start = performance.now();
    function step(now) {
      const progress = Math.min((now - start) / duration, 1);
      const current = Math.round(end * progress);
      el.textContent = isCurrency ? fmtCurrency(current) : String(current);
      if (progress < 1) requestAnimationFrame(step);
      else el.textContent = isCurrency ? fmtCurrency(end) : String(end);
    }
    requestAnimationFrame(step);
  }

  function renderDashboardCharts(data) {
    const occBox = document.getElementById('occupancyChart');
    if (occBox) {
      const types = data.occupancy_by_type || [];
      occBox.innerHTML = types.length
        ? types
            .map((o) => {
              const total = Number(o.total_rooms || 0);
              const occ = Number(o.occupied_rooms || 0);
              const pct = total > 0 ? Math.round((occ / total) * 100) : 0;
              return `<div class="bar-row">
                <div class="bar-meta"><span>${escapeHtml(o.type_name)}</span><span>${occ}/${total} Occupied (${pct}%)</span></div>
                <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:linear-gradient(90deg,#1d4ed8,#06b6d4);"></div></div>
              </div>`;
            })
            .join('')
        : '<p style="color:var(--muted);font-size:13px;">No occupancy data available.</p>';
    }

    const revBox = document.getElementById('revenueChart');
    if (revBox) {
      const revList = data.revenue_by_type || [];
      const maxRev = Math.max(1, ...revList.map((r) => Number(r.revenue || 0)));
      revBox.innerHTML = revList.length
        ? revList
            .map((r) => {
              const val = Number(r.revenue || 0);
              const pct = Math.round((val / maxRev) * 100);
              return `<div class="bar-row">
                <div class="bar-meta"><span>${escapeHtml(r.type_name)}</span><span>${fmtCurrency(val)}</span></div>
                <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:linear-gradient(90deg,#4f46e5,#d97706);"></div></div>
              </div>`;
            })
            .join('')
        : '<p style="color:var(--muted);font-size:13px;">No revenue data available.</p>';
    }
  }

  function updateReservationStepper() {
    const stepper = document.getElementById('reservationStepper');
    if (!stepper) return;
    const hasCust = Boolean(document.getElementById('resCustomer').value);
    const cin = document.getElementById('resCheckIn').value;
    const cout = document.getElementById('resCheckOut').value;
    const hasDates = Boolean(cin && cout && cout > cin);
    const hasRoom = Boolean(document.getElementById('resRoom').value);

    const states = [
      hasCust,
      hasDates,
      hasRoom,
      hasCust && hasDates && hasRoom,
      false
    ];
    stepper.querySelectorAll('.step').forEach((el, idx) => {
      el.classList.toggle('done', states[idx]);
      el.classList.toggle('active', !states[idx] && (idx === 0 || states[idx - 1]));
    });
  }

  function initScrollReveal() {
    const els = document.querySelectorAll('.reveal-on-scroll');
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('revealed'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    els.forEach((el) => observer.observe(el));
  }

  async function loadDashboard() {
    const data = await HotelAPI.getDashboard();
    animateCounter(document.getElementById('kpiTotalRooms'), data.total_rooms ?? 0);
    animateCounter(document.getElementById('kpiAvailableRooms'), data.available_rooms ?? 0);
    animateCounter(document.getElementById('kpiOccupiedRooms'), data.occupied_rooms ?? 0);
    animateCounter(document.getElementById('kpiCustomers'), data.total_customers ?? 0);
    animateCounter(document.getElementById('kpiReservations'), data.total_reservations ?? 0);
    animateCounter(document.getElementById('kpiRevenue'), data.realized_revenue ?? data.total_revenue, true);
    const occSub = document.getElementById('kpiOccupancySub');
    if (occSub) occSub.textContent = `Occupancy: ${data.occupancy_rate ?? 0}% (${data.operational_rooms ?? 0} operational)`;
    const revSub = document.getElementById('kpiRevenueSub');
    if (revSub) revSub.textContent = `Confirmed: ${fmtCurrency(data.confirmed_booking_value)} | Total: ${fmtCurrency(data.total_booking_value)}`;
    renderDashboardCharts(data);

    const recBody = document.getElementById('recentReservationsBody');
    recBody.innerHTML = data.recent_reservations.length
      ? data.recent_reservations
          .map(
            (r) => `<tr>
              <td>#${r.res_id}</td>
              <td>${escapeHtml(r.customer_name)}</td>
              <td>${r.room_no} (${escapeHtml(r.type_name)})</td>
              <td>${r.check_in} → ${r.check_out}</td>
              <td>${fmtCurrency(r.total_bill)}</td>
              <td>${badgeHtml(r.status)}</td>
            </tr>`
          )
          .join('')
      : '<tr><td colspan="6">No reservations found.</td></tr>';

    const occBody = document.getElementById('occupancyByTypeBody');
    occBody.innerHTML = data.occupancy_by_type
      .map(
        (o) => `<tr>
          <td>${escapeHtml(o.type_name)}</td>
          <td>${o.total_rooms}</td>
          <td>${o.available_rooms}</td>
          <td>${o.occupied_rooms}</td>
          <td>${o.maintenance_rooms}</td>
        </tr>`
      )
      .join('');

    const revBody = document.getElementById('dashboardRevenueByTypeBody');
    if (revBody && Array.isArray(data.revenue_by_type)) {
      revBody.innerHTML = data.revenue_by_type
        .map(
          (r) => `<tr>
            <td>${escapeHtml(r.type_name)}</td>
            <td>${r.total_reservations}</td>
            <td><strong>${fmtCurrency(r.realized_revenue ?? r.revenue)}</strong></td>
            <td>${fmtCurrency(r.confirmed_booking_value)}</td>
            <td>${fmtCurrency(r.total_booking_value ?? r.revenue)}</td>
          </tr>`
        )
        .join('');
    }
  }

  async function loadRoomTypes() {
    state.roomTypes = await HotelAPI.getRoomTypes();
    const opts = state.roomTypes
      .map((t) => `<option value="${t.type_id}">${escapeHtml(t.type_name)} (${fmtCurrency(t.price_per_night)}/night)</option>`)
      .join('');
    document.getElementById('newRoomType').innerHTML = opts;
    document.getElementById('roomFilterType').innerHTML = '<option value="">All Types</option>' + opts;
    document.getElementById('resRoomType').innerHTML = '<option value="">All Room Types</option>' + opts;
  }

  async function loadRooms(params = {}) {
    state.rooms = await HotelAPI.getRooms(params);
    renderRoomsTable(state.rooms);
    populateReservationRoomSelect(state.rooms);
  }

  function renderRoomsTable(rooms) {
    const tbody = document.getElementById('roomsTableBody');
    tbody.innerHTML = rooms.length
      ? rooms
          .map(
            (r) => `<tr>
              <td><strong>${r.room_no}</strong></td>
              <td>${escapeHtml(r.type_name)}</td>
              <td>Floor ${r.floor}</td>
              <td>${fmtCurrency(r.price_per_night)}</td>
              <td>${badgeHtml(r.status)}</td>
              <td>
                <select class="room-status-select" data-room="${r.room_no}" data-prev-status="${escapeHtml(r.status)}" aria-label="Status for room ${r.room_no}">
                  <option value="Available" ${r.status === 'Available' ? 'selected' : ''}>Available</option>
                  <option value="Occupied" ${r.status === 'Occupied' ? 'selected' : ''}>Occupied</option>
                  <option value="Maintenance" ${r.status === 'Maintenance' ? 'selected' : ''}>Maintenance</option>
                </select>
              </td>
            </tr>`
          )
          .join('')
      : '<tr><td colspan="6">No matching rooms found.</td></tr>';

    tbody.querySelectorAll('.room-status-select').forEach((sel) => {
      sel.addEventListener('change', async (e) => {
        const prevStatus = e.target.dataset.prevStatus || 'Available';
        try {
          await HotelAPI.updateRoomStatus(e.target.dataset.room, e.target.value);
          showToast(`Room ${e.target.dataset.room} updated to ${e.target.value}`);
          await refreshAll();
        } catch (err) {
          e.target.value = prevStatus;
          showToast(err.message, 'error');
        }
      });
    });
  }

  function populateReservationRoomSelect(rooms) {
    const sel = document.getElementById('resRoom');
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
      : '<option value="">No rooms available for selected criteria</option>';
    updateReservationEstimate();
  }

  async function loadCustomers(search = '') {
    state.customers = await HotelAPI.getCustomers(search);
    const tbody = document.getElementById('customersTableBody');
    tbody.innerHTML = state.customers.length
      ? state.customers
          .map((c) => {
            const initials = escapeHtml(
              (c.name || 'G')
                .split(/\s+/)
                .slice(0, 2)
                .map((p) => p[0]?.toUpperCase() || '')
                .join('')
            );
            return `<tr>
              <td>#${c.customer_id}</td>
              <td><div class="cust-cell"><span class="cust-avatar">${initials}</span><strong>${escapeHtml(c.name)}</strong></div></td>
              <td>${escapeHtml(c.phone)}</td>
              <td>${escapeHtml(c.email)}</td>
              <td>${c.total_reservations}</td>
              <td>
                <button class="btn btn-sm btn-outline edit-cust-btn" data-id="${c.customer_id}">Edit</button>
                <button class="btn btn-sm btn-outline hist-cust-btn" data-id="${c.customer_id}">History</button>
              </td>
            </tr>`;
          })
          .join('')
      : '<tr><td colspan="6">No customers found.</td></tr>';

    if (!search) {
      document.getElementById('resCustomer').innerHTML = state.customers
        .map((c) => `<option value="${c.customer_id}">${escapeHtml(c.name)} (${escapeHtml(c.phone)})</option>`)
        .join('');
    }

    tbody.querySelectorAll('.edit-cust-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cust = state.customers.find((c) => c.customer_id === Number(btn.dataset.id));
        if (!cust) return;
        document.getElementById('editCustomerId').value = cust.customer_id;
        document.getElementById('custName').value = cust.name;
        document.getElementById('custPhone').value = cust.phone;
        document.getElementById('custEmail').value = cust.email;
        document.getElementById('customerFormTitle').textContent = `Edit Customer #${cust.customer_id}`;
        document.getElementById('saveCustomerBtn').textContent = 'Update Customer';
        document.getElementById('cancelEditCustomerBtn').classList.remove('hidden');
      });
    });

    tbody.querySelectorAll('.hist-cust-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const detail = await HotelAPI.getCustomerById(btn.dataset.id);
          const rows = detail.reservations.length
            ? `<table><thead><tr><th>Res ID</th><th>Room</th><th>Dates</th><th>Bill</th><th>Status</th></tr></thead><tbody>` +
              detail.reservations
                .map(
                  (r) => `<tr>
                    <td>#${r.res_id}</td>
                    <td>${r.room_no} (${escapeHtml(r.type_name)})</td>
                    <td>${r.check_in} → ${r.check_out}</td>
                    <td>${fmtCurrency(r.total_bill)}</td>
                    <td>${badgeHtml(r.status)}</td>
                  </tr>`
                )
                .join('') +
              '</tbody></table>'
            : '<p>No reservations yet for this customer.</p>';
          openModal(`${detail.name} — Booking History`, rows);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  async function loadReservations() {
    const status = document.getElementById('resStatusFilter').value;
    const monthOnly = document.getElementById('resCurrentMonthFilter').checked;
    const params = {};
    if (status) params.status = status;
    if (monthOnly) params.month = 'current';

    const rows = await HotelAPI.getReservations(params);
    const tbody = document.getElementById('reservationsTableBody');
    tbody.innerHTML = rows.length
      ? rows
          .map(
            (r) => `<tr>
              <td>#${r.res_id}</td>
              <td>${escapeHtml(r.customer_name)}</td>
              <td>${r.room_no} (${escapeHtml(r.type_name)})</td>
              <td>${r.check_in}</td>
              <td>${r.check_out}</td>
              <td>${r.total_nights}</td>
              <td>${fmtCurrency(r.total_bill)}</td>
              <td>${badgeHtml(r.status)}</td>
              <td>
                <div class="action-btn-group">
                  ${
                    r.status === 'Confirmed'
                      ? `<button class="btn btn-sm btn-success checkin-res-btn" data-id="${r.res_id}">Check In</button>
                         <button class="btn btn-sm btn-danger cancel-res-btn" data-id="${r.res_id}">Cancel</button>`
                      : r.status === 'CheckedIn'
                        ? `<button class="btn btn-sm btn-primary checkout-res-btn" data-id="${r.res_id}">Check Out</button>`
                        : '—'
                  }
                </div>
              </td>
            </tr>`
          )
          .join('')
      : '<tr><td colspan="9">No reservations match the filter.</td></tr>';

    tbody.querySelectorAll('.checkin-res-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await HotelAPI.checkInReservation(btn.dataset.id);
          showToast(`Reservation #${btn.dataset.id} checked in`);
          await refreshAll();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    tbody.querySelectorAll('.checkout-res-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await HotelAPI.checkOutReservation(btn.dataset.id);
          showToast(`Reservation #${btn.dataset.id} checked out`);
          await refreshAll();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    tbody.querySelectorAll('.cancel-res-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!window.confirm(`Are you sure you want to cancel Reservation #${btn.dataset.id}?`)) {
          return;
        }
        try {
          await HotelAPI.cancelReservation(btn.dataset.id);
          showToast(`Reservation #${btn.dataset.id} cancelled`);
          await refreshAll();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  async function loadBilling(filterText = '') {
    if (!filterText) {
      state.billing = await HotelAPI.getBillingList();
    }
    const q = filterText.trim().toLowerCase();
    const list = q
      ? state.billing.filter(
          (b) => b.customer_name.toLowerCase().includes(q) || String(b.room_no).includes(q)
        )
      : state.billing;

    const tbody = document.getElementById('billingTableBody');
    tbody.innerHTML = list.length
      ? list
          .map(
            (b) => `<tr>
              <td>#${b.res_id}</td>
              <td>${escapeHtml(b.customer_name)}</td>
              <td>${b.room_no}</td>
              <td>${escapeHtml(b.type_name)}</td>
              <td>${b.check_in}</td>
              <td>${b.check_out}</td>
              <td>${b.total_nights}</td>
              <td>${fmtCurrency(b.price_per_night)}</td>
              <td><strong>${
                b.reservation_status === 'Cancelled'
                  ? `<span style="color:var(--muted);text-decoration:line-through;">${fmtCurrency(b.total_bill)}</span> (Void)`
                  : fmtCurrency(b.total_bill)
              }</strong></td>
              <td>${badgeHtml(b.reservation_status)}</td>
              <td><button class="btn btn-sm btn-outline view-invoice-btn" data-id="${b.res_id}">View</button></td>
            </tr>`
          )
          .join('')
      : '<tr><td colspan="11">No billing records found.</td></tr>';

    tbody.querySelectorAll('.view-invoice-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const b = state.billing.find((item) => item.res_id === Number(btn.dataset.id));
        if (!b) return;
        openModal(
          `Invoice — Reservation #${b.res_id}`,
          `<div style="display:grid;gap:10px;font-size:14px;">
            <div><strong>Guest:</strong> ${escapeHtml(b.customer_name)} (${escapeHtml(b.phone)})</div>
            <div><strong>Email:</strong> ${escapeHtml(b.email)}</div>
            <div><strong>Room:</strong> #${b.room_no} — ${escapeHtml(b.type_name)}</div>
            <div><strong>Stay:</strong> ${b.check_in} to ${b.check_out} (${b.total_nights} night(s))</div>
            <div><strong>Rate per Night:</strong> ${fmtCurrency(b.price_per_night)}</div>
            <div style="font-size:18px;padding-top:8px;border-top:1px solid #e2e8f0;">
              <strong>Total Bill:</strong> ${fmtCurrency(b.total_bill)}
            </div>
            <div><strong>Status:</strong> ${badgeHtml(b.reservation_status)}</div>
            <div class="no-print" style="margin-top:8px;">
              <button type="button" class="btn btn-primary" onclick="window.print()">Print Invoice</button>
            </div>
          </div>`
        );
      });
    });
  }

  function updateReservationEstimate() {
    const checkIn = document.getElementById('resCheckIn').value;
    const checkOut = document.getElementById('resCheckOut').value;
    const sel = document.getElementById('resRoom');
    const opt = sel.options[sel.selectedIndex];
    const box = document.getElementById('resEstimateBox');

    if (!checkIn || !checkOut || !opt || !opt.dataset.price || checkOut <= checkIn) {
      box.classList.add('hidden');
      return;
    }
    const nights = Math.round((new Date(checkOut) - new Date(checkIn)) / 86400000);
    const total = nights * Number(opt.dataset.price);
    box.textContent = `Estimated Stay: ${nights} night(s) × ${fmtCurrency(opt.dataset.price)} = ${fmtCurrency(total)}`;
    box.classList.remove('hidden');
  }

  function openModal(title, html) {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = html;
    document.getElementById('modalOverlay').classList.remove('hidden');
  }

  function setLoading(active) {
    const bar = document.getElementById('loadingBar');
    if (bar) bar.classList.toggle('hidden', !active);
  }

  async function loadDbHealth() {
    const mysqlPill = document.getElementById('mysqlHealthPill');
    const mongoPill = document.getElementById('mongoHealthPill');
    if (!mysqlPill || !mongoPill) return;
    try {
      const health = await HotelAPI.healthDatabases();
      const myOk = health.mysql?.status === 'connected';
      const mgOk = health.mongodb?.status === 'connected';
      mysqlPill.textContent = myOk
        ? `MySQL: Connected (${health.mysql.database})`
        : `MySQL: Unavailable (${health.mysql?.error || 'offline'})`;
      mysqlPill.className = `db-status-pill ${myOk ? 'connected' : 'unavailable'}`;

      mongoPill.textContent = mgOk
        ? `MongoDB: Connected (${health.mongodb.database})`
        : `MongoDB: Unavailable`;
      mongoPill.className = `db-status-pill ${mgOk ? 'connected' : 'unavailable'}`;
    } catch (err) {
      mysqlPill.textContent = 'MySQL: Check failed';
      mysqlPill.className = 'db-status-pill unavailable';
      mongoPill.textContent = 'MongoDB: Check failed';
      mongoPill.className = 'db-status-pill unavailable';
    }
  }

  function renderDbOpCards(containerId, operations) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = operations
      .map(
        (op) => `<div class="db-op-card" data-op-id="${escapeHtml(op.id)}">
          <div class="db-op-header">
            <div>
              <div class="db-op-category">${escapeHtml(op.category)}</div>
              <div class="db-op-title">${escapeHtml(op.name)}</div>
            </div>
            <button type="button" class="btn btn-sm btn-primary run-db-op-btn" data-op-id="${escapeHtml(op.id)}">Run</button>
          </div>
          <div class="db-op-purpose">${escapeHtml(op.purpose)}</div>
          <pre class="db-op-query">${escapeHtml(op.query)}</pre>
          <div class="db-op-status hidden" id="op-status-${escapeHtml(op.id)}"></div>
          <pre class="db-op-result hidden" id="op-result-${escapeHtml(op.id)}"></pre>
        </div>`
      )
      .join('');

    container.querySelectorAll('.run-db-op-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const opId = btn.dataset.opId;
        const statusEl = document.getElementById(`op-status-${opId}`);
        const resultEl = document.getElementById(`op-result-${opId}`);
        btn.disabled = true;
        btn.textContent = 'Running...';
        try {
          const out = await HotelAPI.executeDbOperation(opId);
          statusEl.textContent = `Success (${out.duration_ms} ms): ${out.message}`;
          statusEl.className = 'db-op-status success';
          resultEl.textContent = JSON.stringify(out.result, null, 2);
          resultEl.classList.remove('hidden');
          if (opId.startsWith('mongo_')) {
            loadServiceRequests().catch(() => {});
          }
        } catch (err) {
          statusEl.textContent = `Failed: ${err.message}`;
          statusEl.className = 'db-op-status error';
          resultEl.classList.add('hidden');
        } finally {
          btn.disabled = false;
          btn.textContent = 'Run';
        }
      });
    });
  }

  async function loadDbOperationsCatalog() {
    try {
      const catalog = await HotelAPI.getDbOperationsCatalog();
      renderDbOpCards('mysqlOpsContainer', catalog.mysql || []);
      renderDbOpCards('mongoOpsContainer', catalog.mongodb || []);
    } catch (err) {
      showToast(`Failed to load DBMS operations catalog: ${err.message}`, 'error');
    }
  }

  async function loadServiceRequests() {
    const tbody = document.getElementById('serviceRequestsTableBody');
    if (!tbody) return;
    const status = document.getElementById('srStatusFilter')?.value || '';
    const params = status ? { status } : {};
    try {
      const rows = await HotelAPI.getServiceRequests(params);
      tbody.innerHTML = rows.length
        ? rows
            .map(
              (sr) => `<tr>
                <td><strong>${escapeHtml(sr.request_id)}</strong></td>
                <td>Res #${sr.reservation_id} / Room ${sr.room_no}</td>
                <td>${escapeHtml(sr.category)}</td>
                <td>${escapeHtml(sr.description)}</td>
                <td>${escapeHtml(sr.priority)}</td>
                <td>
                  <select class="sr-status-select" data-id="${escapeHtml(sr.request_id)}" aria-label="Status for ${escapeHtml(sr.request_id)}">
                    <option value="Pending" ${sr.status === 'Pending' ? 'selected' : ''}>Pending</option>
                    <option value="In Progress" ${sr.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                    <option value="Completed" ${sr.status === 'Completed' ? 'selected' : ''}>Completed</option>
                    <option value="Cancelled" ${sr.status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
                  </select>
                </td>
                <td>
                  <button type="button" class="btn btn-sm btn-danger delete-sr-btn" data-id="${escapeHtml(sr.request_id)}">Delete</button>
                </td>
              </tr>`
            )
            .join('')
        : '<tr><td colspan="7">No service requests found.</td></tr>';

      tbody.querySelectorAll('.sr-status-select').forEach((sel) => {
        sel.addEventListener('change', async (e) => {
          try {
            await HotelAPI.updateServiceRequest(e.target.dataset.id, { status: e.target.value });
            showToast(`Service request ${e.target.dataset.id} updated to ${e.target.value}`);
            await loadServiceRequests();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });

      tbody.querySelectorAll('.delete-sr-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!window.confirm(`Delete service request ${btn.dataset.id}?`)) return;
          try {
            await HotelAPI.deleteServiceRequest(btn.dataset.id);
            showToast(`Service request ${btn.dataset.id} deleted`);
            await loadServiceRequests();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="7">MongoDB unavailable: ${escapeHtml(err.message)}</td></tr>`;
    }
  }

  async function refreshAll() {
    const banner = document.getElementById('alertBanner');
    const badge = document.getElementById('dbStatusBadge');
    setLoading(true);
    loadDbHealth();
    loadServiceRequests();
    try {
      await loadRoomTypes();
      await Promise.all([
        loadDashboard(),
        loadRooms(),
        loadCustomers(),
        loadReservations(),
        loadBilling()
      ]);
      banner.classList.add('hidden');
      badge.classList.remove('offline');
    } catch (err) {
      badge.classList.add('offline');
      banner.textContent = `Database / API Notice: ${err.message}`;
      banner.classList.remove('hidden');
    } finally {
      setLoading(false);
    }
  }

  function bindEvents() {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchSection(btn.dataset.section));
    });

    document.getElementById('mobileMenuBtn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.toggle('open');
    });

    const collapseBtn = document.getElementById('sidebarCollapseBtn');
    if (collapseBtn) {
      collapseBtn.addEventListener('click', () => {
        document.getElementById('sidebar').classList.toggle('collapsed');
      });
    }

    document.getElementById('quickBookBtn').addEventListener('click', () => switchSection('reservations'));
    document.getElementById('refreshBtn').addEventListener('click', refreshAll);
    document.getElementById('modalCloseBtn').addEventListener('click', () => {
      document.getElementById('modalOverlay').classList.add('hidden');
    });

    // Room forms & filters
    document.getElementById('addRoomForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await HotelAPI.createRoom({
          room_no: Number(document.getElementById('newRoomNo').value),
          type_id: Number(document.getElementById('newRoomType').value),
          floor: Number(document.getElementById('newRoomFloor').value),
          status: document.getElementById('newRoomStatus').value
        });
        showToast('Room added successfully');
        e.target.reset();
        await refreshAll();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    function applyRoomFilters() {
      const params = {};
      const typeId = document.getElementById('roomFilterType').value;
      const status = document.getElementById('roomFilterStatus').value;
      const search = document.getElementById('roomSearchInput').value.trim();
      if (typeId) params.type_id = typeId;
      if (status) params.status = status;
      if (search) params.search = search;
      loadRooms(params);
    }

    document.getElementById('roomFilterType').addEventListener('change', applyRoomFilters);
    document.getElementById('roomFilterStatus').addEventListener('change', applyRoomFilters);
    document.getElementById('roomSearchInput').addEventListener('input', applyRoomFilters);

    document.getElementById('checkRoomAvailBtn').addEventListener('click', async () => {
      const check_in = document.getElementById('availCheckIn').value;
      const check_out = document.getElementById('availCheckOut').value;
      const type_id = document.getElementById('roomFilterType').value;
      const search = document.getElementById('roomSearchInput').value.trim();
      try {
        const params = { check_in, check_out };
        if (type_id) params.type_id = type_id;
        if (search) params.search = search;
        await loadRooms(params);
        showToast('Showing rooms free for selected dates');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('resetRoomFilterBtn').addEventListener('click', () => {
      document.getElementById('roomSearchInput').value = '';
      document.getElementById('roomFilterType').value = '';
      document.getElementById('roomFilterStatus').value = '';
      document.getElementById('availCheckIn').value = '';
      document.getElementById('availCheckOut').value = '';
      loadRooms();
    });

    // Customer form & search
    document.getElementById('customerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const editId = document.getElementById('editCustomerId').value;
      const body = {
        name: document.getElementById('custName').value,
        phone: document.getElementById('custPhone').value,
        email: document.getElementById('custEmail').value
      };
      try {
        if (editId) {
          await HotelAPI.updateCustomer(editId, body);
          showToast('Customer updated');
        } else {
          await HotelAPI.createCustomer(body);
          showToast('Customer registered');
        }
        resetCustomerForm();
        await refreshAll();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    function resetCustomerForm() {
      document.getElementById('customerForm').reset();
      document.getElementById('editCustomerId').value = '';
      document.getElementById('customerFormTitle').textContent = 'Register Customer';
      document.getElementById('saveCustomerBtn').textContent = 'Register Customer';
      document.getElementById('cancelEditCustomerBtn').classList.add('hidden');
    }

    document.getElementById('cancelEditCustomerBtn').addEventListener('click', resetCustomerForm);
    document.getElementById('customerSearchInput').addEventListener('input', (e) => {
      loadCustomers(e.target.value);
    });

    // Reservation form & filters
    document.getElementById('resRoomType').addEventListener('change', () => {
      const typeId = Number(document.getElementById('resRoomType').value);
      const filtered = typeId ? state.rooms.filter((r) => r.type_id === typeId) : state.rooms;
      populateReservationRoomSelect(filtered);
    });

    document.getElementById('findFreeRoomsBtn').addEventListener('click', async () => {
      const check_in = document.getElementById('resCheckIn').value;
      const check_out = document.getElementById('resCheckOut').value;
      const type_id = document.getElementById('resRoomType').value;
      try {
        const params = { check_in, check_out };
        if (type_id) params.type_id = type_id;
        const free = await HotelAPI.getRooms(params);
        populateReservationRoomSelect(free);
        showToast(`${free.length} room(s) available for ${check_in} to ${check_out}`);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    ['resCustomer', 'resCheckIn', 'resCheckOut', 'resRoom'].forEach((id) => {
      document.getElementById(id).addEventListener('change', () => {
        updateReservationEstimate();
        updateReservationStepper();
      });
    });

    document.getElementById('reservationForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const created = await HotelAPI.createReservation({
          customer_id: Number(document.getElementById('resCustomer').value),
          room_no: Number(document.getElementById('resRoom').value),
          check_in: document.getElementById('resCheckIn').value,
          check_out: document.getElementById('resCheckOut').value
        });
        showToast(`Reservation #${created.res_id} confirmed! Total: ${fmtCurrency(created.total_bill)}`);
        e.target.reset();
        updateReservationEstimate();
        await refreshAll();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('resStatusFilter').addEventListener('change', loadReservations);
    document.getElementById('resCurrentMonthFilter').addEventListener('change', loadReservations);
    document.getElementById('billingSearchInput').addEventListener('input', (e) => {
      loadBilling(e.target.value);
    });

    const checkDbHealthBtn = document.getElementById('checkDbHealthBtn');
    if (checkDbHealthBtn) {
      checkDbHealthBtn.addEventListener('click', loadDbHealth);
    }

    const srStatusFilter = document.getElementById('srStatusFilter');
    if (srStatusFilter) {
      srStatusFilter.addEventListener('change', loadServiceRequests);
    }

    const srForm = document.getElementById('serviceRequestForm');
    if (srForm) {
      srForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const created = await HotelAPI.createServiceRequest({
            reservation_id: Number(document.getElementById('srReservationId').value),
            room_no: Number(document.getElementById('srRoomNo').value),
            category: document.getElementById('srCategory').value,
            priority: document.getElementById('srPriority').value,
            description: document.getElementById('srDescription').value
          });
          showToast(`Service request ${created.request_id} created in MongoDB`);
          document.getElementById('srDescription').value = '';
          await loadServiceRequests();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    if (typeof window.verifyOwnerSession === 'function') {
      const ok = await window.verifyOwnerSession();
      if (!ok) return;
    }
    initWelcomeBanner();
    initScrollReveal();
    bindEvents();
    updateReservationStepper();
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
    if (typeof loadDbOperationsCatalog === 'function') {
      loadDbOperationsCatalog();
    }
    refreshAll();
  });
})();
