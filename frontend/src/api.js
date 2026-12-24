// ============================================================
// api.js - all calls from React frontend to Node backend.
// Every function returns JSON data, or throws an Error with
// the backend's message so the UI can show it to the user.
// API base path (Vite proxy forwards /api to :5000)
// ============================================================
const BASE = '/api'; // relative path, vite.config.js proxy sends it to backend

function token() { return localStorage.getItem('hc_token'); } // login token saved after login (only token in localStorage, NOT data)

async function request(method, path, body) { // one helper used by every API call below
  const res = await fetch(BASE + path, {     // call backend
    method,                                  // GET / POST / PATCH
    headers: {                               // tell backend we send JSON + who we are
      'Content-Type': 'application/json',
      ...(token() ? { Authorization: 'Bearer ' + token() } : {}) // attach token if logged in
    },
    body: body ? JSON.stringify(body) : undefined // convert JS object to JSON text
  });
  const data = await res.json().catch(() => ({})); // read JSON reply (empty object if none)
  if (!res.ok) throw new Error(data.error || 'Request failed'); // backend error -> throw for UI to show
  return data;                               // success: return data to component
}

export const api = {                         // named functions components import as api.login(...) etc.
  login: (email, password) => request('POST', '/auth/login', { email, password }),       // login
  register: (payload) => request('POST', '/auth/register', payload),                      // new student account
  me: () => request('GET', '/auth/me'),                                                   // check saved token
  staff: () => request('GET', '/users/staff'),                                            // warden: staff list
  complaints: (filters = {}) => {                                                         // list with optional filters
    const q = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString(); // build ?status=..&search=..
    return request('GET', '/complaints' + (q ? '?' + q : ''));
  },
  createComplaint: (payload) => request('POST', '/complaints', payload),                  // raise complaint
  assign: (id, staff_id) => request('PATCH', `/complaints/${id}/assign`, { staff_id }),   // warden assigns
  setStatus: (id, status) => request('PATCH', `/complaints/${id}/status`, { status }),    // change lifecycle status
  feedback: (id, rating, comment) => request('POST', `/complaints/${id}/feedback`, { rating, comment }), // rate resolution
  notifications: () => request('GET', '/notifications'),                                  // bell panel data
  markRead: () => request('PATCH', '/notifications/read'),                                // clear unread badge
  stats: () => request('GET', '/stats')                                                   // analytics numbers
};
