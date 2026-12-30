/*
 * Money is calculated in whole hundredths (paise, cents) as BigInt, so nothing is ever lost to
 * rounding along the way. Amounts travel as text such as "1500.50".
 */

/** Also used for percentages: "18.5" becomes 1850. Accepts text, numbers and Prisma decimals. */
export function toHundredths(amount) {
  const [, whole, part = ''] = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(amount));
  return BigInt(whole) * 100n + BigInt(part.padEnd(2, '0'));
}

/** Never used for negative amounts. */
export const fromHundredths = (value) => `${value / 100n}.${String(value % 100n).padStart(2, '0')}`;

/** Divides and rounds half up. */
export const divide = (value, by) => (value * 2n + by) / (by * 2n);

/** rate: a percentage in hundredths. */
export const percentOf = (value, rate) => divide(value * rate, 10_000n);
