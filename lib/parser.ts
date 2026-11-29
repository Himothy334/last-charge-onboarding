// eslint-disable-next-line @typescript-eslint/no-var-requires
const pdf = require('pdf-parse');
import Tesseract from 'tesseract.js';

export type ParsedCharge = {
  merchant: string;
  amount: number;
  chargeDate: string | null;
  recurring: boolean;
  nextChargeDate: string | null;
  confidence: number;
};

export async function extractText(buffer: Buffer, mime: string): Promise<string> {
  if (mime === 'application/pdf') {
    try {
      const data = await pdf(buffer, { version: 'v2.0.550' });
      return data.text as string;
    } catch (firstErr) {
      const data = await pdf(buffer);
      return data.text as string;
    }
  }
  if (mime.startsWith('image/')) {
    const result = await Tesseract.recognize(buffer, 'eng');
    return result.data.text;
  }
  throw new Error('Unsupported file type');
}

function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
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
    const parsed = new Date(m[1]);
    rows.push({ merchant, amount, date: Number.isNaN(parsed.getTime()) ? null : parsed });
  }

  const groups = new Map<string, typeof rows>();
  for (const r of rows) {
    const k = r.merchant.toLowerCase();
    groups.set(k, [...(groups.get(k) || []), r]);
  }

  const out: ParsedCharge[] = [];
  groups.forEach((list) => {
    list.sort((a, b) => (a.date?.getTime() || 0) - (b.date?.getTime() || 0));
    const avg = list.reduce((s, r) => s + r.amount, 0) / list.length;
    const similar = list.every((r) => Math.abs(r.amount - avg) <= Math.max(1, avg * 0.1));
    const recurring = list.length >= 2 && similar;
    const last = list[list.length - 1];
    out.push({
      merchant: list[0].merchant,
      amount: Number(avg.toFixed(2)),
      chargeDate: last.date ? last.date.toISOString().slice(0, 10) : null,
      recurring,
      nextChargeDate: recurring && last.date ? addDays(last.date, 30).toISOString().slice(0, 10) : null,
      confidence: recurring ? 0.82 : 0.55,
    });
  });

  return out.sort((a, b) => Number(b.recurring) - Number(a.recurring) || b.amount - a.amount).slice(0, 40);
}
