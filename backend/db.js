// ============================================================
// db.js - MySQL connection pool for HostelCare backend.
// A "pool" keeps a few ready connections so every request does
// not wait to connect again. All settings come from .env file.
// database settings are in backend/.env (DB_HOST etc.)
// ============================================================
const mysql = require('mysql2/promise'); // mysql2 driver, promise version so we can use async/await
require('dotenv').config();              // loads values from .env file into process.env

const pool = mysql.createPool({          // create the connection pool (shared by all routes)
  host: process.env.DB_HOST || '127.0.0.1',     // MySQL server address (XAMPP = 127.0.0.1)
  port: Number(process.env.DB_PORT || 3306),    // MySQL port (default 3306)
  user: process.env.DB_USER || 'root',          // MySQL username (XAMPP default root)
  password: process.env.DB_PASSWORD || '',      // MySQL password (XAMPP default empty)
  database: process.env.DB_NAME || 'hostelcare',// which database to use
  waitForConnections: true,                     // queue requests if all connections are busy
  connectionLimit: 10,                          // maximum 10 simultaneous connections
  namedPlaceholders: false                      // we use ? placeholders (SQL-injection safe)
});

module.exports = pool; // export pool so server.js and seed.js can run queries
