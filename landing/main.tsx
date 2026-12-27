import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../src/landing/landing.css';
import { LandingApp } from '../src/landing/LandingApp';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <LandingApp />
    </StrictMode>
  );
}
