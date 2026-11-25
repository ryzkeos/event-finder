export type CsvValue = string | number | boolean | null | undefined;

const FORMULA_START = /^[=+\-@\t\r]/;

export function csv_cell(value: CsvValue): string {
  if (value === null || value === undefined) return '';
  let text = typeof value === 'string' ? value : String(value);
  if (typeof value === 'string' && FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function to_csv(headers: string[], rows: CsvValue[][]): string {
  const lines = [headers.map(csv_cell).join(',')];
  for (const row of rows) lines.push(row.map(csv_cell).join(','));
  return `﻿${lines.join('\r\n')}\r\n`;
}
