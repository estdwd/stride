import React from 'react';
import { createRoot } from 'react-dom/client';
import './katex.css';
import './styles.css';
import './styles2.css';
import './styles3.css';
import './glass.css';   // frosted glass for pop-ups only (the dock keeps its own liquid glass in styles.css)
import './round.css';   // v17.26 softer corners across the app
import './buddy.css';   // Stride Buddy: Home bubble, Buddy sheet, sign-in buddy
import './responsive.css';   // phone, tablet, laptop and large screens
import './home.css';   // Home page: phone layout first, then a two-column desktop layout
import './fixes.css';
import './v1743.css';
import './v1745.css'; // v17.45 reference style
import './v1748.css'; // v17.48 Practice simple + Simulator English+3
import './v1749.css'; // v17.49 less text, cleaner type — loaded last
import { initTheme } from './lib/theme';
import App from './App';

window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.__bip = e; window.dispatchEvent(new Event('stride-bip')); });
initTheme();
// weak phones (2 GB or less, or save-data on) keep the glass look without the expensive live blur
try { const n = navigator; if ((n.deviceMemory && n.deviceMemory <= 2) || (n.connection && n.connection.saveData)) document.documentElement.classList.add('lite'); } catch {}
createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
