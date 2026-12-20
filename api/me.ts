import type { VercelRequest, VercelResponse } from '@vercel/node';
import { bodyOf, fail, methodGuard, requireAuth, send } from './_lib/http';
import { getStore } from './_lib/store';
import { toPublicUser, type TicketRow } from './_lib/types';

// Tickets live here (not their own file) so the project stays within the
// Vercel Hobby limit of 12 Serverless Functions.
async function enrich(userId: number, tickets: TicketRow[]) {
  const store = getStore();
  const directory = await store.directory();
  const byId = new Map(directory.map((u) => [u.id, u]));
  return tickets.map((ticket) => {
    const otherId = ticket.senderId === userId ? ticket.recipientId : ticket.senderId;
    const other = byId.get(otherId);
    const myReadAt = ticket.senderId === userId ? ticket.senderReadAt : ticket.recipientReadAt;
    const unread = ticket.messages.filter(
      (m) => m.senderId !== userId && (!myReadAt || m.createdAt > myReadAt),
    ).length;
    return {
      id: ticket.id,
      subject: ticket.subject,
      status: ticket.status,
      createdAt: ticket.createdAt,
      updatedAt: ticket.updatedAt,
      unread,
      direction: ticket.senderId === userId ? 'sent' : 'inbox',
      other: other
        ? { id: other.id, name: other.name, role: other.role }
        : { id: otherId, name: 'کاربر حذف‌شده', role: 'student' },
      messages: ticket.messages.map((m) => ({
        id: m.id,
        body: m.body,
        createdAt: m.createdAt,
        mine: m.senderId === userId,
      })),
    };
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ['GET', 'POST'])) return;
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
  const store = getStore();

  if (req.query.tickets !== undefined) {
    if (req.method === 'GET') {
      const [tickets, directory] = await Promise.all([
        store.ticketsFor(auth.sub),
        store.directory(),
      ]);
      send(res, 200, {
        tickets: await enrich(auth.sub, tickets),
        recipients: directory
          .filter((u) => u.id !== auth.sub)
          .map((u) => ({ id: u.id, name: u.name, role: u.role })),
      });
      return;
    }
    const body = bodyOf(req);
    const action = typeof body.action === 'string' ? body.action : 'create';
    if (action === 'create') {
      const recipientId = Number(body.recipientId);
      const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
      const text = typeof body.body === 'string' ? body.body.trim() : '';
      if (!Number.isInteger(recipientId) || recipientId === auth.sub) {
        fail(res, 400, 'گیرنده تیکت را انتخاب کنید.');
        return;
      }
      if (subject.length < 3 || text.length < 2) {
        fail(res, 400, 'موضوع و متن تیکت را کامل وارد کنید.');
        return;
      }
      const target = (await store.directory()).find((u) => u.id === recipientId);
      if (!target) {
        fail(res, 400, 'گیرنده انتخاب‌شده پیدا نشد.');
        return;
      }
      const ticket = await store.createTicket(auth.sub, recipientId, subject, text);
      send(res, 201, { ticket: (await enrich(auth.sub, [ticket]))[0] });
      return;
    }
    if (action === 'reply') {
      const ticketId = Number(body.ticketId);
      const text = typeof body.body === 'string' ? body.body.trim() : '';
      if (!Number.isInteger(ticketId) || text.length < 1) {
        fail(res, 400, 'متن پاسخ را وارد کنید.');
        return;
      }
      const ticket = await store.replyTicket(ticketId, auth.sub, text);
      if (!ticket) {
        fail(res, 404, 'تیکت پیدا نشد.');
        return;
      }
      send(res, 200, { ticket: (await enrich(auth.sub, [ticket]))[0] });
      return;
    }
    if (action === 'status') {
      const ticketId = Number(body.ticketId);
      const status = body.status === 'closed' ? 'closed' : 'open';
      const ticket = await store.setTicketStatus(ticketId, auth.sub, status);
      if (!ticket) {
        fail(res, 404, 'تیکت پیدا نشد.');
        return;
      }
      send(res, 200, { ticket: (await enrich(auth.sub, [ticket]))[0] });
      return;
    }
    if (action === 'read') {
      await store.markTicketRead(Number(body.ticketId), auth.sub);
      send(res, 200, { ok: true });
      return;
    }
    fail(res, 400, 'عملیات تیکت معتبر نیست.');
    return;
  }

  if (req.method !== 'GET') {
    fail(res, 405, 'روش درخواست معتبر نیست.');
    return;
  }
  const user = await store.userById(auth.sub);
  if (!user) {
    fail(res, 404, 'کاربر پیدا نشد.');
    return;
  }
  send(res, 200, { user: toPublicUser(user) });
}
