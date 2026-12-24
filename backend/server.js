// ============================================================
// HostelCare BACKEND - Node.js + Express + MySQL
// Team: Rihaan Dambal (01FE26BCS707) + Naveed Kunnur (01FE26BCS710) + Amogh Jaligidad (01FE26BCS709)
// Course: Software Engineering [26ECSC204] - Dr. Sharada K S
// Run:  npm install   (first time)   then   npm run dev
// API base: http://localhost:5000/api
// TEACHER ASKS TO CHANGE? Search in this file.
// ============================================================
const express = require('express');      // Express = web framework, makes REST API routes easy
const cors = require('cors');            // CORS allows React (port 5173) to call this API (port 5000)
const crypto = require('crypto');        // built-in Node crypto: password hashing + token signing
const pool = require('./db');            // MySQL connection pool from db.js
require('dotenv').config();              // load .env settings (port, DB, secret)

const app = express();                   // create the Express application
const PORT = process.env.PORT || 5000;   // backend port (also frontend vite.config.js proxy)
const SECRET = process.env.JWT_SECRET || 'dev-only-change-me'; // token signing secret (.env)

app.use(cors());                         // allow cross-origin calls from the React frontend
app.use(express.json());                 // parse JSON request bodies into req.body

// ---------- constants (single place to change rules) ----------
// complaint categories list
const CATEGORIES = ['Plumbing', 'Electrical', 'Furniture', 'Cleaning', 'Internet', 'Food', 'Security', 'Other'];
// priority levels list
const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
// status lifecycle - which status can go to which next status
const TRANSITIONS = {
  'Submitted': ['Assigned', 'Closed'],
  'Assigned': ['In Progress', 'Submitted'],
  'In Progress': ['Resolved', 'Assigned'],
  'Resolved': ['Closed', 'Reopened'],
  'Closed': ['Reopened'],
  'Reopened': ['Assigned', 'In Progress']
};
// validation limits (same as BVA test cases in report)
const RULES = { passwordMin: 8, passwordMax: 20, titleMin: 5, titleMax: 80, descMin: 10, descMax: 500, roomMin: 1, roomMax: 999 };
// complaint ID prefix, e.g. HC-2026-1009
const ID_PREFIX = 'HC-2026-';

// ---------- password hashing (scrypt, built into Node) ----------
function hashPassword(password) {        // turn plain password into "salt:hash" for storing in DB
  const salt = crypto.randomBytes(16).toString('hex');       // random salt so same password hashes differently
  const hash = crypto.scryptSync(password, salt, 64).toString('hex'); // slow scrypt hash, hard to crack
  return `${salt}:${hash}`;              // store salt and hash together
}
function verifyPassword(password, stored) { // check login password against stored hash
  const [salt, hash] = String(stored).split(':');            // split stored value into salt + hash
  if (!salt || !hash) return false;      // broken stored value = reject
  const check = crypto.scryptSync(password, salt, 64);       // hash the typed password with same salt
  return crypto.timingSafeEqual(check, Buffer.from(hash, 'hex')); // constant-time compare (security)
}

// ---------- simple JWT-style token (HMAC signed, no extra package) ----------
function makeToken(user) {               // create login token given to frontend after login
  const payload = Buffer.from(JSON.stringify({ id: user.id, role: user.role, name: user.name, exp: Date.now() + 86400000 })).toString('base64url'); // user info + 1 day expiry
  const sign = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url'); // sign so nobody can fake it
  return `${payload}.${sign}`;           // token = payload.signature
}
function readToken(token) {              // verify token and return user info, or null if invalid
  if (!token || !token.includes('.')) return null;           // no token = not logged in
  const [payload, sign] = token.split('.');                  // split payload and signature
  const expected = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url'); // recompute signature
  if (sign !== expected) return null;    // signature mismatch = fake token, reject
  const data = JSON.parse(Buffer.from(payload, 'base64url').toString()); // decode user info
  if (data.exp < Date.now()) return null; // expired token = reject
  return data;                           // valid: { id, role, name }
}

// ---------- middleware: runs before protected routes ----------
function auth(req, res, next) {          // check login token on every protected request
  const header = req.headers.authorization || '';            // frontend sends "Bearer <token>"
  const user = readToken(header.replace('Bearer ', ''));     // verify the token
  if (!user) return res.status(401).json({ error: 'Please login first' }); // 401 = not authenticated
  req.user = user;                       // attach user to request for later routes
  next();                                // continue to the actual route
}
function requireRole(...roles) {         // factory: only allow listed roles, e.g. requireRole('warden')
  return (req, res, next) => {           // return the actual middleware function
    if (!roles.includes(req.user.role))  // if user's role is not allowed...
      return res.status(403).json({ error: 'Not allowed for your role' }); // 403 = forbidden
    next();                              // role ok, continue
  };
}
async function notify(userId, complaintId, message) { // insert one notification row (bell panel)
  if (!userId) return;                   // nobody to notify, skip
  await pool.execute('INSERT INTO notifications (user_id, complaint_id, message) VALUES (?,?,?)', [userId, complaintId, message]); // ? placeholders = SQL injection safe
}

