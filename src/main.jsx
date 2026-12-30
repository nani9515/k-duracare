import './utils/freshSamples'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Lets buttons and cards catch the light under the pointer. One read and one write a frame.
let lit = null;
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const queued = lit;
  lit = e;
  if (queued) return;
  requestAnimationFrame(() => {
    const { target, clientX, clientY } = lit;
    lit = null;
    const el = target.closest?.('.btn, .btn-primary, .btn-secondary, .btn-danger, .btn-success, .surface-link');
    if (!el) return;
    const box = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${clientX - box.left}px`);
    el.style.setProperty('--my', `${clientY - box.top}px`);
  });
}, { passive: true });

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
