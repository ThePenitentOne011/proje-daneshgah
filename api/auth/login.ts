/**
 * POST /api/auth/login
 * ورود مدیر، معلم و دانش‌آموز با نام کاربری و رمز عبور.
 * پاسخ: توکن JWT و اطلاعات کاربر.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { issueSessionToken, verifyPassword } from '../_lib/auth';
import { readBody, sendError, sendJson } from '../_lib/http';
import { getStore } from '../_lib/store';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') return sendError(res, 405, 'روش درخواست پشتیبانی نمی‌شود.');
  const body = readBody(req);
  const username = String(body.username ?? '').trim();
  const password = String(body.password ?? '');
  if (!username || !password) return sendError(res, 400, 'نام کاربری و رمز عبور را وارد کنید.');

  const store = getStore();
  const user = await store.findUserByUsername(username);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return sendError(res, 401, 'نام کاربری یا رمز عبور اشتباه است.');
  }

  sendJson(res, 200, {
    token: issueSessionToken(user),
    user: { id: user.id, role: user.role, name: user.name },
    mode: store.mode,
  });
}
