import { useState } from 'react';
import { freshReload } from '../lib/freshReload';

export default function RefreshNotice({ title, children }) {
  const [loading, setLoading] = useState(false);
  const refresh = () => {
    setLoading(true);
    freshReload();
  };
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-5 font-sans">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="sl-refresh-title"
        aria-describedby="sl-refresh-text"
        className="w-full max-w-md rounded-[28px] bg-white p-8 text-center shadow-2xl"
      >
        <h2 id="sl-refresh-title" className="text-2xl font-bold text-[#0a172c]">{title}</h2>
        <p id="sl-refresh-text" className="mt-3 text-base text-[#647080]">{children}</p>
        <button
          type="button"
          autoFocus
          disabled={loading}
          onClick={refresh}
          className="mt-6 w-full rounded-[14px] bg-[#053638] px-6 py-3.5 text-base font-bold text-white hover:brightness-125 disabled:opacity-60"
        >
          {loading ? 'Opdaterer…' : 'Opdater siden'}
        </button>
      </div>
    </div>
  );
}
