import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';

// Registrasi Service Worker PWA Offline (Safari iOS, Android Chrome, & Desktop)
registerSW({
  immediate: true,
  onOfflineReady() {
    console.info('[FitSync PWA] Seluruh aset telah di-cache dan siap digunakan 100% offline.');
  }
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
