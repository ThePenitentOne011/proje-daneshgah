import { CommonModule } from '@angular/common';
import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  inject,
} from '@angular/core';
import { faNum, jalaliDate, todayIso } from './ui';

/* Jalali <-> Gregorian conversion (jalaali algorithm) */
const div = (a: number, b: number) => ~~(a / b),
  mod = (a: number, b: number) => a - ~~(a / b) * b;
function jalCal(jy: number) {
  const breaks = [
    -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394,
    2456, 3178,
  ];
  const gy = jy + 621;
  let leapJ = -14,
    jp = breaks[0],
    jump = 0;
  for (let i = 1; i < breaks.length; i++) {
    const jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}
function g2d(gy: number, gm: number, gd: number) {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  return d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
}
function d2g(jdn: number) {
  let j = 4 * jdn + 139361631;
  j += div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1,
    gm = mod(div(i, 153), 12) + 1;
  return { gy: div(j, 1461) - 100100 + div(8 - gm, 6), gm, gd };
}
function j2d(jy: number, jm: number, jd: number) {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}
function d2j(jdn: number) {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}
export function isoToJalali(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return d2j(g2d(y, m, d));
}
export function jalaliToIso(jy: number, jm: number, jd: number) {
  const { gy, gm, gd } = d2g(j2d(jy, jm, jd));
  return `${gy}-${String(gm).padStart(2, '0')}-${String(gd).padStart(2, '0')}`;
}
export function jalaliMonthLength(jy: number, jm: number) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return jalCal(jy).leap === 0 ? 30 : 29;
}

const MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];
const WEEKDAYS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
const WEEKDAY_FULL = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];

interface DayCell {
  jd: number | null;
  iso: string;
  isToday: boolean;
  isSelected: boolean;
  isFriday: boolean;
  disabled: boolean;
}

