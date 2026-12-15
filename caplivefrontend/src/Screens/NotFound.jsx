import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { pushEvent } from '../lib/tracking';

export default function NotFound() {
  useEffect(() => { pushEvent('page_not_found', { path: window.location.pathname }); }, []);
  return <main className="p-12 text-center"><h1>Siden blev ikke fundet</h1><p>Linket findes ikke længere.</p><Link to="/">Tilbage til konfiguratoren</Link></main>;
}
