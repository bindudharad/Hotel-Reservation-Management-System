const API_BASE = '/api';
const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
let cachedCsrfToken = '';

// Remove any legacy localStorage auth token if present
try {
  window.localStorage.removeItem('gs_auth_token');
} catch {
  // ignore storage restriction
}

function getCookie(name) {
  try {
    const parts = (document.cookie || '').split(';');
    for (const part of parts) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      if (part.slice(0, idx).trim() === name) {
        return decodeURIComponent(part.slice(idx + 1).trim());
      }
    }
  } catch {
    // ignore cookie parsing errors
  }
  return '';
}

function getCsrfToken() {
  return getCookie('gs_csrf') || cachedCsrfToken || '';
}

async function apiRequest(path, options = {}) {
  const method = String(options.method || 'GET').toUpperCase();
  const csrf = STATE_CHANGING_METHODS.has(method) ? getCsrfToken() : '';
  const headers = {
    'Content-Type': 'application/json',
    ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
    ...(options.headers || {})
  };

  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'same-origin',
    ...options,
    method,
    headers
  });

  const payload = await res.json().catch(() => ({ success: false, message: 'Invalid JSON response' }));
  if (!res.ok || payload.success === false) {
    const err = new Error(payload.message || `HTTP ${res.status}`);
    err.status = res.status;
    if (res.status === 401) {
      cachedCsrfToken = '';
    }
    throw err;
  }
  if (payload.data && payload.data.csrfToken) {
    cachedCsrfToken = payload.data.csrfToken;
  }
  return payload.data;
}

window.HotelAPI = {
  getCsrfToken,

  // Authentication & Session (HTTP-only cookie + CSRF)
  getDemoAutofill: () => apiRequest('/auth/demo-autofill'),
  login: (body) => apiRequest('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body) => apiRequest('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  logout: async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      cachedCsrfToken = '';
    }
  },
  me: () => apiRequest('/auth/me'),

  // Public Room Browsing & Overview
  health: () => apiRequest('/health'),
  getPublicOverview: () => apiRequest('/public/overview'),
  getRoomTypes: () => apiRequest('/room-types'),
  getRooms: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/rooms${qs ? `?${qs}` : ''}`);
  },

  // Owner Portal APIs
  healthDatabases: () => apiRequest('/health/databases'),
  getDashboard: () => apiRequest('/dashboard'),
  createRoom: (body) => apiRequest('/rooms', { method: 'POST', body: JSON.stringify(body) }),
  updateRoom: (roomNo, body) =>
    apiRequest(`/rooms/${roomNo}`, { method: 'PUT', body: JSON.stringify(body) }),
  updateRoomStatus: (roomNo, status) =>
    apiRequest(`/rooms/${roomNo}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  updateRoomTypePrice: (typeId, price_per_night) =>
    apiRequest(`/room-types/${typeId}`, { method: 'PATCH', body: JSON.stringify({ price_per_night }) }),

  getCustomers: (search = '') =>
    apiRequest(`/customers${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  getCustomerById: (id) => apiRequest(`/customers/${id}`),
  createCustomer: (body) => apiRequest('/customers', { method: 'POST', body: JSON.stringify(body) }),
  updateCustomer: (id, body) =>
    apiRequest(`/customers/${id}`, { method: 'PUT', body: JSON.stringify(body) }),

  getReservations: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/reservations${qs ? `?${qs}` : ''}`);
  },
  createReservation: (body) =>
    apiRequest('/reservations', { method: 'POST', body: JSON.stringify(body) }),
  checkInReservation: (id) =>
    apiRequest(`/reservations/${id}/check-in`, { method: 'PATCH' }),
  checkOutReservation: (id) =>
    apiRequest(`/reservations/${id}/check-out`, { method: 'PATCH' }),
  cancelReservation: (id) =>
    apiRequest(`/reservations/${id}/cancel`, { method: 'PATCH' }),
  getReservationBill: (id) => apiRequest(`/reservations/${id}/bill`),

  getBillingList: () => apiRequest('/billing'),
  getReports: () => apiRequest('/reports'),

  // Owner MongoDB Service Requests
  getServiceRequests: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/service-requests${qs ? `?${qs}` : ''}`);
  },
  createServiceRequest: (body) =>
    apiRequest('/service-requests', { method: 'POST', body: JSON.stringify(body) }),
  updateServiceRequest: (requestId, body) =>
    apiRequest(`/service-requests/${encodeURIComponent(requestId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body)
    }),
  deleteServiceRequest: (requestId) =>
    apiRequest(`/service-requests/${encodeURIComponent(requestId)}`, { method: 'DELETE' }),

  // Owner Predefined DBMS Operations
  getDbOperationsCatalog: () => apiRequest('/db-operations/catalog'),
  executeDbOperation: (operationId) =>
    apiRequest('/db-operations/execute', {
      method: 'POST',
      body: JSON.stringify({ operationId })
    }),

  // Customer Portal APIs (Strictly Scoped to Authenticated Customer)
  customer: {
    getDashboard: () => apiRequest('/customer/dashboard'),
    getReservations: () => apiRequest('/customer/reservations'),
    createReservation: (body) =>
      apiRequest('/customer/reservations', { method: 'POST', body: JSON.stringify(body) }),
    cancelReservation: (id) =>
      apiRequest(`/customer/reservations/${id}/cancel`, { method: 'PATCH' }),
    getInvoices: () => apiRequest('/customer/invoices'),
    getInvoiceById: (id) => apiRequest(`/customer/invoices/${id}`),
    getProfile: () => apiRequest('/customer/profile'),
    updateProfile: (body) =>
      apiRequest('/customer/profile', { method: 'PUT', body: JSON.stringify(body) }),
    getServiceRequests: () => apiRequest('/customer/service-requests'),
    createServiceRequest: (body) =>
      apiRequest('/customer/service-requests', { method: 'POST', body: JSON.stringify(body) })
  }
};
