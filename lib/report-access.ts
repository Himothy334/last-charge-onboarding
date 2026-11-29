import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const REPORT_ACCESS_SECONDS = 60 * 60 * 24;

const devState = globalThis as typeof globalThis & { lastChargeDevReportSecret?: string };

export function reportCookieName(id: string) {
  return `lc-report-${id}`;
}

function sign(id: string, expires: number) {
  let secret = process.env.REPORT_COOKIE_SECRET;
  if (!secret && process.env.NODE_ENV === 'development') {
    secret = (devState.lastChargeDevReportSecret ??= randomBytes(32).toString('hex'));
  }
  if (!secret || secret.length < 32) throw new Error('Missing or invalid report cookie signing secret');
  return createHmac('sha256', secret).update(`last-charge-report:${id}:${expires}`).digest('hex');
}

export function createReportToken(id: string) {
  const expires = Math.floor(Date.now() / 1000) + REPORT_ACCESS_SECONDS;
  return `${expires}.${sign(id, expires)}`;
}

export function canViewReport(id: string, token?: string) {
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) return false;
  const parts = token?.match(/^(\d{10})\.([a-f0-9]{64})$/);
  if (!parts) return false;
  const expires = Number(parts[1]);
  if (expires <= Math.floor(Date.now() / 1000)) return false;
  return timingSafeEqual(Buffer.from(parts[2], 'hex'), Buffer.from(sign(id, expires), 'hex'));
}