@Component({
  selector: 'app-date-picker',
  standalone: true,
  imports: [CommonModule],
  template: ` <div class="dp">
    <button
      type="button"
      class="dp-trigger"
      [class.open]="open"
      (click)="toggle()"
      aria-haspopup="dialog"
      [attr.aria-expanded]="open"
    >
      <span class="dp-cal" aria-hidden="true"><i></i></span>
      <span class="dp-label"
        ><strong>{{ label }}</strong
        ><small>{{ relativeLabel }}</small></span
      >
      <span class="dp-chev" aria-hidden="true">▾</span>
    </button>
    <div class="dp-pop" *ngIf="open" role="dialog" aria-label="انتخاب تاریخ">
      <div class="dp-quick">
        <button type="button" (click)="pickOffset(0)" [class.on]="value === today">امروز</button>
        <button type="button" (click)="pickOffset(-1)">دیروز</button>
        <button type="button" (click)="pickOffset(-2)">پریروز</button>
        <button type="button" *ngIf="!maxDate" (click)="pickOffset(1)">فردا</button>
      </div>
      <div class="dp-head">
        <button type="button" class="dp-nav" (click)="moveMonth(-1)" aria-label="ماه قبل">›</button>
        <div class="dp-title">
          <strong>{{ monthName }}</strong><span>{{ fa(viewYear) }}</span>
        </div>
        <button
          type="button"
          class="dp-nav"
          (click)="moveMonth(1)"
          [disabled]="nextMonthDisabled"
          aria-label="ماه بعد"
        >
          ‹
        </button>
      </div>
      <div class="dp-week">
        <span
          *ngFor="let w of weekdays; let i = index"
          [class.fri]="i === 6"
          [title]="weekdayFull[i]"
          [attr.aria-label]="weekdayFull[i]"
          >{{ w }}</span
        >
      </div>
      <div class="dp-grid">
        <ng-container *ngFor="let cell of cells">
          <span *ngIf="cell.jd === null" class="dp-empty"></span>
          <button
            *ngIf="cell.jd !== null"
            type="button"
            class="dp-day"
            [class.today]="cell.isToday"
            [class.selected]="cell.isSelected"
            [class.friday]="cell.isFriday"
            [disabled]="cell.disabled"
            [attr.aria-label]="dayLabel(cell)"
            (click)="pick(cell.iso)"
          >
            {{ fa(cell.jd) }}
          </button>
        </ng-container>
      </div>
      <div class="dp-foot">
        <span>{{ disableFridays ? 'جمعه‌ها مدرسه تعطیل است' : label }}</span><button
          type="button"
          *ngIf="value !== today"
          (click)="goToday()"
        >
          برگرد به امروز
        </button>
      </div>
    </div>
  </div>`,
  styles: [
    `
      .dp {
        position: relative;
      }
      .dp-trigger {
        width: 100%;
        display: flex;
        align-items: center;
        gap: 0.7rem;
        padding: 0.62rem 0.8rem;
        border: 1.5px solid var(--line, #e7e0cd);
        border-radius: 16px;
        background: #fffdf7;
        cursor: pointer;
        font: inherit;
        text-align: right;
        transition:
          border-color 0.18s,
          box-shadow 0.18s,
          transform 0.18s;
      }
      .dp-trigger:hover {
        border-color: #2a2c31;
        transform: translateY(-1px);
      }
      .dp-trigger.open {
        border-color: #2a2c31;
        box-shadow: 0 10px 28px rgba(42, 44, 49, 0.16);
      }
      .dp-cal {
        position: relative;
        flex: none;
        width: 34px;
        height: 34px;
        border-radius: 11px;
        background: #2a2c31;
      }
      .dp-cal:before {
        content: '';
        position: absolute;
        inset: 0 0 auto;
        height: 11px;
        border-radius: 11px 11px 0 0;
        background: #fdd05b;
      }
      .dp-cal i {
        position: absolute;
        left: 50%;
        top: 16px;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #fff;
        transform: translateX(-50%);
      }
      .dp-label {
        flex: 1;
        display: grid;
        line-height: 1.35;
      }
      .dp-label strong {
        font-size: 0.95rem;
        color: #2a2c31;
      }
      .dp-label small {
        color: #8a8574;
        font-size: 0.75rem;
      }
      .dp-chev {
        color: #8a8574;
        transition: transform 0.2s;
      }
      .dp-trigger.open .dp-chev {
        transform: rotate(180deg);
      }
      .dp-pop {
        position: absolute;
        z-index: 90;
        top: calc(100% + 0.55rem);
        right: 0;
        width: min(330px, 92vw);
        padding: 1rem;
        border: 1px solid #eee5cf;
        border-radius: 24px;
        background: #fffdf7;
        box-shadow: 0 24px 60px rgba(42, 44, 49, 0.22);
        animation: dp-pop 0.22s cubic-bezier(0.2, 1.4, 0.4, 1);
      }
      @keyframes dp-pop {
        from {
          opacity: 0;
          transform: translateY(-6px) scale(0.97);
        }
        to {
          opacity: 1;
          transform: none;
        }
      }
      .dp-quick {
        display: flex;
        gap: 0.4rem;
        margin-bottom: 0.9rem;
      }
      .dp-quick button {
        flex: 1;
        padding: 0.42rem 0;
        border: 1px solid #eee5cf;
        border-radius: 999px;
        background: #f8f5ec;
        font: inherit;
        font-size: 0.8rem;
        cursor: pointer;
        transition: all 0.15s;
      }
      .dp-quick button:hover {
        background: #fdd05b;
        border-color: #fdd05b;
        transform: translateY(-1px);
      }
      .dp-quick button.on {
        background: #2a2c31;
        color: #fff;
        border-color: #2a2c31;
      }
      .dp-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 0.6rem;
      }
      .dp-title {
        display: flex;
        align-items: baseline;
        gap: 0.45rem;
      }
      .dp-title strong {
        font-family: Lalezar, Estedad, sans-serif;
        font-size: 1.45rem;
        font-weight: 400;
        color: #2a2c31;
      }
      .dp-title span {
        color: #8a8574;
        font-size: 0.85rem;
      }
      .dp-nav {
        width: 36px;
        height: 36px;
        border: 1px solid #eee5cf;
        border-radius: 50%;
        background: #fff;
        font-size: 1.25rem;
        line-height: 1;
        cursor: pointer;
        transition: all 0.15s;
      }
      .dp-nav:hover {
        background: #2a2c31;
        color: #fdd05b;
        transform: scale(1.08);
      }
      .dp-week,
      .dp-grid {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        gap: 0.22rem;
        text-align: center;
      }
      .dp-week span {
        font-size: 0.78rem;
        font-weight: 800;
        color: #595c63;
        padding: 0.3rem 0;
        min-width: 0;
        overflow: hidden;
      }
      .dp-week span.fri {
        color: #c0392b;
      }
      .dp-day {
        aspect-ratio: 1;
        border: 0;
        border-radius: 50%;
        background: transparent;
        font: inherit;
        font-size: 0.9rem;
        color: #2a2c31;
        cursor: pointer;
        transition: all 0.14s;
      }
      .dp-day:hover {
        background: #f3ecd7;
        transform: scale(1.14);
      }
      .dp-day.friday {
        color: #c0392b;
      }
      .dp-day:disabled {
        opacity: 0.32;
        cursor: not-allowed;
        transform: none;
      }
      .dp-nav:disabled {
        opacity: 0.35;
        cursor: not-allowed;
      }
      .dp-day.today {
        box-shadow: inset 0 0 0 2px #fdd05b;
        font-weight: 800;
      }
      .dp-day.selected {
        background: #2a2c31;
        color: #fdd05b;
        font-weight: 800;
        transform: scale(1.1);
        box-shadow: 0 8px 18px rgba(42, 44, 49, 0.3);
      }
      .dp-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-top: 0.85rem;
        padding-top: 0.75rem;
        border-top: 1px dashed #eee5cf;
        font-size: 0.8rem;
        color: #8a8574;
      }
      .dp-foot button {
        border: 0;
        background: none;
        font: inherit;
        font-size: 0.8rem;
        font-weight: 700;
        color: #2a2c31;
        cursor: pointer;
        padding: 0;
      }
      .dp-foot button:hover {
        color: #b8860b;
      }
      @media (max-width: 640px) {
        .dp-pop {
          position: fixed;
          right: 4vw;
          left: 4vw;
          width: auto;
          top: auto;
          bottom: 5.2rem;
        }
      }
    `,
  ],
})
export class DatePickerComponent {
  @Input() value = todayIso();
  @Input() maxDate = '';
  @Input() disableFridays = false;
  @Output() valueChange = new EventEmitter<string>();
  private host = inject(ElementRef<HTMLElement>);
  open = false;
  readonly today = todayIso();
  readonly weekdays = WEEKDAYS;
  readonly weekdayFull = WEEKDAY_FULL;
  viewYear = isoToJalali(this.today).jy;
  viewMonth = isoToJalali(this.today).jm;

