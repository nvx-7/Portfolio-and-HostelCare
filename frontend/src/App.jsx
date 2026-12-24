// ============================================================
// App.jsx - HostelCare React frontend (single-page app)
// Team: Rihaan Dambal (01FE26BCS707) + Naveed Kunnur (01FE26BCS710) + Amogh Jaligidad (01FE26BCS709)
// Stack: React (this file) -> Node/Express API -> MySQL database
// TEACHER ASKS TO CHANGE? Search in this file.
// ============================================================
import { useEffect, useState } from 'react'; // React hooks: useState = memory, useEffect = run on load/change
import { api } from './api.js';              // backend API functions

// complaint categories shown in dropdown (must match backend + DB ENUM)
const CATEGORIES = ['Plumbing', 'Electrical', 'Furniture', 'Cleaning', 'Internet', 'Food', 'Security', 'Other'];
// priority levels shown in dropdown
const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
// status lifecycle order shown in tracking timeline
const LIFECYCLE = ['Submitted', 'Assigned', 'In Progress', 'Resolved', 'Closed'];
// demo login accounts (must exist in database seed.sql)
const DEMO = [
  { label: 'Student', email: 'student@hostelcare.in', password: 'student123' },
  { label: 'Warden', email: 'warden@hostelcare.in', password: 'warden123' },
  { label: 'Staff', email: 'staff@hostelcare.in', password: 'staff123' }
];

export default function App() {              // main component: everything on screen
  const [user, setUser] = useState(null);    // logged-in user, null = show login page
  const [complaints, setComplaints] = useState([]); // complaint list from backend
  const [staff, setStaff] = useState([]);    // staff list (warden only)
  const [notifs, setNotifs] = useState({ notifications: [], unread: 0 }); // bell panel data
  const [stats, setStats] = useState(null);  // analytics data
  const [view, setView] = useState('dashboard'); // which screen: dashboard / raise / analytics
  const [filters, setFilters] = useState({ status: '', category: '', search: '' }); // list filters
  const [error, setError] = useState('');    // error message shown in red box
  const [toast, setToast] = useState('');    // success message shown briefly

  function showToast(msg) { setToast(msg); setTimeout(() => setToast(''), 3000); } // show then auto-hide after 3s

  async function loadAll() {                 // refresh all data from backend
    try {
      const [c, n, s] = await Promise.all([api.complaints(filters), api.notifications(), api.stats()]); // parallel calls
      setComplaints(c.complaints); setNotifs(n); setStats(s); // save results into state (screen re-draws)
      if (user && user.role === 'warden') setStaff((await api.staff()).staff); // warden also needs staff list
    } catch (e) { setError(e.message); }     // show backend error if any
  }

  useEffect(() => {                          // runs once when page first loads
    if (localStorage.getItem('hc_token')) {   // token saved from previous login?
      api.me().then(d => setUser(d.user)).catch(() => localStorage.removeItem('hc_token')); // restore session or clear bad token
    }
  }, []);                                    // [] = run only once

  useEffect(() => { if (user) loadAll(); }, [user, filters]); // reload when user logs in or filters change

  function onLogin(data) {                   // called by Login component after success
    localStorage.setItem('hc_token', data.token); // save token (only token stored, data lives in MySQL)
    setUser(data.user); setError('');        // set user -> dashboard appears
  }
  function logout() { localStorage.removeItem('hc_token'); setUser(null); setComplaints([]); } // clear session

  if (!user) return <Login onLogin={onLogin} />; // not logged in -> login/register screen

  return (                                   // logged in -> full app layout
    <div className="layout">
      <aside className="sidebar">            {/* left navigation bar */}
        <h1>🏨 HostelCare</h1>               {/* app name */}
        <p className="muted">{user.name}<br />{user.role}{user.room_no ? ` · Room ${user.room_no}` : ''}</p>
        <button onClick={() => setView('dashboard')}>📋 Complaints</button>
        {user.role === 'student' && <button onClick={() => setView('raise')}>➕ Raise Complaint</button>} {/* students only */}
        <button onClick={() => setView('analytics')}>📊 Analytics</button>
        <button onClick={logout}>🚪 Logout</button>
        <p className="credit">Rihaan Dambal 01FE26BCS707<br />Naveed Kunnur 01FE26BCS710<br />Amogh Jaligidad 01FE26BCS709<br />SE [26ECSC204] · Dr. Sharada K S</p>
      </aside>
      <main className="main">
        <header className="topbar">
          <h2>{view === 'dashboard' ? 'Complaints' : view === 'raise' ? 'Raise a Complaint' : 'Analytics'}</h2>
          <Bell notifs={notifs} refresh={loadAll} /> {/* notification bell with unread badge */}
        </header>
        {error && <div className="error">{error}</div>}   {/* red error box */}
        {toast && <div className="toast">{toast}</div>}   {/* green success toast */}
        {view === 'raise' && <RaiseForm user={user} done={() => { setView('dashboard'); loadAll(); showToast('Complaint submitted'); }} setError={setError} />}
        {view === 'analytics' && <Analytics stats={stats} />}
        {view === 'dashboard' && (
          <>
            <Filters filters={filters} setFilters={setFilters} /> {/* search + status/category filter */}
            {complaints.length === 0 && <p className="muted">No complaints found.</p>}
            {complaints.map(c => (           // one card per complaint
              <ComplaintCard key={c.id} c={c} user={user} staff={staff} refresh={loadAll} showToast={showToast} setError={setError} />
            ))}
          </>
        )}
      </main>
    </div>
  );
}

