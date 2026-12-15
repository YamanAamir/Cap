// Neither an amount nor a thank-you URL proves payment.
function isConfirmedPayment(provider, response) {
  if (provider === 'stripe') return response?.payment_status === 'paid' || (response?.payment_status === 'no_payment_required' && response.status === 'complete' && response.amount_total === 0);
  if (provider === 'frisbii') return response?.state === 'settled';
  return false;
}
module.exports = { isConfirmedPayment };
