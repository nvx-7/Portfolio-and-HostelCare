#!/bin/bash
cd "$(dirname "$0")"
(sleep 2; open http://localhost:5000 2>/dev/null || xdg-open http://localhost:5000) &
node server.js
