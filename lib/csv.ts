import type { Clinician } from './data';

export interface CsvParseResult {
  records: Clinician[];
  errors: string[];
  totalRows: number;
}

export const CLINICIAN_CSV_TEMPLATE = [
  'id,name,spec,ver,sessions,status,advanced',
  'UA-MED-6105,Dr. Maksym Savchenko,PTSD Specialist,DIIA_VERIFIED,640,ACTIVE,true',
  'UA-MED-6108,Dr. Kateryna Hrytsenko,EMDR Specialist,DIIA_VERIFIED,915,ACTIVE,false',
].join('\n');

function splitCsvLines(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  const cleaned = text.replace(/^\uFEFF/, ''); // Strip UTF-8 BOM if present

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (ch === '\r' && next === '\n') {
        currentRow.push(currentField.trim());
        if (currentRow.some((cell) => cell.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        currentRow.push(currentField.trim());
        if (currentRow.some((cell) => cell.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell.length > 0)) {
    rows.push(currentRow);
  }

  return rows;
}

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function resolveColumnIndex(headers: string[], aliases: string[]): number {
  const normalized = headers.map(normalizeHeader);
  for (const alias of aliases) {
    const idx = normalized.indexOf(alias);
    if (idx !== -1) return idx;
  }
  return -1;
}

function sanitizeCellText(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}

export function parseClinicianCsv(csvText: string): CsvParseResult {
  const rows = splitCsvLines(csvText);
  if (rows.length < 2) {
    return {
      records: [],
      errors: ['CSV must include a header row and at least one clinician record row.'],
      totalRows: 0,
    };
  }

  const headers = rows[0];
  const idIdx = resolveColumnIndex(headers, ['id', 'clinicianid', 'doc', 'code']);
  const nameIdx = resolveColumnIndex(headers, ['name', 'clinicianname', 'fullname', 'clinician']);
  const specIdx = resolveColumnIndex(headers, ['spec', 'specialization', 'specialty', 'protocol']);
  const verIdx = resolveColumnIndex(headers, ['ver', 'verification', 'verified']);
  const sessionsIdx = resolveColumnIndex(headers, ['sessions', 'sessioncount', 'count']);
  const statusIdx = resolveColumnIndex(headers, ['status', 'state']);
  const advancedIdx = resolveColumnIndex(headers, ['advanced', 'isadvanced', 'tier']);

  if (idIdx === -1 || nameIdx === -1) {
    return {
      records: [],
      errors: [
        'Missing required CSV columns. Header must include "id" (or "clinician_id") and "name" (or "clinician_name").',
      ],
      totalRows: rows.length - 1,
    };
  }

  const records: Clinician[] = [];
  const errors: string[] = [];

  for (let r = 1; r < rows.length; r++) {
    const cols = rows[r];
    const rowNumber = r + 1;

    const id = sanitizeCellText(cols[idIdx] || '');
    const name = sanitizeCellText(cols[nameIdx] || '');

    if (!id || !name) {
      errors.push(`Row ${rowNumber}: skipped because "id" or "name" is empty.`);
      continue;
    }

    const spec = sanitizeCellText(specIdx !== -1 ? cols[specIdx] || '' : '') || 'General MHPSS';
    const verRaw = sanitizeCellText(verIdx !== -1 ? cols[verIdx] || '' : '');
    const ver = verRaw ? verRaw.toUpperCase() : 'DIIA_VERIFIED';

    const sessionsRaw = sessionsIdx !== -1 ? sanitizeCellText(cols[sessionsIdx] || '0') : '0';
    const parsedSessions = Number(sessionsRaw.replace(/,/g, ''));
    if (!Number.isFinite(parsedSessions) || parsedSessions < 0) {
      errors.push(`Row ${rowNumber} (${id}): invalid sessions value "${sessionsRaw}".`);
      continue;
    }

    const statusRaw = sanitizeCellText(statusIdx !== -1 ? cols[statusIdx] || '' : '');
    const status = statusRaw ? statusRaw.toUpperCase() : 'ACTIVE';

    const advRaw = sanitizeCellText(advancedIdx !== -1 ? cols[advancedIdx] || '' : '').toLowerCase();
    const advanced = advRaw === 'true' || advRaw === 'yes' || advRaw === '1' || advRaw === 'advanced';

    records.push({
      id,
      name,
      spec,
      ver,
      sessions: Math.round(parsedSessions),
      status,
      ...(advanced ? { advanced: true } : {}),
    });
  }

  return {
    records,
    errors,
    totalRows: rows.length - 1,
  };
}

function escapeCsvCell(raw: string | number | boolean | undefined): string {
  const str = String(raw ?? '');
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

export function serializeCliniciansToCsv(clinicians: Clinician[]): string {
  const header = 'id,name,spec,ver,sessions,status,advanced';
  const rows = clinicians.map((c) =>
    [
      escapeCsvCell(c.id),
      escapeCsvCell(c.name),
      escapeCsvCell(c.spec),
      escapeCsvCell(c.ver),
      escapeCsvCell(c.sessions),
      escapeCsvCell(c.status),
      escapeCsvCell(Boolean(c.advanced)),
    ].join(',')
  );
  return [header, ...rows].join('\r\n');
}