// ---------- health + auth routes ----------
app.get('/api/health', async (req, res) => { // check server + database are alive
  try { await pool.query('SELECT 1'); res.json({ ok: true, db: 'connected' }); } // DB query works
  catch (e) { res.status(500).json({ ok: false, db: 'not connected', error: e.code }); } // DB down (start MySQL!)
});

app.post('/api/auth/register', async (req, res) => { // create a new student account
  const { name, email, password, room_no } = req.body || {}; // read fields sent by React form
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required' }); // missing field
  if (password.length < RULES.passwordMin || password.length > RULES.passwordMax) // password length rule
    return res.status(400).json({ error: `Password must be ${RULES.passwordMin}-${RULES.passwordMax} characters` });
  if (room_no && (room_no < RULES.roomMin || room_no > RULES.roomMax)) // room number range
    return res.status(400).json({ error: `Room number must be ${RULES.roomMin}-${RULES.roomMax}` });
  try {
    const [result] = await pool.execute( // insert new user; role is always student for self-register
      'INSERT INTO users (name,email,password_hash,role,room_no) VALUES (?,?,?,?,?)',
      [name, email.toLowerCase(), hashPassword(password), 'student', room_no || null]);
    const user = { id: result.insertId, name, email, role: 'student', room_no }; // build user object to return
    res.status(201).json({ token: makeToken(user), user }); // 201 created + login token
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email already registered' }); // 409 conflict
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/auth/login', async (req, res) => { // login with email + password
  const { email, password } = req.body || {}; // read login form fields
  const [rows] = await pool.execute('SELECT * FROM users WHERE email=?', [String(email || '').toLowerCase()]); // find user by email
  const user = rows[0];                  // first (only) matching row
  if (!user || !verifyPassword(password || '', user.password_hash)) // wrong email or wrong password
    return res.status(401).json({ error: 'Invalid email or password' });
  const safe = { id: user.id, name: user.name, email: user.email, role: user.role, room_no: user.room_no }; // never send password hash
  res.json({ token: makeToken(safe), user: safe }); // send token + user info to React
});

app.get('/api/auth/me', auth, async (req, res) => { // who am I? (frontend checks saved token)
  const [rows] = await pool.execute('SELECT id,name,email,role,room_no FROM users WHERE id=?', [req.user.id]);
  res.json({ user: rows[0] || null });
});

app.get('/api/users/staff', auth, requireRole('warden'), async (req, res) => { // warden needs staff list to assign
  const [rows] = await pool.query("SELECT id,name,email FROM users WHERE role='staff' ORDER BY name");
  res.json({ staff: rows });
});

// ---------- complaint routes ----------
app.get('/api/complaints', auth, async (req, res) => { // list complaints (filtered by role + query params)
  const { status, category, search } = req.query; // optional filters from frontend
  let sql = `SELECT c.*, s.name AS student_name, st.name AS staff_name
             FROM complaints c JOIN users s ON s.id=c.student_id
             LEFT JOIN users st ON st.id=c.assigned_to WHERE 1=1`; // base query with names joined
  const params = [];                     // values for ? placeholders, in order
  if (req.user.role === 'student') { sql += ' AND c.student_id=?'; params.push(req.user.id); } // students see only theirs
  if (req.user.role === 'staff') { sql += ' AND c.assigned_to=?'; params.push(req.user.id); }  // staff see only assigned
  if (status) { sql += ' AND c.status=?'; params.push(status); }       // filter by status if given
  if (category) { sql += ' AND c.category=?'; params.push(category); } // filter by category if given
  if (search) { sql += ' AND (c.title LIKE ? OR c.code LIKE ?)'; params.push(`%${search}%`, `%${search}%`); } // search title/code
  sql += ' ORDER BY c.created_at DESC';  // newest first
  const [rows] = await pool.execute(sql, params); // run query safely with placeholders
  res.json({ complaints: rows });
});

app.post('/api/complaints', auth, requireRole('student'), async (req, res) => { // student raises a complaint
  const { title, description, category, priority, room_no } = req.body || {}; // form fields
  if (!title || title.length < RULES.titleMin || title.length > RULES.titleMax) // title length rule
    return res.status(400).json({ error: `Title must be ${RULES.titleMin}-${RULES.titleMax} characters` });
  if (!description || description.length < RULES.descMin || description.length > RULES.descMax) // description length
    return res.status(400).json({ error: `Description must be ${RULES.descMin}-${RULES.descMax} characters` });
  if (!CATEGORIES.includes(category)) return res.status(400).json({ error: 'Invalid category' }); // category must be from list
  if (!PRIORITIES.includes(priority)) return res.status(400).json({ error: 'Invalid priority' }); // priority must be from list
  if (!room_no || room_no < RULES.roomMin || room_no > RULES.roomMax) // room range
    return res.status(400).json({ error: `Room number must be ${RULES.roomMin}-${RULES.roomMax}` });
  const [[count]] = await pool.query('SELECT COUNT(*) AS n FROM complaints'); // count existing for next code number
  const code = ID_PREFIX + (1001 + count.n); // e.g. 8 seed rows -> HC-2026-1009
  const [result] = await pool.execute(
    'INSERT INTO complaints (code,student_id,title,description,category,priority,room_no) VALUES (?,?,?,?,?,?,?)',
    [code, req.user.id, title, description, category, priority, room_no]); // insert complaint, status defaults Submitted
  const [wardens] = await pool.query("SELECT id FROM users WHERE role='warden'"); // find warden(s) to notify
  for (const w of wardens) await notify(w.id, result.insertId, `New complaint ${code} submitted (${category}, Room ${room_no})`);
  res.status(201).json({ id: result.insertId, code, status: 'Submitted' }); // return new complaint code
});

app.patch('/api/complaints/:id/assign', auth, requireRole('warden'), async (req, res) => { // warden assigns staff
  const { staff_id } = req.body || {};   // which staff member
  const [rows] = await pool.execute('SELECT * FROM complaints WHERE id=?', [req.params.id]); // load complaint
  if (!rows[0]) return res.status(404).json({ error: 'Complaint not found' }); // 404 not found
  await pool.execute("UPDATE complaints SET assigned_to=?, status='Assigned' WHERE id=?", [staff_id, req.params.id]); // assign + status
  await notify(staff_id, req.params.id, `You were assigned complaint ${rows[0].code}`); // tell staff
  await notify(rows[0].student_id, req.params.id, `Your complaint ${rows[0].code} was assigned to maintenance`); // tell student
  res.json({ ok: true, status: 'Assigned' });
});

app.patch('/api/complaints/:id/status', auth, async (req, res) => { // change status (staff/warden/student-reopen)
  const { status } = req.body || {};     // requested new status
  const [rows] = await pool.execute('SELECT * FROM complaints WHERE id=?', [req.params.id]);
  const c = rows[0];
  if (!c) return res.status(404).json({ error: 'Complaint not found' });
  if (!TRANSITIONS[c.status] || !TRANSITIONS[c.status].includes(status)) // lifecycle check (above)
    return res.status(409).json({ error: `Cannot move from ${c.status} to ${status}` }); // 409 invalid transition
  if (req.user.role === 'student' && !(status === 'Reopened' && c.student_id === req.user.id)) // students can only reopen own
    return res.status(403).json({ error: 'Students can only reopen their own complaint' });
  if (req.user.role === 'staff' && c.assigned_to !== req.user.id) // staff can only update their tasks
    return res.status(403).json({ error: 'This complaint is not assigned to you' });
  await pool.execute('UPDATE complaints SET status=? WHERE id=?', [status, req.params.id]); // save new status
  await notify(c.student_id, c.id, `Your complaint ${c.code} is now ${status}`); // tell student
  res.json({ ok: true, status });
});

app.post('/api/complaints/:id/feedback', auth, requireRole('student'), async (req, res) => { // student rates resolution
  const { rating, comment } = req.body || {}; // stars + optional comment
  if (!rating || rating < 1 || rating > 5) return res.status(400).json({ error: 'Rating must be 1-5' }); // rating range
  const [rows] = await pool.execute('SELECT * FROM complaints WHERE id=? AND student_id=?', [req.params.id, req.user.id]);
  if (!rows[0]) return res.status(404).json({ error: 'Complaint not found' });
  await pool.execute('INSERT INTO feedback (complaint_id,student_id,rating,comment) VALUES (?,?,?,?)',
    [req.params.id, req.user.id, rating, comment || null]); // save feedback
  res.status(201).json({ ok: true });
});

// ---------- notifications + analytics ----------
app.get('/api/notifications', auth, async (req, res) => { // my notifications, newest first
  const [rows] = await pool.execute('SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 30', [req.user.id]);
  res.json({ notifications: rows, unread: rows.filter(n => !n.is_read).length }); // unread count for bell badge
});
app.patch('/api/notifications/read', auth, async (req, res) => { // mark all my notifications read
  await pool.execute('UPDATE notifications SET is_read=1 WHERE user_id=?', [req.user.id]);
  res.json({ ok: true });
});
app.get('/api/stats', auth, async (req, res) => { // analytics: counts by status + category + avg rating
  const [byStatus] = await pool.query('SELECT status, COUNT(*) AS n FROM complaints GROUP BY status');
  const [byCategory] = await pool.query('SELECT category, COUNT(*) AS n FROM complaints GROUP BY category');
  const [[avg]] = await pool.query('SELECT ROUND(AVG(rating),2) AS avg_rating, COUNT(*) AS total FROM complaints c LEFT JOIN feedback f ON f.complaint_id=c.id');
  res.json({ byStatus, byCategory, avgRating: avg.avg_rating, total: avg.total });
});

app.use((req, res) => res.status(404).json({ error: 'Route not found' })); // unknown URL
app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: 'Server error' }); }); // catch-all error handler

if (require.main === module) {           // only start listening when run directly (node server.js)
  app.listen(PORT, () => console.log(`HostelCare backend running at http://localhost:${PORT}/api`)); // startup message
}
module.exports = app;                    // export for smoke test
