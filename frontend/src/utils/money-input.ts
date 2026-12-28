export function parseMoneyInput(display: string, allowNegative = false): string {
  const negative = allowNegative && display.trimStart().startsWith('-');
  const [whole = '', ...fraction] = display.replace(/[^0-9,]/g, '').split(',');
  const digits = whole.replace(/^0+(?=\d)/, '');
  const decimal = fraction.length ? `.${fraction.join('').slice(0, 2)}` : '';
  return `${negative ? '-' : ''}${digits || (decimal ? '0' : '')}${decimal}`;
}

export function formatMoneyInput(value: string): string {
  const [whole, fraction] = value.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return fraction === undefined ? grouped : `${grouped},${fraction}`;
}
