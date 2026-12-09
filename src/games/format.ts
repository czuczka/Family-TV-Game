const numberFormat = new Intl.NumberFormat('hu-HU', { maximumFractionDigits: 2 });

/** Reveal-only value text: authored display text wins, otherwise a localized number and unit. */
export function formatValue(value: number, unitHu: string, displayValueHu?: string): string {
  return displayValueHu ?? `${numberFormat.format(value)} ${unitHu}`;
}

/** Hungarian definite article before a numeral (`az 5-ből`, `a 10-ből`). */
export function articleFor(count: number): 'a' | 'az' {
  return count === 1 || count === 5 || (count >= 50 && count < 60) ? 'az' : 'a';
}