// ---------- Login / Register screen ----------
function Login({ onLogin }) {
  const [mode, setMode] = useState('login'); // login or register tab
  const [form, setForm] = useState({ name: '', email: '', password: '', room_no: '' }); // form fields
  const [error, setError] = useState('');
  const set = k => e => setForm({ ...form, [k]: e.target.value }); // update one field as user types

  async function submit(e) {                 // form submit handler
    e.preventDefault(); setError('');        // stop page reload, clear old error
    try {
      const data = mode === 'login'          // login or register API call
        ? await api.login(form.email, form.password)
        : await api.register({ name: form.name, email: form.email, password: form.password, room_no: Number(form.room_no) || null });
      onLogin(data);                         // hand token+user to App
    } catch (err) { setError(err.message); } // show backend validation error
  }
  async function demo(d) {                   // one-tap demo login buttons
    try { onLogin(await api.login(d.email, d.password)); } catch (err) { setError(err.message); }
  }
  return (
    <div className="auth-wrap"><div className="auth-card">
      <h1>🏨 HostelCare</h1>
      <p className="muted">Hostel Complaint Management System<br />React + Node.js + MySQL</p>
      <div className="tabs">
        <button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Login</button>
        <button className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>Register</button>
      </div>
      {error && <div className="error">{error}</div>}
      <form onSubmit={submit}>
        {mode === 'register' && <input placeholder="Full name" value={form.name} onChange={set('name')} required />}
        <input type="email" placeholder="Email" value={form.email} onChange={set('email')} required />
        <input type="password" placeholder="Password (8-20 characters)" value={form.password} onChange={set('password')} required /> {/* password hint */}
        {mode === 'register' && <input type="number" placeholder="Room number (1-999)" value={form.room_no} onChange={set('room_no')} />}
        <button className="primary" type="submit">{mode === 'login' ? 'Login' : 'Create account'}</button>
      </form>
      <h4>Demo accounts (one tap)</h4>
      <div className="demo-row">{DEMO.map(d => <button key={d.label} onClick={() => demo(d)}>{d.label}</button>)}</div>
      <p className="muted small">Rihaan Dambal 01FE26BCS707 · Naveed Kunnur 01FE26BCS710 · Amogh Jaligidad 01FE26BCS709</p>
    </div></div>
  );
}

