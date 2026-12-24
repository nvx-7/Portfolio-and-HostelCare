// smoke-test.js - end-to-end API test against a RUNNING backend + MySQL.
// Start backend first (npm run dev), seed DB (npm run seed), then: npm test
const BASE = process.env.API_URL || 'http://localhost:5000/api'; // backend address
let pass = 0, fail = 0;                  // counters
function check(name, cond) { console.log((cond ? 'PASS' : 'FAIL') + ' - ' + name); cond ? pass++ : fail++; }
async function call(method, path, body, token) { // small fetch helper
  const r = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}
(async () => {
  const health = await call('GET', '/health'); check('health + DB connected', health.data.ok === true);
  const stu = await call('POST', '/auth/login', { email: 'student@hostelcare.in', password: 'student123' });
  check('student login', stu.status === 200 && !!stu.data.token);
  const bad = await call('POST', '/auth/login', { email: 'student@hostelcare.in', password: 'wrong' });
  check('wrong password rejected 401', bad.status === 401);
  const shortTitle = await call('POST', '/complaints', { title: 'bad', description: 'long enough description', category: 'Plumbing', priority: 'Low', room_no: 214 }, stu.data.token);
  check('BVA title<5 rejected 400', shortTitle.status === 400);
  const created = await call('POST', '/complaints', { title: 'Smoke test complaint', description: 'Created by automated smoke test run.', category: 'Other', priority: 'Low', room_no: 214 }, stu.data.token);
  check('complaint created with HC code', created.status === 201 && /^HC-2026-\d+$/.test(created.data.code));
  const war = await call('POST', '/auth/login', { email: 'warden@hostelcare.in', password: 'warden123' });
  const staffList = await call('GET', '/users/staff', null, war.data.token);
  check('warden lists staff', staffList.data.staff && staffList.data.staff.length >= 1);
  const assigned = await call('PATCH', `/complaints/${created.data.id}/assign`, { staff_id: staffList.data.staff[0].id }, war.data.token);
  check('warden assigns', assigned.data.status === 'Assigned');
  const staff = await call('POST', '/auth/login', { email: 'staff@hostelcare.in', password: 'staff123' });
  const prog = await call('PATCH', `/complaints/${created.data.id}/status`, { status: 'In Progress' }, staff.data.token);
  check('staff starts work', prog.data.status === 'In Progress');
  const resolved = await call('PATCH', `/complaints/${created.data.id}/status`, { status: 'Resolved' }, staff.data.token);
  check('staff resolves', resolved.data.status === 'Resolved');
  const illegal = await call('PATCH', `/complaints/${created.data.id}/status`, { status: 'Assigned' }, staff.data.token);
  check('illegal transition Resolved->Assigned 409', illegal.status === 409);
  const fb = await call('POST', `/complaints/${created.data.id}/feedback`, { rating: 5, comment: 'Great' }, stu.data.token);
  check('student feedback', fb.status === 201);
  const stats = await call('GET', '/stats', null, war.data.token);
  check('stats returns totals', typeof stats.data.total === 'number');
  const noAuth = await call('GET', '/complaints');
  check('no token rejected 401', noAuth.status === 401);
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('Smoke test crashed (is backend running?):', e.message); process.exit(1); });
