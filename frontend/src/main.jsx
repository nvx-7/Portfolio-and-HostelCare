// main.jsx - starting point of the React app (first file that runs).
import React from 'react';                    // React library
import { createRoot } from 'react-dom/client'; // connects React to the browser page
import App from './App.jsx';                  // our main component (whole UI)
import './styles.css';                        // global styles

createRoot(document.getElementById('root'))   // find <div id="root"> in index.html
  .render(<React.StrictMode><App /></React.StrictMode>); // draw <App/> inside it (StrictMode = dev warnings)
