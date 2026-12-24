// seed.js - creates tables + demo data from Node (alternative to phpMyAdmin import).
// Run once:  npm run seed     (needs MySQL running + .env correct)
const fs = require('fs');                // read .sql files from disk
const path = require('path');            // build file paths safely
const mysql = require('mysql2/promise'); // MySQL driver
require('dotenv').config();              // load .env

(async () => {                           // async main function
  const conn = await mysql.createConnection({ // connect WITHOUT database first (schema creates it)
    host: process.env.DB_HOST || '127.0.0.1', port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '',
    multipleStatements: true             // allow running whole .sql file at once
  });
  for (const file of ['schema.sql', 'seed.sql']) { // schema first, then seed data
    const sql = fs.readFileSync(path.join(__dirname, '..', 'database', file), 'utf8'); // read file text
    await conn.query(sql);               // execute all statements
    console.log('Imported', file);       // progress message
  }
  await conn.end();                      // close connection
  console.log('Done. Demo logins: student@hostelcare.in/student123, warden@hostelcare.in/warden123, staff@hostelcare.in/staff123');
})().catch(e => { console.error('Seed failed:', e.code, e.message); process.exit(1); }); // clear error if MySQL is off
