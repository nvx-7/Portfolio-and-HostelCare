// ============================================================
//  server.js  —  THE MAIN FILE. This one file runs everything.
//
//  HOW TO RUN (in VS Code):
//    1. Open this folder in VS Code  (File -> Open Folder)
//    2. Open terminal                (Terminal -> New Terminal)
//    3. Type:   npm start
//    4. Browser opens http://localhost:5000  = my Portfolio
//    5. Click "HostelCare" on portfolio -> Login page opens
//
//  WHY NO "npm install" NEEDED HERE?
//  This file uses only Node.js built-in modules (http, fs, path).
//  So it runs instantly on any laptop that has Node.js.
//  The full HostelCare backend (backend/server.js) uses Express
//  + MySQL — that one needs "npm run install-all" one time.
//
//  SIMPLE WORDS: this server is like a waiter. Browser asks for
//  a page, server finds the file and gives it back.
// ============================================================

const http = require("http"); // built-in: creates the web server
const fs = require("fs"); // built-in: reads files from folders
const path = require("path"); // built-in: joins folder + file names safely

const PORT = process.env.PORT || 5000; // port number (5000)

// Which file to give for which web address (URL)
const ROUTES = {
  "/": "portfolio/index.html", // home page = my portfolio
  "/portfolio": "portfolio/index.html",
  "/hostelcare-demo": "hostelcare-demo/index.html", // HostelCare login page
  "/hostelcare-demo/": "hostelcare-demo/index.html",
  "/login": "hostelcare-demo/index.html", // shortcut: /login also works
};

// Tell the browser what type of file we are sending
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".json": "application/json", ".md": "text/plain" };

const server = http.createServer((req, res) => {
  const url = req.url.split("?")[0]; // ignore ?extra part of URL

  // Small health check: open http://localhost:5000/api/health
  // Ma'am may ask "is server running?" — this answers yes.
  if (url === "/api/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ ok: true, server: "running", portfolio: "/", hostelcareLogin: "/hostelcare-demo/", note: "Full API + MySQL runs from backend/server.js" }));
  }

  // Find which file this URL wants
  const file = ROUTES[url] || url.replace(/^\//, ""); // other files: serve directly (e.g. /docs/react_01_login.png)
  const fullPath = path.join(__dirname, file);

  // Safety: never serve files outside this project folder
  if (!fullPath.startsWith(__dirname) || file.includes("node_modules") || file.includes(".env")) {
    res.writeHead(403); return res.end("Not allowed");
  }

  fs.readFile(fullPath, (err, data) => {
    if (err) { // file not found -> simple 404 page
      res.writeHead(404, { "Content-Type": "text/html" });
      return res.end("<h1>404 - Page not found</h1><a href='/'>Go to Portfolio</a>");
    }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(fullPath)] || "application/octet-stream" });
    res.end(data); // send the file to the browser
  });
});

server.listen(PORT, () => {
  console.log("\n  ✅ Everything is running!");
  console.log("  👉 Portfolio:        http://localhost:" + PORT + "/");
  console.log("  👉 HostelCare Login: http://localhost:" + PORT + "/hostelcare-demo/");
  console.log("  Press Ctrl+C in this terminal to stop.\n");
});