  fa(v: number) {
    return faNum(v);
  }
  get label() {
    return jalaliDate(this.value);
  }
  get monthName() {
    return MONTHS[this.viewMonth - 1];
  }
  get nextMonthDisabled() {
    if (!this.maxDate) return false;
    const max = isoToJalali(this.maxDate);
    return this.viewYear > max.jy || (this.viewYear === max.jy && this.viewMonth >= max.jm);
  }
  get relativeLabel() {
    const diff = Math.round(
      (Date.parse(`${this.value}T00:00:00Z`) - Date.parse(`${this.today}T00:00:00Z`)) / 86400000,
    );
    if (diff === 0) return 'امروز';
    if (diff === -1) return 'دیروز';
    if (diff === 1) return 'فردا';
    return diff < 0 ? `${faNum(-diff)} روز پیش` : `${faNum(diff)} روز دیگر`;
  }
  get cells(): DayCell[] {
    const firstIso = jalaliToIso(this.viewYear, this.viewMonth, 1);
    // JS: 0=Sunday..6=Saturday -> Persian week starts Saturday
    const lead = (new Date(`${firstIso}T00:00:00Z`).getUTCDay() + 1) % 7;
    const len = jalaliMonthLength(this.viewYear, this.viewMonth);
    const cells: DayCell[] = [];
    for (let i = 0; i < lead; i++)
      cells.push({
        jd: null,
        iso: '',
        isToday: false,
        isSelected: false,
        isFriday: false,
        disabled: true,
      });
    for (let jd = 1; jd <= len; jd++) {
      const iso = jalaliToIso(this.viewYear, this.viewMonth, jd);
      const dow = new Date(`${iso}T00:00:00Z`).getUTCDay();
      cells.push({
        jd,
        iso,
        isToday: iso === this.today,
        isSelected: iso === this.value,
        isFriday: dow === 5,
        disabled: (!!this.maxDate && iso > this.maxDate) || (this.disableFridays && dow === 5),
      });
    }
    return cells;
  }
  toggle() {
    this.open = !this.open;
    if (this.open) {
      const j = isoToJalali(this.value);
      this.viewYear = j.jy;
      this.viewMonth = j.jm;
    }
  }
  moveMonth(step: number) {
    this.viewMonth += step;
    if (this.viewMonth > 12) {
      this.viewMonth = 1;
      this.viewYear++;
    }
    if (this.viewMonth < 1) {
      this.viewMonth = 12;
      this.viewYear--;
    }
  }
  dayLabel(cell: DayCell) {
    return jalaliDate(cell.iso) + (cell.disabled ? '، قابل انتخاب نیست' : '');
  }
  pick(iso: string) {
    if (this.maxDate && iso > this.maxDate) return;
    if (this.disableFridays && new Date(`${iso}T00:00:00Z`).getUTCDay() === 5) return;
    this.value = iso;
    this.valueChange.emit(iso);
    this.open = false;
  }
  pickOffset(days: number) {
    const d = new Date(`${this.today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    this.pick(d.toISOString().slice(0, 10));
  }
  goToday() {
    const j = isoToJalali(this.today);
    this.viewYear = j.jy;
    this.viewMonth = j.jm;
    this.pick(this.today);
  }
  @HostListener('document:click', ['$event'])
  onDocClick(event: MouseEvent) {
    if (this.open && !this.host.nativeElement.contains(event.target as Node)) this.open = false;
  }
  @HostListener('document:keydown.escape')
  onEscape() {
    this.open = false;
  }
}
