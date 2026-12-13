export function financeHistoryCsv(rows: readonly (readonly (string | bigint)[])[]) {
  const csv = (value: string | bigint) => {
    const escaped =
      typeof value === 'bigint' ? String(value) : /^[=+\-@']/.test(value.trimStart()) ? "'" + value : value;
    return '"' + escaped.replaceAll('"', '""') + '"';
  };
  return rows.map((row) => row.map(csv).join(',')).join('\r\n') + '\r\n';
}
export function downloadFinanceHistory(filename: string, rows: readonly (readonly (string | bigint)[])[]) {
  const data = financeHistoryCsv(rows);
  const url = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
