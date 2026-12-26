import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, errorMessage } from '../core/api.service';
import type { Role, Ticket, TicketRecipient } from '../core/models';
import {
  FancySearchComponent,
  FancySelectComponent,
  type FancyOption,
} from './fancy-controls.component';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { faNum, jalaliDate } from './ui';

const ROLE_LABEL: Record<Role, string> = {
  principal: 'مدیر',
  teacher: 'معلم',
  student: 'دانش‌آموز',
  parent: 'والدین',
};

@Component({
  selector: 'app-tickets',
  standalone: true,
  imports: [CommonModule, FormsModule, FancySelectComponent, FancySearchComponent],
  template: ` <div class="tickets">
    <div class="tickets-head">
      <div>
        <h2>تیکت‌ها</h2>
        <p>{{ headCopy }}</p>
      </div>
      <button type="button" class="btn btn-primary btn-small" (click)="composing = !composing">
        {{ composing ? 'بستن' : '+ تیکت تازه' }}
      </button>
    </div>

    <form *ngIf="composing" class="panel ticket-form" (ngSubmit)="create()">
      <div class="field">
        <label>گیرنده <span class="required" aria-hidden="true">*</span></label>
        <app-fancy-select
          [options]="recipientOptions"
          [value]="recipientId"
          (valueChange)="recipientId = $any($event)"
          placeholder="انتخاب گیرنده"
        ></app-fancy-select>
      </div>
      <div class="field">
        <label>موضوع <span class="required" aria-hidden="true">*</span></label
        ><input
          name="ts"
          [(ngModel)]="subject"
          maxlength="120"
          required
          placeholder="مثلاً پیگیری غیبت امروز"
        />
      </div>
      <div class="field wide">
        <label>متن پیام <span class="required" aria-hidden="true">*</span></label
        ><textarea
          name="tb"
          [(ngModel)]="body"
          maxlength="2000"
          rows="4"
          required
          placeholder="پیام‌تان را روشن و کوتاه بنویسید…"
        ></textarea
        ><small class="hint">{{ fa(body.length) }} از {{ fa(2000) }} نویسه</small>
      </div>
      <div class="form-action">
        <button
          class="btn btn-primary"
          [disabled]="saving || !recipientId || subject.trim().length < 3 || body.trim().length < 2"
        >
          {{ saving ? 'در حال فرستادن…' : 'فرستادن تیکت' }}
        </button>
        <small
          class="hint"
          *ngIf="!saving && (!recipientId || subject.trim().length < 3 || body.trim().length < 2)"
          >برای فعال‌شدن دکمه، گیرنده، موضوع و متن پیام را کامل کنید.</small
        >
      </div>
    </form>

    <div class="segmented ticket-boxes" role="tablist" aria-label="صندوق تیکت‌ها">
      <button type="button" [class.active]="box === 'inbox'" (click)="setBox('inbox')">
        دریافت‌شده <b>{{ fa(inboxCount) }}</b><span class="unread" *ngIf="inboxUnread">{{
          fa(inboxUnread)
        }}</span>
      </button>
      <button type="button" [class.active]="box === 'sent'" (click)="setBox('sent')">
        ارسال‌شده <b>{{ fa(sentCount) }}</b><span class="unread" *ngIf="sentUnread">{{
          fa(sentUnread)
        }}</span>
      </button>
    </div>
    <div *ngIf="loading" class="panel empty">در حال بارگذاری تیکت‌ها…</div>
    <div class="toolbar panel ticket-tools" *ngIf="!loading && boxTickets.length">
      <div class="field">
        <label>جستجو</label
        ><app-fancy-search
          [value]="search"
          (valueChange)="search = $event"
          placeholder="موضوع، نقش یا متن پیام"
        ></app-fancy-search>
      </div>
      <div class="field">
        <label>وضعیت</label
        ><app-fancy-select
          [options]="statusOptions"
          [value]="statusFilter"
          (valueChange)="statusFilter = $any($event)"
        ></app-fancy-select>
      </div>
      <button
        *ngIf="search || statusFilter !== 'all'"
        type="button"
        class="btn btn-ghost btn-small"
        (click)="search = ''; statusFilter = 'all'"
      >
        پاک‌کردن فیلترها
      </button>
    </div>
    <div *ngIf="!loading && !boxTickets.length && !composing" class="panel empty">
      {{ boxEmptyCopy }}
    </div>
    <div *ngIf="!loading && boxTickets.length && !visibleTickets.length" class="panel empty">
      در بخش {{ box === 'inbox' ? 'دریافت‌شده' : 'ارسال‌شده' }} تیکتی با این جستجو و فیلتر پیدا نشد.
    </div>

    <div class="ticket-layout" *ngIf="visibleTickets.length">
      <div class="ticket-list">
        <button
          *ngFor="let ticket of visibleTickets"
          type="button"
          class="ticket-item"
          [class.on]="selected?.id === ticket.id"
          (click)="open(ticket)"
        >
          <span class="ticket-item-top">
            <strong>{{ ticket.subject }}</strong>
            <span class="unread" *ngIf="ticket.unread">{{ fa(ticket.unread) }}</span>
          </span>
          <small
            >{{ ticket.direction === 'inbox' ? 'از' : 'به' }} {{ ticket.other.name
            }}{{
              ticket.other.name.startsWith(roleLabel(ticket.other.role))
                ? ''
                : ' · ' + roleLabel(ticket.other.role)
            }}
            · {{ dateLabel(ticket.updatedAt) }}</small
          >
          <span class="ticket-status" [class.closed]="ticket.status === 'closed'">{{
            ticket.status === 'closed' ? 'بسته' : 'باز'
          }}</span>
        </button>
      </div>

      <article class="panel ticket-thread" *ngIf="selected">
        <div class="thread-head">
          <div>
            <h3>{{ selected.subject }}</h3>
            <small
              >{{ selected.direction === 'inbox' ? 'دریافت‌شده از' : 'ارسال‌شده به' }}
              {{ selected.other.name
              }}{{
                selected.other.name.startsWith(roleLabel(selected.other.role))
                  ? ''
                  : ' (' + roleLabel(selected.other.role) + ')'
              }}</small
            >
          </div>
          <button type="button" class="btn btn-ghost btn-small" (click)="toggleStatus()">
            {{ selected.status === 'closed' ? 'باز کردن دوباره' : 'بستن تیکت' }}
          </button>
        </div>
        <div class="messages">
          <div *ngFor="let msg of selected.messages" class="msg" [class.mine]="msg.mine">
            <p>{{ msg.body }}</p>
            <small>{{ dateLabel(msg.createdAt) }}</small>
          </div>
        </div>
        <form class="reply" (ngSubmit)="reply()">
          <textarea
            name="rb"
            [(ngModel)]="replyBody"
            maxlength="2000"
            rows="2"
            placeholder="پاسخ‌تان را بنویسید…"
          ></textarea>
          <button class="btn btn-primary" [disabled]="saving || !replyBody.trim()">
            {{ saving ? 'در حال فرستادن…' : 'فرستادن پاسخ' }}
          </button>
        </form>
      </article>
    </div>
  </div>`,
  styles: [
    `
      .tickets {
        display: grid;
        gap: 1rem;
      }
      .ticket-boxes {
        display: flex;
        gap: 0.5rem;
        flex-wrap: wrap;
      }
      .ticket-boxes button {
        display: inline-flex;
        align-items: center;
        gap: 0.45rem;
      }
      .tickets-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
      }
      .tickets-head h2 {
        margin: 0;
      }
      .tickets-head p {
        margin: 0.25rem 0 0;
        color: #595c63;
      }
      .required {
        color: #b23a48;
      }
      .hint {
        color: #595c63;
      }
      .ticket-tools {
        display: grid;
        grid-template-columns: 1.4fr 1fr auto;
        gap: 1rem;
        align-items: end;
      }
      .ticket-tools .field {
        margin: 0;
      }
      .form-action {
        display: grid;
        gap: 0.35rem;
        align-content: end;
      }
      .ticket-form {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 1rem;
      }
      .ticket-form .wide {
        grid-column: 1/-1;
      }
      .ticket-form textarea,
      .reply textarea {
        width: 100%;
        box-sizing: border-box;
        padding: 0.7rem 0.85rem;
        border: 1.5px solid #e7e0cd;
        border-radius: 16px;
        background: #fffdf7;
        font: inherit;
        resize: vertical;
        outline: none;
      }
      .ticket-form textarea:focus,
      .reply textarea:focus {
        border-color: #2a2c31;
      }
      .ticket-form input {
        width: 100%;
        box-sizing: border-box;
        padding: 0.68rem 0.85rem;
        border: 1.5px solid #e7e0cd;
        border-radius: 16px;
        background: #fffdf7;
        font: inherit;
        outline: none;
      }
      .ticket-form input:focus {
        border-color: #2a2c31;
      }
      .ticket-layout {
        display: grid;
        grid-template-columns: minmax(240px, 340px) 1fr;
        gap: 1rem;
        align-items: start;
      }
      .ticket-list {
        display: grid;
        gap: 0.55rem;
      }
      .ticket-item {
        position: relative;
        display: grid;
        gap: 0.25rem;
        padding: 0.9rem 1rem;
        border: 1.5px solid #eee5cf;
        border-radius: 20px;
        background: #fffdf7;
        font: inherit;
        text-align: right;
        cursor: pointer;
        transition: all 0.16s;
      }
      .ticket-item:hover {
        border-color: #2a2c31;
        transform: translateY(-2px);
      }
      .ticket-item.on {
        background: #2a2c31;
        border-color: #2a2c31;
        color: #fff;
      }
      .ticket-item.on small {
        color: #d8d2bd;
      }
      .ticket-item small {
        color: #8a8574;
      }
      .ticket-item-top {
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }
      .ticket-item-top strong {
        flex: 1;
      }
      .unread {
        flex: none;
        min-width: 22px;
        height: 22px;
        display: grid;
        place-items: center;
        border-radius: 999px;
        background: #fdd05b;
        color: #2a2c31;
        font-weight: 900;
        font-size: 0.78rem;
        padding: 0 0.35rem;
      }
      .ticket-status {
        justify-self: start;
        padding: 0.12rem 0.6rem;
        border-radius: 999px;
        background: #dff3e8;
        color: #177a55;
        font-size: 0.74rem;
        font-weight: 800;
      }
      .ticket-status.closed {
        background: #f3ecd7;
        color: #8a8574;
      }
      .ticket-thread {
        display: grid;
        gap: 1rem;
      }
      .thread-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
      }
      .thread-head h3 {
        margin: 0;
      }
      .thread-head small {
        color: #8a8574;
      }
      .messages {
        display: grid;
        gap: 0.6rem;
        max-height: 420px;
        overflow: auto;
        padding: 0.2rem;
      }
      .msg {
        max-width: 82%;
        padding: 0.65rem 0.9rem;
        border-radius: 18px 18px 18px 4px;
        background: #f8f5ec;
        justify-self: start;
      }
      .msg.mine {
        justify-self: end;
        background: #2a2c31;
        color: #fff;
        border-radius: 18px 18px 4px 18px;
      }
      .msg p {
        margin: 0;
        white-space: pre-wrap;
        line-height: 1.7;
      }
      .msg small {
        color: #8a8574;
        font-size: 0.72rem;
      }
      .msg.mine small {
        color: #d8d2bd;
      }
      .reply {
        display: flex;
        gap: 0.7rem;
        align-items: flex-end;
      }
      .reply textarea {
        flex: 1;
      }

      .tickets {
        min-width: 0;
      }
      .tickets > * {
        min-width: 0;
      }
      .tickets-head {
        align-items: center;
      }
      .tickets-head > div {
        min-width: 0;
      }
      .tickets-head h2 {
        line-height: 1.4;
      }
      .tickets-head p {
        line-height: 1.75;
      }
      .ticket-boxes {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.3rem;
        margin: 0;
        padding: 0.3rem;
        border-radius: 20px;
        background: #f1ead8;
        box-shadow: inset 0 0 0 1px #e7e0cd;
      }
      .ticket-boxes button {
        justify-content: center;
        min-height: 46px;
        padding: 0.5rem 0.65rem;
        border-radius: 16px;
        line-height: 1.4;
      }
      .ticket-tools {
        grid-template-columns: minmax(0, 1.5fr) minmax(180px, 0.8fr) auto;
        padding: 1rem;
        border-radius: 22px;
      }
      .ticket-form {
        padding: 1.15rem;
        border-radius: 22px;
      }
      .ticket-form .field {
        min-width: 0;
        margin: 0;
      }
      .ticket-layout {
        grid-template-columns: minmax(240px, 340px) minmax(0, 1fr);
      }
      .ticket-list,
      .ticket-thread {
        min-width: 0;
      }
      .ticket-item {
        width: 100%;
        box-sizing: border-box;
      }
      .ticket-item-top strong,
      .ticket-item small,
      .thread-head h3,
      .thread-head small {
        overflow-wrap: anywhere;
      }
      .thread-head > div {
        min-width: 0;
      }
      .messages {
        overscroll-behavior: contain;
      }
      .msg {
        overflow-wrap: anywhere;
      }
      .reply {
        min-width: 0;
      }
      .reply textarea {
        min-width: 0;
      }
      @media (max-width: 900px) {
        .ticket-layout {
          grid-template-columns: 1fr;
        }
        .ticket-list {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
      @media (max-width: 640px) {
        .tickets-head {
          align-items: stretch;
          flex-direction: column;
          gap: 0.7rem;
        }
        .tickets-head .btn {
          width: 100%;
        }
        .ticket-tools {
          grid-template-columns: 1fr;
          padding: 0.9rem;
        }
        .ticket-tools .btn {
          width: 100%;
        }
        .ticket-form {
          grid-template-columns: 1fr;
          padding: 1rem;
        }
        .ticket-form .form-action .btn {
          width: 100%;
        }
        .ticket-list {
          grid-template-columns: 1fr;
        }
        .ticket-thread {
          padding: 1rem;
        }
        .thread-head {
          flex-direction: column;
        }
        .thread-head .btn {
          width: 100%;
        }
        .msg {
          max-width: 94%;
        }
        .reply {
          flex-direction: column;
          align-items: stretch;
        }
        .reply .btn {
          width: 100%;
        }
      }
    `,
  ],
})
export class TicketsComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private auth = inject(AuthService);
  loading = true;
  saving = false;
  composing = false;
  tickets: Ticket[] = [];
  recipients: TicketRecipient[] = [];
  selected: Ticket | null = null;
  recipientId: number | null = null;
  subject = '';
  body = '';
  replyBody = '';
  search = '';
  statusFilter = 'all';
  box: 'inbox' | 'sent' = 'inbox';

  ngOnInit() {
    this.load();
  }
  fa(v: number) {
    return faNum(v);
  }
  roleLabel(role: Role) {
    return ROLE_LABEL[role];
  }
  dateLabel(iso: string) {
    return jalaliDate(iso.slice(0, 10));
  }
  get role() {
    return this.auth.user()?.role ?? 'student';
  }
  get headCopy() {
    return {
      principal: 'پیام‌های خصوصی معلم‌ها، دانش‌آموزان و والدین با دفتر مدرسه',
      teacher: 'پیام خصوصی با مدیر، دانش‌آموزان کلاس و والدین',
      student: 'پیام خصوصی با مدیر و معلم‌هایتان',
      parent: 'پیام خصوصی با مدیر و معلم فرزندتان',
    }[this.role];
  }
  get emptyCopy() {
    return {
      principal:
        'هنوز تیکتی برای دفتر مدرسه ثبت نشده است. اگر لازم بود، با «+ تیکت تازه» به معلم، دانش‌آموز یا والدین پیام بدهید.',
      teacher: 'هنوز تیکتی ندارید. با «+ تیکت تازه» به مدیر، دانش‌آموز یا والدین پیام بدهید.',
      student: 'هنوز تیکتی ندارید. با «+ تیکت تازه» به مدیر یا معلم‌تان پیام بدهید.',
      parent: 'هنوز تیکتی ندارید. با «+ تیکت تازه» به مدیر یا معلم فرزندتان پیام بدهید.',
    }[this.role];
  }
  get statusOptions(): FancyOption[] {
    return [
      { value: 'all', label: 'همه تیکت‌ها' },
      { value: 'open', label: 'فقط باز' },
      { value: 'closed', label: 'فقط بسته' },
      { value: 'unread', label: 'فقط خوانده‌نشده' },
    ];
  }
  get boxTickets() {
    return this.tickets.filter((t) => t.direction === this.box);
  }
  get inboxCount() {
    return this.tickets.filter((t) => t.direction === 'inbox').length;
  }
  get sentCount() {
    return this.tickets.filter((t) => t.direction === 'sent').length;
  }
  get inboxUnread() {
    return this.tickets
      .filter((t) => t.direction === 'inbox')
      .reduce((sum, t) => sum + t.unread, 0);
  }
  get sentUnread() {
    return this.tickets.filter((t) => t.direction === 'sent').reduce((sum, t) => sum + t.unread, 0);
  }
  get boxEmptyCopy() {
    if (this.box === 'inbox') return 'تیکت دریافت‌شده‌ای ندارید.';
    return 'هنوز تیکتی ارسال نکرده‌اید. با «+ تیکت تازه» پیام بفرستید.';
  }
  setBox(box: 'inbox' | 'sent') {
    this.box = box;
    if (this.selected && this.selected.direction !== box) this.selected = null;
  }
  get visibleTickets() {
    const norm = (v: string) =>
      v
        .trim()
        .toLowerCase()
        .replace(/ي/g, 'ی')
        .replace(/ك/g, 'ک')
        .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
    const term = norm(this.search);
    return [...this.boxTickets]
      .filter(
        (t) =>
          this.statusFilter === 'all' ||
          (this.statusFilter === 'unread' ? t.unread > 0 : t.status === this.statusFilter),
      )
      .filter(
        (t) =>
          !term ||
          norm(`${t.subject} ${t.other.name} ${t.messages.map((m) => m.body).join(' ')}`).includes(
            term,
          ),
      )
      .sort(
        (a, b) =>
          b.updatedAt.localeCompare(a.updatedAt) ||
          a.subject.localeCompare(b.subject, 'fa', { numeric: true }),
      );
  }
  get recipientOptions(): FancyOption[] {
    const order: Role[] = ['principal', 'teacher', 'student', 'parent'];
    return [...this.recipients]
      .sort(
        (a, b) =>
          order.indexOf(a.role) - order.indexOf(b.role) || a.name.localeCompare(b.name, 'fa'),
      )
      .map((u) => ({ value: u.id, label: u.name, sub: ROLE_LABEL[u.role] }));
  }
  load() {
    this.loading = true;
    this.api.tickets().subscribe({
      next: (data) => {
        this.tickets = data.tickets;
        this.recipients = data.recipients;
        this.loading = false;
        if (this.selected) {
          this.selected = this.tickets.find((t) => t.id === this.selected!.id) ?? null;
        }
      },
      error: (e) => {
        this.loading = false;
        this.toast.error(errorMessage(e, 'بارگذاری تیکت‌ها انجام نشد.'));
      },
    });
  }
  open(ticket: Ticket) {
    this.selected = ticket;
    if (ticket.unread) {
      ticket.unread = 0;
      this.api.markTicketRead(ticket.id).subscribe({ error: () => undefined });
    }
  }
  create() {
    if (!this.recipientId) return;
    this.saving = true;
    this.api.createTicket(this.recipientId, this.subject.trim(), this.body.trim()).subscribe({
      next: (data) => {
        this.saving = false;
        this.composing = false;
        this.subject = '';
        this.body = '';
        this.recipientId = null;
        this.tickets = [data.ticket, ...this.tickets];
        this.box = 'sent';
        this.selected = data.ticket;
        this.toast.success('تیکت فرستاده شد.');
      },
      error: (e) => {
        this.saving = false;
        this.toast.error(errorMessage(e, 'فرستادن تیکت انجام نشد.'));
      },
    });
  }
  reply() {
    if (!this.selected || !this.replyBody.trim()) return;
    this.saving = true;
    this.api.replyTicket(this.selected.id, this.replyBody.trim()).subscribe({
      next: (data) => {
        this.saving = false;
        this.replyBody = '';
        this.replace(data.ticket);
        this.toast.success('پاسخ فرستاده شد.');
      },
      error: (e) => {
        this.saving = false;
        this.toast.error(errorMessage(e, 'فرستادن پاسخ انجام نشد.'));
      },
    });
  }
  toggleStatus() {
    if (!this.selected) return;
    const status = this.selected.status === 'closed' ? 'open' : 'closed';
    this.api.setTicketStatus(this.selected.id, status).subscribe({
      next: (data) => this.replace(data.ticket),
      error: (e) => this.toast.error(errorMessage(e, 'تغییر وضعیت تیکت انجام نشد.')),
    });
  }
  private replace(ticket: Ticket) {
    this.tickets = this.tickets.map((t) => (t.id === ticket.id ? ticket : t));
    this.selected = ticket;
  }
}
