import type { VercelRequest, VercelResponse } from '@vercel/node';
import { issueCaptcha, issueToken, verifyCaptcha, verifyPassword } from '../_lib/auth';
import { bodyOf, fail, methodGuard, send } from '../_lib/http';
import { getStore } from '../_lib/store';
import { toPublicUser } from '../_lib/types';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Captcha issuance rides on this existing function so the project stays
  // within the Vercel Hobby limit of 12 Serverless Functions.
  if (req.method === 'GET' && req.query.captcha !== undefined) {
    const captcha = issueCaptcha();
    send(res, 200, { captchaToken: captcha.token, captchaImage: captcha.image });
    return;
  }
  if (!methodGuard(req, res, ['POST'])) return;
  const body = bodyOf(req);
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const captchaToken = typeof body.captchaToken === 'string' ? body.captchaToken : '';
  const captchaAnswer = typeof body.captchaAnswer === 'string' ? body.captchaAnswer : '';
  if (!verifyCaptcha(captchaToken, captchaAnswer)) {
    fail(res, 400, 'کد امنیتی درست نیست یا منقضی شده است. کد تازه را وارد کنید.');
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
