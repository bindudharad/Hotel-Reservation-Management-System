const API_BASE = '/api';

async function apiRequest(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const payload = await res.json().catch(() => ({ success: false, message: 'Invalid JSON response' }));
  if (!res.ok || payload.success === false) {
    throw new Error(payload.message || `HTTP ${res.status}`);
  }
  return payload.data;
}

window.HotelAPI = {
  health: () => apiRequest('/health'),
  getDashboard: () => apiRequest('/dashboard'),
  getRoomTypes: () => apiRequest('/room-types'),
  getRooms: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/rooms${qs ? `?${qs}` : ''}`);
  },
  createRoom: (body) => apiRequest('/rooms', { method: 'POST', body: JSON.stringify(body) }),
  updateRoomStatus: (roomNo, status) =>
    apiRequest(`/rooms/${roomNo}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),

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
  cancelReservation: (id) =>
    apiRequest(`/reservations/${id}/cancel`, { method: 'PATCH' }),
  getReservationBill: (id) => apiRequest(`/reservations/${id}/bill`),

  getBillingList: () => apiRequest('/billing'),
  getReports: () => apiRequest('/reports')
};
