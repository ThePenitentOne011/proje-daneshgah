import type { VercelRequest, VercelResponse } from '@vercel/node';
import { methodGuard, requireAuth, send } from './_lib/http';
import { getStore } from './_lib/store';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['GET'])) return;
  const auth = requireAuth(req, res);
  if (!auth) return;
  const store = getStore();
  const all = await store.classes();
  if (auth.role === 'teacher') {
    const ids = await store.teacherClassIds(auth.sub);
    send(res, 200, { classes: all.filter((row) => ids.includes(row.id)) });
    return;
  }
  send(res, 200, { classes: all });
}
