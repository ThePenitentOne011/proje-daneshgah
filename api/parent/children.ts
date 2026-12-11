import type { VercelRequest, VercelResponse } from '@vercel/node';
import { methodGuard, requireAuth, send } from '../_lib/http';
import { getStore } from '../_lib/store';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['GET'])) return;
  const auth = requireAuth(req, res, ['parent']);
  if (!auth) return;
  send(res, 200, { children: await getStore().parentChildren(auth.sub) });
}
