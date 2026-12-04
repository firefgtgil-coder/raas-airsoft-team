'use client';

import { useEffect } from 'react';

export default function RegisterSw() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // sem service worker, o site continua funcionando normal
      });
    }
  }, []);
  return null;
}
