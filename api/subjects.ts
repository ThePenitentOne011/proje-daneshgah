import type { VercelRequest, VercelResponse } from '@vercel/node';
import { methodGuard, requireAuth, send } from './_lib/http';
import { getStore } from './_lib/store';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['GET'])) return;
  const auth = requireAuth(req, res);
  if (!auth) return;
  const store = getStore();
  const subjects = await store.subjects();
  if (auth.role === 'teacher') {
    const own = await store.teacherSubjectIds(auth.sub);
    send(res, 200, { subjects: subjects.filter((subject) => own.includes(subject.id)) });
    return;
  }
  send(res, 200, { subjects });
}
