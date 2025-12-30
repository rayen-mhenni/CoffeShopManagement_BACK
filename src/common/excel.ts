import * as XLSX from 'xlsx';

export type ParsedExcel = {
  sheetName: string;
  rows: Record<string, any>[];
};

/**
 * Parse the first sheet of an Excel file (xlsx/xls/csv) buffer.
 * - Returns array of row objects keyed by header.
 * - Trims header keys.
 */
export function parseExcel(buffer: Buffer): ParsedExcel {
  const wb = XLSX.read(buffer, { type: 'buffer' });
  const sheetName = wb.SheetNames?.[0];
  if (!sheetName) return { sheetName: '', rows: [] };
  const sheet = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, {
    defval: '',
    raw: true,
  });

  // Normalize keys (trim)
  const normalized = rows.map((r) => {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(r || {})) {
      out[String(k || '').trim()] = v;
    }
    return out;
  });

  return { sheetName, rows: normalized };
}

export function keymap(row: Record<string, any>) {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(row || {})) {
    const key = String(k || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '')
      .replace(/_/g, '');
    out[key] = v;
  }
  return out;
}
