import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register auto-updating service worker so users always receive new releases safely.
// Only reload when an existing controller is replaced by a newer service worker.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  let reloadingForUpdate = false;
  const hadController = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloadingForUpdate) return;
    reloadingForUpdate = true;
    window.location.reload();
  });

  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      const checkForUpdate = () => {
        if (navigator.onLine) {
          void registration.update().catch(() => {
            // Silently ignore transient offline check errors
          });
        }
      };

      // Check when user returns to the app tab and hourly during long sessions
      window.addEventListener('focus', checkForUpdate);
      window.addEventListener('online', checkForUpdate);
      window.setInterval(checkForUpdate, 60 * 60 * 1000);
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