// ---------- Raise complaint form (student) ----------
function RaiseForm({ user, done, setError }) {
  const [form, setForm] = useState({ title: '', description: '', category: 'Plumbing', priority: 'Medium', room_no: user.room_no || '' });
  const set = k => e => setForm({ ...form, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault(); setError('');
    // frontend validation limits (backend checks again - never trust frontend only)
    if (form.title.length < 5 || form.title.length > 80) return setError('Title must be 5-80 characters');
    if (form.description.length < 10 || form.description.length > 500) return setError('Description must be 10-500 characters');
    try { await api.createComplaint({ ...form, room_no: Number(form.room_no) }); done(); }
    catch (err) { setError(err.message); }
  }
  return (
    <form className="card" onSubmit={submit}>
      <input placeholder="Title (5-80 characters)" value={form.title} onChange={set('title')} required />
      <textarea placeholder="Describe the problem (10-500 characters)" rows="4" value={form.description} onChange={set('description')} required />
      <div className="row">
        <select value={form.category} onChange={set('category')}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
        <select value={form.priority} onChange={set('priority')}>{PRIORITIES.map(p => <option key={p}>{p}</option>)}</select>
        <input type="number" placeholder="Room no" value={form.room_no} onChange={set('room_no')} required />
      </div>
      <button className="primary" type="submit">Submit Complaint</button>
    </form>
  );
}

// ---------- Search + filter bar ----------
function Filters({ filters, setFilters }) {
  const set = k => e => setFilters({ ...filters, [k]: e.target.value }); // any change reloads list via useEffect
  return (
    <div className="row filters">
      <input type="search" placeholder="Search title or HC code..." value={filters.search} onChange={set('search')} />
      <select value={filters.status} onChange={set('status')}>
        <option value="">All statuses</option>{[...LIFECYCLE, 'Reopened'].map(s => <option key={s}>{s}</option>)}
      </select>
      <select value={filters.category} onChange={set('category')}>
        <option value="">All categories</option>{CATEGORIES.map(c => <option key={c}>{c}</option>)}
      </select>
    </div>
  );
}

// ---------- One complaint card with timeline + actions ----------
function ComplaintCard({ c, user, staff, refresh, showToast, setError }) {
  const [staffId, setStaffId] = useState(''); // warden's selected staff
  const [rating, setRating] = useState(5);    // student feedback stars
  const step = LIFECYCLE.indexOf(c.status);   // position in lifecycle for timeline (-1 if Reopened)
  async function act(fn, msg) { try { await fn(); showToast(msg); refresh(); } catch (e) { setError(e.message); } } // run action, toast, reload
  return (
    <div className="card">
      <div className="card-head">
        <b>{c.code}</b><span className={'badge b-' + c.priority}>{c.priority}</span>
        <span className="badge">{c.category}</span><span className="badge status">{c.status}</span>
      </div>
      <h3>{c.title}</h3><p>{c.description}</p>
      <p className="muted small">Room {c.room_no} · by {c.student_name}{c.staff_name ? ` · assigned to ${c.staff_name}` : ''} · {new Date(c.created_at).toLocaleString()}</p>
      <div className="timeline">              {/* lifecycle dots: filled up to current status */}
        {LIFECYCLE.map((s, i) => <span key={s} className={i <= step ? 'dot done' : 'dot'} title={s}>{i <= step ? '●' : '○'} {s}</span>)}
        {c.status === 'Reopened' && <span className="dot reopened">● Reopened</span>}
      </div>
      <div className="row actions">
        {user.role === 'warden' && (          // warden: assign staff dropdown + button
          <>
            <select value={staffId} onChange={e => setStaffId(e.target.value)}>
              <option value="">Select staff...</option>{staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <button disabled={!staffId} onClick={() => act(() => api.assign(c.id, Number(staffId)), 'Assigned')}>Assign</button>
          </>
        )}
        {user.role === 'staff' && c.status === 'Assigned' && <button onClick={() => act(() => api.setStatus(c.id, 'In Progress'), 'Work started')}>Start Work</button>}
        {user.role === 'staff' && c.status === 'In Progress' && <button onClick={() => act(() => api.setStatus(c.id, 'Resolved'), 'Resolved')}>Mark Resolved</button>}
        {user.role === 'student' && c.status === 'Resolved' && ( // student: feedback + close/reopen
          <>
            <select value={rating} onChange={e => setRating(Number(e.target.value))}>{[5, 4, 3, 2, 1].map(r => <option key={r} value={r}>{r} ★</option>)}</select>
            <button onClick={() => act(() => api.feedback(c.id, rating, ''), 'Feedback saved')}>Give Feedback</button>
            <button onClick={() => act(() => api.setStatus(c.id, 'Closed'), 'Closed')}>Close</button>
            <button onClick={() => act(() => api.setStatus(c.id, 'Reopened'), 'Reopened')}>Reopen</button>
          </>
        )}
      </div>
    </div>
  );
}

// ---------- Notification bell ----------
function Bell({ notifs, refresh }) {
  const [open, setOpen] = useState(false);    // dropdown open/closed
  async function toggle() { setOpen(!open); if (!open && notifs.unread) { await api.markRead(); refresh(); } } // opening marks read
  return (
    <div className="bell">
      <button onClick={toggle}>🔔{notifs.unread > 0 && <span className="bell-badge">{notifs.unread}</span>}</button>
      {open && <div className="bell-panel">
        {notifs.notifications.length === 0 && <p className="muted">No notifications</p>}
        {notifs.notifications.map(n => <p key={n.id} className={n.is_read ? 'muted small' : 'small'}>{n.message}</p>)}
      </div>}
    </div>
  );
}

// ---------- Analytics: simple bar charts from /api/stats ----------
function Analytics({ stats }) {
  if (!stats) return <p className="muted">Loading...</p>;
  const bars = rows => {                      // draw one bar row per group, width relative to max
    const max = Math.max(1, ...rows.map(r => r.n));
    return rows.map(r => (
      <div key={r.status || r.category} className="bar-row">
        <span>{r.status || r.category}</span>
        <div className="bar"><div style={{ width: (r.n / max * 100) + '%' }} /></div><b>{r.n}</b>
      </div>));
  };
  return (
    <div className="card">
      <h3>Total complaints: {stats.total} · Average rating: {stats.avgRating || '-'} ★</h3>
      <h4>By Status</h4>{bars(stats.byStatus)}
      <h4>By Category</h4>{bars(stats.byCategory)}
    </div>
  );
}
