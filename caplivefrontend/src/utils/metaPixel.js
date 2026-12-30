import { getConsent } from '../lib/consent.js';
export const initPixel = () => {
  if (getConsent().ad_storage !== 'granted') return;
  const id = import.meta.env.VITE_META_PIXEL_ID || '1453781165823059';
  if (!id || window.fbq) return;

  !function(f,b,e,v,n,t,s)
  {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
  n.callMethod.apply(n,arguments):n.queue.push(arguments)};
  if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
  n.queue=[];t=b.createElement(e);t.async=!0;
  t.src=v;s=b.getElementsByTagName(e)[0];
  s.parentNode.insertBefore(t,s)}(window,document,'script',
  'https://connect.facebook.net/en_US/fbevents.js');

  window.fbq('init', id);
  window.fbq('track', 'PageView');
};

export const trackEvent = (event, data = {}) => {
  if (window.fbq && getConsent().ad_storage === 'granted') {
    // Privacy extensions replace fbq; an error there must not break the page.
    try { window.fbq('track', event, data); } catch (e) { console.error('Meta Pixel error:', e); }
  }
};
