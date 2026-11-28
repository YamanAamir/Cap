const getBaseUrl = () => {
  return import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
};

export const validateDiscountCode = async ({ code, phone, totalPrice }) => {
  const res = await fetch(`${getBaseUrl()}/marketing/validate-discount`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, phone, totalPrice }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Invalid discount code');
  return data;
};

export const submitSmsSignup = async (payload) => {
  const res = await fetch(`${getBaseUrl()}/marketing/sms-signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Signup failed');
  return data;
};

export const getSmsCampaignBySlug = async (slug) => {
  const res = await fetch(`${getBaseUrl()}/marketing/sms-campaigns/${slug}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Campaign not found');
  return data;
};

export const getDiscountSettings = async () => {
  try {
    const res = await fetch(`${getBaseUrl()}/marketing/discount-settings`);
    if (!res.ok) return { isEnabled: true, disabledMessage: 'Rabatkoder kan ikke kombineres med andre tilbud eller nedsatte priser.' };
    return await res.json();
  } catch (err) {
    return { isEnabled: true, disabledMessage: 'Rabatkoder kan ikke kombineres med andre tilbud eller nedsatte priser.' };
  }
};

export { getBaseUrl };
