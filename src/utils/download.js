const cell = (v) => {
  const text = String(v ?? '');
  // A leading =, +, - or @ would run as a formula in a spreadsheet.
  return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
};

export function downloadFile(content, name, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const toCsv = (headers, rows) => `\ufeff${[headers, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}`;
export const downloadCsv = (name, headers, rows) => downloadFile(toCsv(headers, rows), name);
