import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import './styles2.css';
import './styles3.css';
import { initTheme } from './lib/theme';
import App from './App';

window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.__bip = e; window.dispatchEvent(new Event('stride-bip')); });
initTheme();
createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
