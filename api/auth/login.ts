import type { VercelRequest, VercelResponse } from '@vercel/node';
import { issueHumanCheck, issueToken, verifyHumanCheck, verifyPassword } from '../_lib/auth';
import { bodyOf, clientKeyOf, fail, methodGuard, send } from '../_lib/http';
import { getStore } from '../_lib/store';
import { toPublicUser } from '../_lib/types';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Human-check issuance rides on this existing function so the project stays
  // within the Vercel Hobby limit of 12 Serverless Functions.
  if (req.method === 'GET' && req.query.human !== undefined) {
    send(res, 200, { humanToken: issueHumanCheck().token });
    return;
  }
  if (!methodGuard(req, res, ['POST'])) return;
  const body = bodyOf(req);
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const human = verifyHumanCheck(body, `${clientKeyOf(req)}:login:${username.toLowerCase()}`);
  if (!human.ok) {
    fail(res, human.rateLimited ? 429 : 400, human.rateLimited
      ? 'تلاش‌های ورود زیاد شده است. چند دقیقه بعد دوباره تلاش کنید.'
      : 'برای ادامه، تیک «من ربات نیستم» را بزنید.');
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
