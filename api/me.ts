import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fail, methodGuard, requireAuth, send } from './_lib/http';
import { getStore } from './_lib/store';
import { toPublicUser } from './_lib/types';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['GET'])) return;
  // /api/health is rewritten here (?health=1) so the project stays within
  // the Vercel Hobby limit of 12 Serverless Functions.
  if (req.query.health !== undefined) {
    try {
      const classes = await getStore().classes();
      send(res, 200, { ok: true, classes: classes.length });
    } catch {
      fail(res, 503, 'سامانه در حال آماده‌شدن است. چند لحظه دیگر تلاش کنید.');
    }
    return;
  }
  const auth = requireAuth(req, res);
  if (!auth) return;
  const user = await getStore().userById(auth.sub);
  if (!user) {
    fail(res, 404, 'کاربر پیدا نشد.');
    return;
  }
  send(res, 200, { user: toPublicUser(user) });
}
