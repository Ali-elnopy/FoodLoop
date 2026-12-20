const BASE = import.meta.env.VITE_API_URL || '';
const KEY = 'foodloop.session';

export const session = {
  load() {
    try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; }
  },
  save(s) { sessionStorage.setItem(KEY, JSON.stringify(s)); },
  clear() { sessionStorage.removeItem(KEY); },
};

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

export class ApiError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors || [];
  }
}

async function request(method, path, body) {
  const s = session.load();
  const headers = {};
  if (s?.token) headers.Authorization = `Bearer ${s.token}`;
  let payload;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }

  let res;
  try {
    res = await fetch(`${BASE}${path}`, { method, headers, body: payload });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && path !== '/api/auth/login') onUnauthorized();
    throw new ApiError(res.status, json?.message || 'Something went wrong', json?.errors);
  }
  return json.data;
}

export const api = {
  login: (email, password) => request('POST', '/api/auth/login', { email, password }),
  donations: (params = {}) => request('GET', `/api/donations?${new URLSearchParams(params)}`),
  donation: (id) => request('GET', `/api/donations/${id}`),
  donationImage: (id) => request('GET', `/api/donations/${id}/image`),
  createDonation: (formData) => request('POST', '/api/donations', formData),
  cancelDonation: (id) => request('PATCH', `/api/donations/${id}/status`, { status: 'CANCELLED' }),
  requests: (params = {}) => request('GET', `/api/requests?${new URLSearchParams(params)}`),
  createRequest: (donationId) => request('POST', '/api/requests', { donationId }),
  requestAction: (id, action) => request('PATCH', `/api/requests/${id}/${action}`),
  overview: () => request('GET', '/api/dashboard/overview'),
  predict: (donationId) => request('POST', '/api/predictions', { donationId }),
  donationPredictions: (id) => request('GET', `/api/donations/${id}/predictions`),
  allPredictions: () => request('GET', '/api/predictions'),
};
