import { useEffect, useState } from 'react';
import { updateConsent } from '../lib/consent';

export default function ConsentBanner() {
  const [open, setOpen] = useState(() => {
    try { return !localStorage.getItem('studentlife_consent_v1'); } catch { return true; }
  });
  useEffect(() => {
    const updated = () => setOpen(false);
    window.addEventListener('studentlife:consent_changed', updated);
    return () => window.removeEventListener('studentlife:consent_changed', updated);
  }, []);
  const choose = (analytics, marketing) => {
    updateConsent({ analytics, marketing });
    setOpen(false);
  };
  if (!open) return <button className="fixed bottom-1 left-1 z-50 bg-white text-gray-700 rounded px-2 py-1 text-xs shadow" onClick={() => setOpen(true)}>Cookies</button>;
  return <section aria-label="Cookieindstillinger" className="fixed bottom-0 inset-x-0 z-[100] bg-white text-gray-900 p-4 shadow-xl border-t">
    <p>Vi bruger nødvendige cookies til siden. Med dit samtykke bruger vi også cookies til statistik og markedsføring.</p>
    <div className="flex flex-wrap gap-3 mt-3">
      <button className="border rounded px-3 py-2" onClick={() => choose(false, false)}>Kun nødvendige</button>
      <button className="border rounded px-3 py-2" onClick={() => choose(true, false)}>Tillad statistik</button>
      <button className="border rounded px-3 py-2" onClick={() => choose(true, true)}>Tillad alle</button>
    </div>
  </section>;
}
