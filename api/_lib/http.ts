/** ابزارهای کوچک HTTP برای توابع Vercel. */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { authUserFromHeader } from './auth';
import type { AuthUser } from './types';

export function sendJson(res: VercelResponse, status: number, data: unknown): void {
  res.status(status).json(data);
}

export function sendError(res: VercelResponse, status: number, message: string): void {
  res.status(status).json({ error: message });
}

/** بدنه درخواست JSON را به صورت شیء برمی‌گرداند (Vercel گاهی خودش parse می‌کند). */
export function readBody(req: VercelRequest): Record<string, unknown> {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return req.body as Record<string, unknown>;
}

/** اگر کاربر وارد نشده باشد پاسخ 401 می‌فرستد و null برمی‌گرداند. */
export function requireAuth(req: VercelRequest, res: VercelResponse): AuthUser | null {
  const user = authUserFromHeader(req.headers.authorization);
  if (!user) {
    sendError(res, 401, 'برای دسترسی باید وارد شوید.');
    return null;
  }
  return user;
}

/** تاریخ امروز به قالب YYYY-MM-DD (به وقت UTC سرور). */
export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/** نرمال‌سازی مقدار تاریخ برگشتی از دیتابیس به YYYY-MM-DD. */
export function toDateIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}
