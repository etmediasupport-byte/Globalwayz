const formats = new Map();

function formatOf(currency) {
  if (!formats.has(currency)) {
    formats.set(
      currency,
      new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency,
        trailingZeroDisplay: 'stripIfInteger',
      }),
    );
  }
  return formats.get(currency);
}

/** Only shows amounts. They are calculated by the server. */
export const formatMoney = (amount, currency = 'INR') => formatOf(currency).format(Number(amount));
