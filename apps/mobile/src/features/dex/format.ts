const numberFormat = new Intl.NumberFormat('en-GB');

export function formatGp(value: number | null): string {
  return value === null ? 'Unknown' : `${numberFormat.format(value)} gp`;
}

export function formatCount(value: number): string {
  return numberFormat.format(value);
}
