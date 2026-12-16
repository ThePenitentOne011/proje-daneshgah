import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fail, methodGuard, send } from './_lib/http';
import { getStore } from './_lib/store';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['GET'])) return;
  try {
    const classes = await getStore().classes();
    send(res, 200, { ok: true, classes: classes.length });
  } catch {
    fail(res, 503, 'سامانه در حال آماده‌شدن است. چند لحظه دیگر تلاش کنید.');
  }
}
