import type { VercelRequest, VercelResponse } from '@vercel/node';
import { issueToken, verifyPassword, verifyTurnstile } from '../_lib/auth';
import { bodyOf, clientKeyOf, fail, methodGuard, send } from '../_lib/http';
import { getStore } from '../_lib/store';
import { toPublicUser } from '../_lib/types';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['POST'])) return;
  const body = bodyOf(req);
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const turnstile = await verifyTurnstile(
    body,
    `${clientKeyOf(req)}:login:${username.toLowerCase()}`,
    clientKeyOf(req),
  );
  if (!turnstile.ok) {
    fail(
      res,
      turnstile.rateLimited ? 429 : turnstile.unavailable ? 503 : 400,
      turnstile.rateLimited
        ? 'تلاش‌های ورود زیاد شده است. چند دقیقه بعد دوباره تلاش کنید.'
        : turnstile.unavailable
          ? 'بررسی امنیتی موقتاً در دسترس نیست. کمی بعد دوباره تلاش کنید.'
          : 'بررسی امنیتی کامل نشد. لطفاً دوباره تلاش کنید.',
    );
    return;
  }
  if (!username || !password) {
    fail(res, 400, 'نام کاربری و رمز عبور را وارد کنید.');
    return;
  }
  const user = await getStore().userByUsername(username);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    fail(res, 401, 'نام کاربری یا رمز عبور درست نیست.');
    return;
  }
  send(res, 200, { token: issueToken(user), user: toPublicUser(user) });
}
