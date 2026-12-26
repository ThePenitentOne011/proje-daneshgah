import type { VercelRequest, VercelResponse } from '@vercel/node';
import { readToken, type TokenPayload } from './auth';
import type { Role } from './types';

export function send(res: VercelResponse, status: number, body: unknown): void {
  res.status(status).json(body);
}

export function fail(res: VercelResponse, status: number, message: string): void {
  send(res, status, { error: message });
}

export function methodGuard(req: VercelRequest, res: VercelResponse, allowed: string[]): boolean {
  if (!req.method || !allowed.includes(req.method)) {
    fail(res, 405, 'روش درخواست مجاز نیست.');
    return false;
  }
  return true;
}

export function requireAuth(
  req: VercelRequest,
  res: VercelResponse,
  roles?: Role[],
): TokenPayload | null {
  const payload = readToken(req.headers.authorization);
  if (!payload) {
    fail(res, 401, 'برای ادامه وارد شوید.');
    return null;
  }
  if (roles && !roles.includes(payload.role)) {
    fail(res, 403, 'به این بخش دسترسی ندارید.');
    return null;
  }
  return payload;
}

export function bodyOf(req: VercelRequest): Record<string, unknown> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.length > 0) {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return {};
}

export function queryString(req: VercelRequest, key: string): string | undefined {
  const value = req.query[key];
  return Array.isArray(value) ? value[0] : value;
}

// One school-day definition for every role: the Asia/Tehran calendar date.
// Server (UTC) and browsers in other timezones must agree on "today",
// otherwise principal/teacher and parent/student see different days.
export function todayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function isoDaysFromToday(offset: number): string {
  return shiftIso(todayIso(), offset);
}

export function isPositiveId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  // Reject impossible calendar dates such as 2026-02-30, not just bad shapes.
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

export function shiftIso(iso: string, offset: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function clientKeyOf(req: VercelRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  const first = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return (first?.split(',')[0]?.trim() || req.socket?.remoteAddress || 'unknown').slice(0, 128);
}
