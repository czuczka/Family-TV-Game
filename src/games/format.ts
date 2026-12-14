const numberFormat = new Intl.NumberFormat('hu-HU', { maximumFractionDigits: 2 });

/** Reveal-only value text: authored display text wins, otherwise a localized number and unit. */
export function formatValue(value: number, unitHu: string, displayValueHu?: string): string {
  return displayValueHu ?? `${numberFormat.format(value)} ${unitHu}`;
}

/** Hungarian definite article before a numeral (`az 5-ből`, `a 10-ből`). */
export function articleFor(count: number): 'a' | 'az' {
  return count === 1 || count === 5 || (count >= 50 && count < 60) ? 'az' : 'a';
}

/**
 * Elative suffix after a numeral (`5-ből`, `20-ból`). Vowel harmony follows the last spoken word:
 * the units digit, else the tens, else `száz` / `ezer`.
 */
export function elativeSuffix(count: number): 'ből' | 'ból' {
  const back = (digit: number) => digit === 3 || digit === 6 || digit === 8;
  const n = Math.abs(Math.trunc(count));
  if (n % 10 !== 0) return back(n % 10) ? 'ból' : 'ből';
  const tens = Math.floor(n / 10) % 10;
  // tíz, negyven, ötven, hetven, kilencven are front; húsz, harminc, hatvan, nyolcvan are back.
  if (tens !== 0) return [2, 3, 6, 8].includes(tens) ? 'ból' : 'ből';
  if (n === 0) return 'ból';
  return Math.floor(n / 100) % 10 !== 0 ? 'ból' : 'ből';
}
