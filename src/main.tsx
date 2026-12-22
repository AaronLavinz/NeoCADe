import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { initDiagnosticsCapture } from './io/diagnostics';
import { initPwaInstallListener } from './io/pwa';
import './index.css';

if (typeof window !== 'undefined') {
  initDiagnosticsCapture();
}

if (typeof window !== 'undefined' && window.location.protocol !== 'file:') {
  initPwaInstallListener();
  registerSW({ immediate: true });
}

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root element #root not found');
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>
);
