import Tesseract from 'tesseract.js';
import { getDocumentProxy } from 'unpdf';

export type ParsedCharge = {
  merchant: string;
  amount: number;
  chargeDate: string | null;
  recurring: boolean;
  nextChargeDate: string | null;
  confidence: number;
};

async function pdfToText(buffer: Buffer): Promise<string> {
  const doc = await getDocumentProxy(new Uint8Array(buffer), { isEvalSupported: false });
  try {
    const lines: string[] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const rows: { y: number; parts: { x: number; s: string }[] }[] = [];
      for (const item of content.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        const x = item.transform[4];
        const y = item.transform[5];
        let row = rows.find((r) => Math.abs(r.y - y) < 3);
        if (!row) {
          row = { y, parts: [] };
          rows.push(row);
        }
        row.parts.push({ x, s: item.str });
      }
      rows.sort((a, b) => b.y - a.y);
      for (const row of rows) {
        row.parts.sort((a, b) => a.x - b.x);
        lines.push(row.parts.map((part) => part.s).join(' '));
      }
    }
    return lines.join('\n');
  } finally {
    await doc.destroy();
  }
}

export async function extractText(buffer: Buffer, mime: string): Promise<string> {
  if (mime === 'application/pdf') return pdfToText(buffer);
  if (mime.startsWith('image/')) {
    const result = await Tesseract.recognize(buffer, 'eng');
    return result.data.text;
  }
  throw new Error('Unsupported file type');
}

function parseStatementDate(raw: string): Date | null {
  const [monthText, dayText, yearText] = raw.split(/[\/\-]/);
  if (!yearText || ![2, 4].includes(yearText.length)) return null;
  const month = Number(monthText);
  const day = Number(dayText);
  const year = Number(yearText) + (yearText.length === 2 ? 2000 : 0);
  if (year < 1900 || year > 2099 || month < 1 || month > 12 || day < 1) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 ? date : null;
}

export function parseCharges(text: string): ParsedCharge[] {
  const rows: { merchant: string; amount: number; date: Date | null }[] = [];
  const lineRe = /(\d{1,2}[\/\-]\d{1,2}(?:[\/\-]\d{2,4})?)\s+(.+?)\s+\$?(-?\d{1,6}\.\d{2})/;

  for (const line of text.split(/\r?\n/)) {
    const m = line.match(lineRe);
    if (!m) continue;
    const amount = Math.abs(Number(m[3]));
    const merchant = m[2].replace(/\s+/g, ' ').replace(/[#*]/g, '').trim().slice(0, 80);
    if (!amount || !merchant || /balance|total|payment|credit/i.test(merchant)) continue;
    rows.push({ merchant, amount, date: parseStatementDate(m[1]) });
  }

  const groups = new Map<string, typeof rows>();
  for (const r of rows) {
    const k = r.merchant.toLowerCase();
    groups.set(k, [...(groups.get(k) || []), r]);
  }

  const out: ParsedCharge[] = [];
  groups.forEach((list) => {
    list.sort((a, b) => (a.date?.getTime() ?? -Infinity) - (b.date?.getTime() ?? -Infinity));
    const avg = list.reduce((s, r) => s + r.amount, 0) / list.length;
    const similar = list.every((r) => Math.abs(r.amount - avg) <= Math.max(1, avg * 0.1));
    const monthly = list.length >= 2 && list.every((r, index) => {
      if (!r.date) return false;
      if (index === 0) return true;
      const previous = list[index - 1].date;
      if (!previous) return false;
      const gap = (r.date.getTime() - previous.getTime()) / 86_400_000;
      return gap >= 26 && gap <= 35;
    });
    const recurring = monthly && similar;
    const last = list[list.length - 1];
    const estimate = recurring && last.date && list.length >= 3
      ? new Date(last.date.getTime() + Math.round((last.date.getTime() - list[0].date!.getTime()) / (list.length - 1) / 86_400_000) * 86_400_000)
      : null;
    out.push({
      merchant: list[0].merchant,
      amount: Number(avg.toFixed(2)),
      chargeDate: last.date ? last.date.toISOString().slice(0, 10) : null,
      recurring,
      nextChargeDate: estimate ? estimate.toISOString().slice(0, 10) : null,
      confidence: recurring ? 0.82 : 0.55,
    });
  });

  return out.sort((a, b) => Number(b.recurring) - Number(a.recurring) || b.amount - a.amount).slice(0, 40);
}
