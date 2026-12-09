const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** All amounts are stored and computed as integer cents, formatting is the only place we divide. */
export function formatCents(cents: number): string {
  return currency.format(cents / 100);
}

export function sumCents(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
