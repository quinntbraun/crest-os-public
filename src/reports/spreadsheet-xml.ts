// Excel consumes _xHHHH_ patterns before displaying text. Escape their
// leading underscore first, then XML characters, without introducing formulas.
export function spreadsheetText(value: string) {
  if (!/[&<>"\r\uFFFF\uFFFE]|_x[0-9a-f]{4}_|(?![\n\t])\p{Cc}/iu.test(value)) return value;
  const literal = value.replace(/_x[0-9a-f]{4}_/gi, match => '_x005F_' + match.slice(1));
  const special: Record<string, string> = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', '\r':'&#13;'};
  return Array.from(literal, char => {
    const code = char.charCodeAt(0);
    if (code <= 8 || code === 11 || code === 12 || code >= 14 && code <= 31 || code === 65534 || code === 65535) {
      return '_x' + code.toString(16).padStart(4,'0').toUpperCase() + '_';
    }
    return special[char] ?? char;
  }).join('');
}

export function workbookColumn(index: number) {
  if (!Number.isSafeInteger(index) || index < 0 || index >= 16384) throw Error('CURRENT_BUSINESS_WORKBOOK_REVIEW_REQUIRED');
  let value = index + 1;
  let result = '';
  while (value) {
    value--;
    result = String.fromCharCode(65 + value % 26) + result;
    value = Math.floor(value / 26);
  }
  return result;
}
