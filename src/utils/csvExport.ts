/**
 * Utility to export tabular data to CSV with UTF-8 BOM.
 * UTF-8 BOM (\uFEFF) ensures Bengali characters and currency symbols (৳)
 * open correctly in Microsoft Excel, Apple Numbers, and Google Sheets.
 */

export function sanitizeCsvCell(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  // Mitigate CSV/Excel formula injection (OWASP guidance)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number | null | undefined)[][]
) {
  const safeFilename = filename.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
  const headerLine = headers.map(sanitizeCsvCell).join(',');
  const rowLines = rows.map(row => row.map(sanitizeCsvCell).join(',')).join('\r\n');
  const csvContent = `\uFEFF${headerLine}\r\n${rowLines}`;

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', safeFilename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
